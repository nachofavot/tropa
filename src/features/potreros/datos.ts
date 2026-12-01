import type { Tx } from '@/lib/db'

export interface PotreroDatos { id?: string; nombre: string; uso: string; recurso?: string | null; hectareas: number; orden?: number }
export { USOS } from './usos'

export async function listarPotreros(tx: Tx, est: string) {
  return tx`select p.id, p.nombre, p.uso, p.recurso, p.hectareas::float as hectareas, p.orden,
    (select count(*)::int from animales a where a.potrero_id = p.id and a.estado = 'activo' and a.borrado_en is null) as animales
    from potreros p where p.establecimiento_id = ${est} and p.borrado_en is null order by p.orden, p.nombre`
}

export async function guardarPotrero(tx: Tx, est: string, p: PotreroDatos): Promise<string> {
  if (!p.nombre.trim()) throw new Error('El potrero necesita un nombre')
  if (!(p.hectareas >= 0)) throw new Error('Las hectáreas no pueden ser negativas')
  if (p.id) {
    await tx`update potreros set nombre = ${p.nombre.trim()}, uso = ${p.uso}, recurso = ${p.recurso || null}, hectareas = ${p.hectareas}, orden = ${p.orden ?? 0} where id = ${p.id} and establecimiento_id = ${est}`
    return p.id
  }
  const [r] = await tx`insert into potreros(establecimiento_id, nombre, uso, recurso, hectareas, orden) values (${est}, ${p.nombre.trim()}, ${p.uso}, ${p.recurso || null}, ${p.hectareas}, ${p.orden ?? 0}) returning id`
  return r.id
}

export async function borrarPotrero(tx: Tx, est: string, id: string) {
  const [{ n }] = await tx`select count(*)::int as n from animales where potrero_id = ${id} and estado = 'activo' and borrado_en is null`
  if (n > 0) throw new Error('Ese potrero tiene hacienda: primero mové los animales')
  await tx`update potreros set borrado_en = now() where id = ${id} and establecimiento_id = ${est}`
}
