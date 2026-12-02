import type { Tx } from '@/lib/db'
import type { Resultado } from '@/features/carga/datos'

const iso = (d: unknown) => (d == null ? null : d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
export interface Cheque { id: string; tipo: 'recibido' | 'emitido'; numero: string | null; banco: string | null; tercero: string | null; monto: number; emision: string | null; vencimiento: string; estado: string }

export async function listarCheques(tx: Tx, est: string): Promise<Cheque[]> {
  return (await tx`select id, tipo, numero, banco, tercero, monto::float monto, emision, vencimiento, estado from cheques where establecimiento_id = ${est} and borrado_en is null order by (estado = 'pendiente') desc, vencimiento`)
    .map(c => ({ ...c, emision: iso(c.emision), vencimiento: iso(c.vencimiento)! })) as Cheque[]
}
export async function guardarCheque(tx: Tx, est: string, c: Omit<Cheque, 'id' | 'estado'>): Promise<Resultado> {
  if (!(c.monto > 0) || !c.vencimiento) return { ok: false, error: 'Poné el monto y la fecha de cobro' }
  await tx`insert into cheques(establecimiento_id, tipo, numero, banco, tercero, monto, emision, vencimiento) values (${est}, ${c.tipo}, ${c.numero}, ${c.banco}, ${c.tercero}, ${c.monto}, ${c.emision}, ${c.vencimiento})`
  return { ok: true, mensaje: 'Cheque cargado' }
}
export async function cambiarEstadoCheque(tx: Tx, est: string, id: string, estado: string): Promise<Resultado> {
  await tx`update cheques set estado = ${estado} where id = ${id} and establecimiento_id = ${est}`
  return { ok: true, mensaje: 'Cheque actualizado' }
}

export async function presupuestos(tx: Tx, est: string, campania: number) {
  return new Map((await tx`select categoria_id, monto::float monto from presupuestos where establecimiento_id = ${est} and campania = ${campania} and borrado_en is null`).map(p => [p.categoria_id as string, p.monto as number]))
}
export async function guardarPresupuesto(tx: Tx, est: string, campania: number, categoriaId: string, monto: number): Promise<Resultado> {
  const [ya] = await tx`select id from presupuestos where establecimiento_id = ${est} and campania = ${campania} and categoria_id = ${categoriaId} and borrado_en is null`
  if (ya) await tx`update presupuestos set monto = ${monto} where id = ${ya.id}`
  else await tx`insert into presupuestos(establecimiento_id, campania, categoria_id, monto) values (${est}, ${campania}, ${categoriaId}, ${monto})`
  return { ok: true, mensaje: 'Presupuesto guardado' }
}

export interface Precio { fecha: string; dolar: number | null; terneroKg: number | null; vacaKg: number | null; novilloKg: number | null }
export async function listarPrecios(tx: Tx, est: string): Promise<Precio[]> {
  return (await tx`select fecha, dolar::float, ternero_kg::float, vaca_kg::float, novillo_kg::float from precios_referencia where establecimiento_id = ${est} and borrado_en is null order by fecha`)
    .map(p => ({ fecha: iso(p.fecha)!, dolar: p.dolar, terneroKg: p.ternero_kg, vacaKg: p.vaca_kg, novilloKg: p.novillo_kg }))
}
export async function guardarPrecio(tx: Tx, est: string, p: Precio): Promise<Resultado> {
  if (!p.fecha || (!p.dolar && !p.terneroKg && !p.vacaKg && !p.novilloKg)) return { ok: false, error: 'Poné la fecha y al menos un precio' }
  const [ya] = await tx`select id from precios_referencia where establecimiento_id = ${est} and fecha = ${p.fecha} and borrado_en is null`
  if (ya) await tx`update precios_referencia set dolar = coalesce(${p.dolar}, dolar), ternero_kg = coalesce(${p.terneroKg}, ternero_kg), vaca_kg = coalesce(${p.vacaKg}, vaca_kg), novillo_kg = coalesce(${p.novilloKg}, novillo_kg) where id = ${ya.id}`
  else await tx`insert into precios_referencia(establecimiento_id, fecha, dolar, ternero_kg, vaca_kg, novillo_kg, fuente) values (${est}, ${p.fecha}, ${p.dolar}, ${p.terneroKg}, ${p.vacaKg}, ${p.novilloKg}, 'manual')`
  return { ok: true, mensaje: 'Precios guardados' }
}

/** El precio vigente a una fecha: el último cargado antes, o el primero si no hay anterior. */
export function precioA(ps: Precio[], fecha: string, campo: 'dolar' | 'terneroKg'): number | null {
  const conDato = ps.filter(p => p[campo]); if (!conDato.length) return null
  let v = conDato[0][campo]
  for (const p of conDato) if (p.fecha <= fecha) v = p[campo]
  return v
}
