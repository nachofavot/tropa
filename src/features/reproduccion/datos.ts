import type { Tx } from '@/lib/db'
import { type Rodeo, armarServicio, categoria } from '@/domain/rodeo'
import { diasEntre } from '@/domain/fechas'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
export interface Temporada { id: string; anio: number; inicio: string; fin: string; notas: string | null }

export async function temporadas(tx: Tx, est: string): Promise<Temporada[]> {
  return (await tx`select id, anio, inicio, fin, notas from temporadas_servicio where establecimiento_id = ${est} and borrado_en is null order by anio desc`)
    .map(t => ({ id: t.id, anio: t.anio, inicio: iso(t.inicio), fin: iso(t.fin), notas: t.notas }))
}
export async function asignaciones(tx: Tx, temporadaId: string) {
  return new Map((await tx`select hembra_id, toro_id from servicio_asignaciones where temporada_id = ${temporadaId} and borrado_en is null`).map(a => [a.hembra_id as string, a.toro_id as string | null]))
}

/** Hembras en edad de servicio a la fecha de inicio: vacas y vaquillonas de 15 meses o más. */
export const hembrasServicio = (r: Rodeo, inicio: string) => r.animales.filter(a => a.estado === 'activo' && a.sexo === 'H' && ['Vaca', 'Vaquillona'].includes(categoria(a, inicio)) && diasEntre(a.nacimiento, inicio) >= 456)
export const torosActivos = (r: Rodeo) => r.animales.filter(a => a.estado === 'activo' && a.esToro)

export async function crearTemporada(tx: Tx, est: string, t: { anio: number; inicio: string; fin: string }) {
  if (t.fin < t.inicio) return { ok: false as const, error: 'El fin tiene que ser después del inicio' }
  const [ya] = await tx`select 1 from temporadas_servicio where establecimiento_id = ${est} and anio = ${t.anio} and borrado_en is null`
  if (ya) return { ok: false as const, error: `Ya hay un servicio cargado para ${t.anio}` }
  await tx`insert into temporadas_servicio(establecimiento_id, anio, inicio, fin) values (${est}, ${t.anio}, ${t.inicio}, ${t.fin})`
  return { ok: true as const, mensaje: `Servicio ${t.anio} creado` }
}

/** Asigna un toro a una hembra y deja el evento de servicio (sirve para deducir el padre al nacer la cría). */
export async function asignarToro(tx: Tx, est: string, temporadaId: string, hembraId: string, toroId: string | null) {
  const [t] = await tx`select inicio from temporadas_servicio where id = ${temporadaId} and establecimiento_id = ${est} and borrado_en is null`
  if (!t) return { ok: false as const, error: 'No se encontró el servicio' }
  const [a] = await tx`select id from servicio_asignaciones where temporada_id = ${temporadaId} and hembra_id = ${hembraId} and borrado_en is null`
  if (a) await tx`update servicio_asignaciones set toro_id = ${toroId} where id = ${a.id}`
  else await tx`insert into servicio_asignaciones(establecimiento_id, temporada_id, hembra_id, toro_id) values (${est}, ${temporadaId}, ${hembraId}, ${toroId})`
  const [ev] = await tx`select id from eventos where animal_id = ${hembraId} and tipo = 'servicio' and datos->>'temporada_id' = ${temporadaId} and borrado_en is null`
  if (ev && toroId) await tx`update eventos set datos = ${tx.json({ toro_id: toroId, temporada_id: temporadaId })} where id = ${ev.id}`
  else if (ev) await tx`update eventos set borrado_en = now() where id = ${ev.id}`
  else if (toroId) await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${est}, ${hembraId}, 'servicio', ${iso(t.inicio)}, ${tx.json({ toro_id: toroId, temporada_id: temporadaId })})`
  return { ok: true as const, mensaje: 'Toro asignado' }
}

export async function armarYGuardar(tx: Tx, est: string, r: Rodeo, temporada: Temporada) {
  const plan = armarServicio(r, hembrasServicio(r, temporada.inicio), torosActivos(r))
  if (!plan) return { ok: false as const, error: 'No hay toros activos: cargá al menos uno (en la ficha, "es toro")' }
  for (const p of plan.plan) await asignarToro(tx, est, temporada.id, p.hembra.id, p.toro.id)
  const par = plan.plan.filter(p => p.pariente).length
  return { ok: true as const, mensaje: `Servicio armado: ${plan.plan.length} hembras con ${plan.carga.size} toros${par ? ` (${par} sin alternativa a un pariente)` : ', sin parientes'}` }
}
