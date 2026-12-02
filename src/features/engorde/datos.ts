import type { Tx } from '@/lib/db'
import { type Rodeo, pesoA, promedio } from '@/domain/rodeo'
import { diasEntre } from '@/domain/fechas'
import { moverPotrero, type Resultado } from '@/features/carga/datos'

const iso = (d: unknown) => (d == null ? null : d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
export interface Tanda { id: string; nombre: string; inicio: string; fin: string | null; objetivo: number; precioBalanceado: number; potreroId: string | null; notas: string | null; animales: { animalId: string; entrada: string; salida: string | null }[]; entregas: { id: string; fecha: string; kg: number; costo: number | null }[] }

export async function listarTandas(tx: Tx, est: string): Promise<Tanda[]> {
  const ts = await tx`select * from tandas_encierre where establecimiento_id = ${est} and borrado_en is null order by inicio desc`
  const as = await tx`select tanda_id, animal_id, entrada, salida from tanda_animales where establecimiento_id = ${est} and borrado_en is null`
  const es = await tx`select id, tanda_id, fecha, kg::float, costo::float from entregas_balanceado where establecimiento_id = ${est} and borrado_en is null order by fecha`
  return ts.map(t => ({ id: t.id, nombre: t.nombre, inicio: iso(t.inicio)!, fin: iso(t.fin), objetivo: Number(t.peso_objetivo), precioBalanceado: Number(t.precio_balanceado), potreroId: t.potrero_id, notas: t.notas,
    animales: as.filter(a => a.tanda_id === t.id).map(a => ({ animalId: a.animal_id, entrada: iso(a.entrada)!, salida: iso(a.salida) })),
    entregas: es.filter(e => e.tanda_id === t.id).map(e => ({ id: e.id, fecha: iso(e.fecha)!, kg: e.kg, costo: e.costo })) }))
}

/** Números de una tanda a hoy: kilos ganados, ganancia diaria, conversión y costo por kilo. */
export function resumenTanda(t: Tanda, r: Rodeo) {
  const hasta = t.fin ?? r.hoy
  const filas = t.animales.map(x => {
    const a = r.porId.get(x.animalId)!, fin = x.salida ?? hasta
    const pin = a ? pesoA(a, x.entrada) ?? a.pesadas.find(p => p.fecha >= x.entrada) ?? null : null
    const pout = a ? pesoA(a, fin) : null
    const dias = diasEntre(x.entrada, fin)
    const gan = pin && pout && pout.fecha > pin.fecha ? pout.kg - pin.kg : null
    return { a, entrada: x.entrada, salida: x.salida, pin: pin?.kg ?? null, pout: pout?.kg ?? null, dias, ganado: gan, gdp: gan != null && pout && pin ? gan / Math.max(1, diasEntre(pin.fecha, pout.fecha)) : null }
  }).filter(f => f.a)
  const activos = filas.filter(f => !f.salida && f.a.estado === 'activo')
  const kgBal = t.entregas.reduce((s, e) => s + e.kg, 0)
  const costoBal = t.entregas.reduce((s, e) => s + (e.costo ?? e.kg * t.precioBalanceado), 0)
  const ganado = filas.reduce((s, f) => s + (f.ganado ?? 0), 0)
  return {
    filas, activos, cabezas: activos.length,
    pesoProm: promedio(activos.map(f => f.pout).filter((x): x is number => x != null)),
    gdp: promedio(filas.map(f => f.gdp).filter((x): x is number => x != null)),
    kgBal, costoBal, ganado,
    conversion: ganado > 0 ? kgBal / ganado : null,
    costoKg: ganado > 0 ? costoBal / ganado : null,
    listos: activos.filter(f => (f.pout ?? 0) >= t.objetivo),
  }
}

export async function crearTanda(tx: Tx, est: string, t: { nombre: string; inicio: string; objetivo: number; precioBalanceado: number; potreroId: string | null }): Promise<Resultado> {
  if (!t.nombre.trim() || !t.inicio) return { ok: false, error: 'Poné nombre y fecha de entrada' }
  const [n] = await tx`insert into tandas_encierre(establecimiento_id, nombre, inicio, peso_objetivo, precio_balanceado, potrero_id) values (${est}, ${t.nombre.trim()}, ${t.inicio}, ${t.objetivo || 380}, ${t.precioBalanceado || 0}, ${t.potreroId}) returning id`
  return { ok: true, mensaje: `Tanda creada|${n.id}` }
}

export async function entrarAnimales(tx: Tx, est: string, tandaId: string, ids: string[], fecha: string, hoy: string): Promise<Resultado> {
  if (!ids.length) return { ok: false, error: 'Elegí al menos un animal' }
  const [t] = await tx`select potrero_id from tandas_encierre where id = ${tandaId} and establecimiento_id = ${est} and borrado_en is null and fin is null`
  if (!t) return { ok: false, error: 'La tanda no existe o ya está cerrada' }
  let n = 0
  for (const id of ids) {
    const [ya] = await tx`select 1 from tanda_animales ta join tandas_encierre te on te.id = ta.tanda_id where ta.animal_id = ${id} and ta.salida is null and ta.borrado_en is null and te.fin is null`
    if (ya) continue
    await tx`insert into tanda_animales(establecimiento_id, tanda_id, animal_id, entrada) values (${est}, ${tandaId}, ${id}, ${fecha})`
    n++
  }
  if (t.potrero_id && n) { const m = await moverPotrero(tx, est, { animalIds: ids, potreroId: t.potrero_id, fecha }, hoy); if (!m.ok) return m }
  return n ? { ok: true, mensaje: n === 1 ? "Entró 1 animal al encierre" : `Entraron ${n} animales al encierre` } : { ok: false, error: 'Esos animales ya estaban en un encierre' }
}

export async function cargarEntrega(tx: Tx, est: string, e: { tandaId: string; fecha: string; kg: number; costo: number | null }): Promise<Resultado> {
  if (!(e.kg > 0)) return { ok: false, error: 'Poné los kilos de balanceado' }
  await tx`insert into entregas_balanceado(establecimiento_id, tanda_id, fecha, kg, costo) values (${est}, ${e.tandaId}, ${e.fecha}, ${e.kg}, ${e.costo})`
  return { ok: true, mensaje: `Entrega de ${e.kg.toLocaleString('es-AR')} kg cargada` }
}

export async function cerrarTanda(tx: Tx, est: string, id: string, fecha: string): Promise<Resultado> {
  await tx`update tandas_encierre set fin = ${fecha} where id = ${id} and establecimiento_id = ${est}`
  await tx`update tanda_animales set salida = ${fecha} where tanda_id = ${id} and salida is null`
  return { ok: true, mensaje: 'Tanda cerrada' }
}
