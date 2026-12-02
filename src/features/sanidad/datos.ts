import type { Tx } from '@/lib/db'
import { type Rodeo, categoria, activos } from '@/domain/rodeo'
import { cargarSanidad, type Resultado } from '@/features/carga/datos'
import type { Categoria } from '@/domain/tipos'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
export type TipoTrabajo = 'vacuna' | 'antiparasitario' | 'tratamiento' | 'tacto' | 'destete' | 'servicio' | 'pesada' | 'otro'
export interface Seleccion { categoria?: Categoria | ''; potreroId?: string; producto?: string; insumoId?: string; dosis?: number }
export interface Trabajo { id: string; fecha: string; titulo: string; tipo: TipoTrabajo; seleccion: Seleccion; hecho: boolean; notas: string | null }

export async function listarTrabajos(tx: Tx, est: string, desde: string, hasta: string): Promise<Trabajo[]> {
  return (await tx`select id, fecha, titulo, tipo, seleccion, hecho, notas from trabajos where establecimiento_id = ${est} and borrado_en is null and fecha between ${desde} and ${hasta} order by fecha, creado_en`)
    .map(t => ({ id: t.id, fecha: iso(t.fecha), titulo: t.titulo, tipo: t.tipo, seleccion: t.seleccion || {}, hecho: t.hecho, notas: t.notas }))
}

export async function guardarTrabajo(tx: Tx, est: string, t: { fecha: string; titulo: string; tipo: TipoTrabajo; seleccion: Seleccion; notas?: string | null }): Promise<Resultado> {
  if (!t.titulo.trim() || !t.fecha) return { ok: false, error: 'Poné la fecha y qué hay que hacer' }
  await tx`insert into trabajos(establecimiento_id, fecha, titulo, tipo, seleccion, notas) values (${est}, ${t.fecha}, ${t.titulo.trim()}, ${t.tipo}, ${tx.json(t.seleccion as never)}, ${t.notas || null})`
  return { ok: true, mensaje: 'Trabajo agendado' }
}

/** Animales que abarca un trabajo, a una fecha. */
export function animalesDe(r: Rodeo, s: Seleccion, fecha: string) {
  return activos(r).filter(a => (!s.categoria || categoria(a, fecha) === s.categoria) && (!s.potreroId || a.potreroId === s.potreroId))
}

/** Marca hecho; si es una vacuna o un antiparasitario con producto, lo carga a cada animal y descuenta el insumo. */
export async function completarTrabajo(tx: Tx, est: string, r: Rodeo, id: string, hoy: string): Promise<Resultado> {
  const [t] = await tx`select fecha, tipo, seleccion, hecho, titulo from trabajos where id = ${id} and establecimiento_id = ${est} and borrado_en is null`
  if (!t) return { ok: false, error: 'No se encontró el trabajo' }
  if (t.hecho) return { ok: false, error: 'Ya estaba hecho' }
  const s = (t.seleccion || {}) as Seleccion, fecha = iso(t.fecha) > hoy ? hoy : iso(t.fecha)
  let detalle = ''
  if (['vacuna', 'antiparasitario', 'tratamiento'].includes(t.tipo) && s.producto) {
    const as = animalesDe(r, s, fecha)
    if (!as.length) return { ok: false, error: 'No hay animales en esa selección' }
    const res = await cargarSanidad(tx, est, { animalIds: as.map(a => a.id), fecha, producto: s.producto, tipo: t.tipo }, hoy)
    if (!res.ok) return res
    if (s.insumoId) await tx`insert into insumo_movimientos(establecimiento_id, insumo_id, fecha, cantidad, notas) values (${est}, ${s.insumoId}, ${fecha}, ${-(as.length * (s.dosis || 1))}, ${t.titulo})`
    detalle = ` y se cargó a ${as.length} animales`
  }
  await tx`update trabajos set hecho = true where id = ${id}`
  return { ok: true, mensaje: `Hecho${detalle}` }
}

