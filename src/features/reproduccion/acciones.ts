'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { crearTemporada, asignarToro, armarYGuardar, temporadas } from './datos'

type R = { ok: true; mensaje: string } | { ok: false; error: string }
const listo = (r: R) => { if (r.ok) revalidatePath('/reproduccion'); return r }

export async function crearTemporadaAccion(f: FormData): Promise<R> {
  const c = await exigirContexto(true)
  const anio = Number(f.get('anio')), inicio = String(f.get('inicio') || ''), fin = String(f.get('fin') || '')
  if (!anio || !inicio || !fin) return { ok: false, error: 'Completá año, inicio y fin' }
  return listo(await conUsuario(c.usuario.id, tx => crearTemporada(tx, c.establecimiento.id, { anio, inicio, fin })))
}
export async function asignarToroAccion(temporadaId: string, hembraId: string, toroId: string): Promise<R> {
  const c = await exigirContexto()
  return listo(await conUsuario(c.usuario.id, tx => asignarToro(tx, c.establecimiento.id, temporadaId, hembraId, toroId || null)))
}
export async function armarServicioAccion(temporadaId: string): Promise<R> {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, async tx => {
    const t = (await temporadas(tx, c.establecimiento.id)).find(x => x.id === temporadaId)
    if (!t) return { ok: false as const, error: 'No se encontró el servicio' }
    return armarYGuardar(tx, c.establecimiento.id, await cargarRodeo(tx, c.establecimiento.id, hoyAR()), t)
  }))
}
export async function marcarReposicionAccion(animalId: string, valor: boolean): Promise<R> {
  const c = await exigirContexto()
  await conUsuario(c.usuario.id, tx => tx`update animales set reposicion = ${valor} where id = ${animalId} and establecimiento_id = ${c.establecimiento.id}`)
  return listo({ ok: true, mensaje: valor ? 'Marcada para reposición' : 'Sacada de reposición' })
}
