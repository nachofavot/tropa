import type { Tx } from '@/lib/db'
import type { Resultado } from '@/features/carga/datos'

const iso = (d: unknown) => (d == null ? null : d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
export interface Maquina { id: string; nombre: string; tipo: string | null; marca: string | null; modelo: string | null; anio: number | null; horas: number | null; notas: string | null
  mantenimientos: { id: string; fecha: string; tipo: string; horas: number | null; costo: number | null; proximoFecha: string | null; proximoHoras: number | null; notas: string | null }[] }

export async function listarMaquinas(tx: Tx, est: string): Promise<Maquina[]> {
  const ms = await tx`select id, nombre, tipo, marca, modelo, anio, horas::float, notas from maquinas where establecimiento_id = ${est} and borrado_en is null order by nombre`
  const ts = await tx`select id, maquina_id, fecha, tipo, horas::float, costo::float, proximo_fecha, proximo_horas::float, notas from mantenimientos where establecimiento_id = ${est} and borrado_en is null order by fecha desc`
  return ms.map(m => ({ id: m.id, nombre: m.nombre, tipo: m.tipo, marca: m.marca, modelo: m.modelo, anio: m.anio, horas: m.horas, notas: m.notas,
    mantenimientos: ts.filter(t => t.maquina_id === m.id).map(t => ({ id: t.id, fecha: iso(t.fecha)!, tipo: t.tipo, horas: t.horas, costo: t.costo, proximoFecha: iso(t.proximo_fecha), proximoHoras: t.proximo_horas, notas: t.notas })) }))
}

/** Estado del próximo service: vencido, pronto (7 días o 10 horas) o al día. */
export function estadoService(m: Maquina, hoy: string): { nivel: 'r' | 'o' | 'g' | null; texto: string } {
  const u = m.mantenimientos[0]
  if (!u || (!u.proximoFecha && u.proximoHoras == null)) return { nivel: null, texto: 'Sin próximo service' }
  const pronto = new Date(Date.parse(hoy) + 7 * 864e5).toISOString().slice(0, 10)
  if ((u.proximoFecha && u.proximoFecha < hoy) || (u.proximoHoras != null && m.horas != null && m.horas >= u.proximoHoras)) return { nivel: 'r', texto: 'Service vencido' }
  if ((u.proximoFecha && u.proximoFecha <= pronto) || (u.proximoHoras != null && m.horas != null && m.horas >= u.proximoHoras - 10)) return { nivel: 'o', texto: 'Service pronto' }
  return { nivel: 'g', texto: 'Al día' }
}

export async function guardarMaquina(tx: Tx, est: string, m: { nombre: string; tipo: string | null; marca: string | null; modelo: string | null; anio: number | null; horas: number | null }): Promise<Resultado> {
  if (!m.nombre.trim()) return { ok: false, error: 'Poné el nombre del equipo' }
  await tx`insert into maquinas(establecimiento_id, nombre, tipo, marca, modelo, anio, horas) values (${est}, ${m.nombre.trim()}, ${m.tipo}, ${m.marca}, ${m.modelo}, ${m.anio}, ${m.horas})`
  return { ok: true, mensaje: 'Equipo agregado' }
}
export async function guardarMantenimiento(tx: Tx, est: string, m: { maquinaId: string; fecha: string; tipo: string; horas: number | null; costo: number | null; proximoFecha: string | null; proximoHoras: number | null; notas: string | null }): Promise<Resultado> {
  if (!m.tipo.trim()) return { ok: false, error: 'Poné qué se hizo' }
  await tx`insert into mantenimientos(establecimiento_id, maquina_id, fecha, tipo, horas, costo, proximo_fecha, proximo_horas, notas) values (${est}, ${m.maquinaId}, ${m.fecha}, ${m.tipo.trim()}, ${m.horas}, ${m.costo}, ${m.proximoFecha}, ${m.proximoHoras}, ${m.notas})`
  if (m.horas != null) await tx`update maquinas set horas = greatest(coalesce(horas, 0), ${m.horas}) where id = ${m.maquinaId}`
  return { ok: true, mensaje: 'Mantenimiento cargado' }
}
export async function actualizarHoras(tx: Tx, est: string, id: string, horas: number): Promise<Resultado> {
  await tx`update maquinas set horas = ${horas} where id = ${id} and establecimiento_id = ${est}`
  return { ok: true, mensaje: 'Horas actualizadas' }
}