/** Plan sanitario base para cría en la región pampeana. Cada campo lo ajusta con su veterinario. */
export const PLAN_ANUAL: { mes: number; titulo: string; tipo: TipoTrabajo; categoria: Categoria | ''; producto?: string }[] = [
  { mes: 3, titulo: 'Vacuna aftosa (campaña de otoño)', tipo: 'vacuna', categoria: '', producto: 'Aftosa' },
  { mes: 3, titulo: 'Tacto de preñez', tipo: 'tacto', categoria: 'Vaca' },
  { mes: 3, titulo: 'Destete y pesada de terneros', tipo: 'destete', categoria: 'Ternero' },
  { mes: 4, titulo: 'Vacuna brucelosis a terneras (3 a 8 meses)', tipo: 'vacuna', categoria: 'Ternera', producto: 'Brucelosis cepa 19' },
  { mes: 4, titulo: 'Antiparasitario de otoño a la recría', tipo: 'antiparasitario', categoria: 'Vaquillona', producto: 'Antiparasitario' },
  { mes: 5, titulo: 'Mancha y gangrena / clostridiales a terneros', tipo: 'vacuna', categoria: 'Ternero', producto: 'Clostridiales' },
  { mes: 7, titulo: 'Vacuna carbunclo', tipo: 'vacuna', categoria: '', producto: 'Carbunclo' },
  { mes: 9, titulo: 'Vacuna reproductiva (IBR, DVB, leptospirosis) antes del servicio', tipo: 'vacuna', categoria: 'Vaca', producto: 'Reproductiva' },
  { mes: 10, titulo: 'Raspado de toros (tricomoniasis y campylobacteriosis)', tipo: 'otro', categoria: 'Toro' },
  { mes: 10, titulo: 'Vacuna aftosa (campaña de primavera)', tipo: 'vacuna', categoria: '', producto: 'Aftosa' },
  { mes: 11, titulo: 'Inicio del servicio', tipo: 'servicio', categoria: 'Vaca' },
  { mes: 11, titulo: 'Antiparasitario de primavera a terneros', tipo: 'antiparasitario', categoria: 'Ternero', producto: 'Antiparasitario' },
  { mes: 12, titulo: 'Señalada y pesada de terneros', tipo: 'pesada', categoria: 'Ternero' },
]

export async function agregarPlan(tx: Tx, est: string, anio: number, hoy: string): Promise<Resultado> {
  let n = 0
  for (const p of PLAN_ANUAL) {
    const fecha = `${anio}-${String(p.mes).padStart(2, '0')}-10`
    if (fecha < hoy) continue
    const [ya] = await tx`select 1 from trabajos where establecimiento_id = ${est} and titulo = ${p.titulo} and fecha = ${fecha} and borrado_en is null`
    if (ya) continue
    await tx`insert into trabajos(establecimiento_id, fecha, titulo, tipo, seleccion) values (${est}, ${fecha}, ${p.titulo}, ${p.tipo}, ${tx.json({ categoria: p.categoria, producto: p.producto } as never)})`
    n++
  }
  return n ? { ok: true, mensaje: `Se agendaron ${n} trabajos del plan ${anio}` } : { ok: false, error: 'El plan de ese año ya estaba agendado (o ya pasó)' }
}

// ───────────── insumos ─────────────
export interface Insumo { id: string; nombre: string; unidad: string; tipo: string; stockMinimo: number; stock: number; ultimoCosto: number | null }
export async function listarInsumos(tx: Tx, est: string): Promise<Insumo[]> {
  return (await tx`select i.id, i.nombre, i.unidad, i.tipo, i.stock_minimo::float sm, coalesce(sum(m.cantidad), 0)::float stock,
      (select m2.costo / nullif(m2.cantidad, 0) from insumo_movimientos m2 where m2.insumo_id = i.id and m2.cantidad > 0 and m2.costo is not null and m2.borrado_en is null order by m2.fecha desc limit 1)::float costo
    from insumos i left join insumo_movimientos m on m.insumo_id = i.id and m.borrado_en is null
    where i.establecimiento_id = ${est} and i.borrado_en is null group by i.id order by i.nombre`)
    .map(i => ({ id: i.id, nombre: i.nombre, unidad: i.unidad, tipo: i.tipo, stockMinimo: i.sm, stock: i.stock, ultimoCosto: i.costo }))
}
export async function crearInsumo(tx: Tx, est: string, i: { nombre: string; unidad: string; tipo: string; stockMinimo: number }): Promise<Resultado> {
  if (!i.nombre.trim()) return { ok: false, error: 'Poné el nombre del insumo' }
  await tx`insert into insumos(establecimiento_id, nombre, unidad, tipo, stock_minimo) values (${est}, ${i.nombre.trim()}, ${i.unidad || 'dosis'}, ${i.tipo}, ${i.stockMinimo || 0})`
  return { ok: true, mensaje: 'Insumo agregado' }
}
export async function moverInsumo(tx: Tx, est: string, m: { insumoId: string; fecha: string; cantidad: number; costo: number | null; notas: string | null }): Promise<Resultado> {
  if (!m.cantidad) return { ok: false, error: 'Poné la cantidad' }
  await tx`insert into insumo_movimientos(establecimiento_id, insumo_id, fecha, cantidad, costo, notas) values (${est}, ${m.insumoId}, ${m.fecha}, ${m.cantidad}, ${m.costo}, ${m.notas})`
  return { ok: true, mensaje: m.cantidad > 0 ? 'Compra registrada' : 'Uso registrado' }
}
