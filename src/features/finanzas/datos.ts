import type { Tx } from '@/lib/db'
import { claveMovimiento, type MovimientoNuevo } from '@/features/importar/gastosbot'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : (d as string))
export interface Movimiento { id: string; fecha: string; tipo: 'in' | 'out'; categoria: string; concepto: string; monto: number; origen: string; operacionId: string | null }

export async function categorias(tx: Tx, est: string) {
  return (await tx`select id, nombre, tipo from categorias_fin where establecimiento_id = ${est} and borrado_en is null order by tipo desc, nombre`).map(r => ({ id: r.id as string, nombre: r.nombre as string, tipo: r.tipo as 'in' | 'out' }))
}
async function categoriaId(tx: Tx, est: string, nombre: string, tipo: 'in' | 'out') {
  const [c] = await tx`select id from categorias_fin where establecimiento_id = ${est} and nombre = ${nombre} and borrado_en is null`
  if (c) return c.id as string
  const [n] = await tx`insert into categorias_fin(establecimiento_id, nombre, tipo) values (${est}, ${nombre}, ${tipo}) returning id`
  return n.id as string
}

export async function listarMovimientos(tx: Tx, est: string, f: { q?: string; tipo?: 'in' | 'out' | ''; categoria?: string; desde?: string; hasta?: string }): Promise<Movimiento[]> {
  const q = (f.q || '').trim()
  const r = await tx`select m.id, m.fecha, m.tipo, c.nombre as categoria, m.concepto, m.monto::float as monto, m.origen, m.operacion_id
    from movimientos_financieros m join categorias_fin c on c.id = m.categoria_id
    where m.establecimiento_id = ${est} and m.borrado_en is null
      ${f.tipo ? tx`and m.tipo = ${f.tipo}` : tx``} ${f.categoria ? tx`and c.nombre = ${f.categoria}` : tx``}
      ${f.desde ? tx`and m.fecha >= ${f.desde}` : tx``} ${f.hasta ? tx`and m.fecha <= ${f.hasta}` : tx``}
      ${q ? tx`and m.concepto ilike ${'%' + q + '%'}` : tx``}
    order by m.fecha desc, m.creado_en desc`
  return r.map(x => ({ id: x.id, fecha: iso(x.fecha), tipo: x.tipo, categoria: x.categoria, concepto: x.concepto, monto: x.monto, origen: x.origen, operacionId: x.operacion_id }))
}

export async function guardarMovimiento(tx: Tx, est: string, m: { id?: string; fecha: string; tipo: 'in' | 'out'; categoria: string; concepto: string; monto: number }): Promise<string> {
  if (!m.concepto.trim()) throw new Error('Escribí el concepto')
  if (!(m.monto > 0)) throw new Error('El monto tiene que ser mayor a cero')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.fecha)) throw new Error('Fecha inválida')
  const cat = await categoriaId(tx, est, m.categoria, m.tipo)
  if (m.id) {
    await tx`update movimientos_financieros set fecha = ${m.fecha}, tipo = ${m.tipo}, categoria_id = ${cat}, concepto = ${m.concepto.trim()}, monto = ${m.monto} where id = ${m.id} and establecimiento_id = ${est}`
    return m.id
  }
  const [r] = await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto) values (${est}, ${m.fecha}, ${m.tipo}, ${cat}, ${m.concepto.trim()}, ${m.monto}) returning id`
  return r.id
}

export async function borrarMovimiento(tx: Tx, est: string, id: string) {
  await tx`update movimientos_financieros set borrado_en = now() where id = ${id} and establecimiento_id = ${est}`
}

export async function importarMovimientos(tx: Tx, est: string, items: MovimientoNuevo[], origen: 'gastosbot' | 'planilla') {
  let nuevos = 0, repetidos = 0
  const vistos = new Map<string, number>()
  for (const it of items) {
    const base = claveMovimiento(it), k = vistos.get(base) ?? 0
    vistos.set(base, k + 1)
    const clave = k ? `${base}#${k}` : base
    const r = await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto, origen, clave_externa)
      values (${est}, ${it.fecha}, ${it.tipo}, ${await categoriaId(tx, est, it.categoria, it.tipo)}, ${it.concepto}, ${it.monto}, ${origen}, ${clave})
      on conflict (establecimiento_id, clave_externa) where clave_externa is not null do nothing returning id`
    r.length ? nuevos++ : repetidos++
  }
  return { nuevos, repetidos }
}

export async function resumen(tx: Tx, est: string, hoy: string) {
  const desde = new Date(Date.parse(hoy + 'T12:00:00Z') - 365 * 864e5).toISOString().slice(0, 10)
  const [r] = await tx`select coalesce(sum(monto) filter (where tipo='in'),0)::float as i, coalesce(sum(monto) filter (where tipo='out'),0)::float as o
    from movimientos_financieros where establecimiento_id = ${est} and borrado_en is null and fecha > ${desde} and fecha <= ${hoy}`
  return { ingresos: r.i, egresos: r.o, resultado: r.i - r.o }
}
