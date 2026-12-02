'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarPesada, cargarSanidad, cargarTacto, cargarDestete, moverPotrero, cargarObservacion } from '@/features/carga/datos'

export type AccionManga = 'pesar' | 'vacunar' | 'tactar' | 'destetar' | 'mover' | 'observar'
export interface PasoManga { animalId: string; accion: AccionManga; kg?: number; producto?: string; tipoSanidad?: 'vacuna' | 'tratamiento' | 'antiparasitario'; prenada?: boolean; cc?: number; potreroId?: string; texto?: string }
export type ResultadoManga = { ok: true; mensaje: string; eventoId: string; potreroAnterior: string | null } | { ok: false; error: string }

/** Un animal en la manga: guarda el evento y devuelve lo necesario para deshacerlo. */
export async function pasoManga(p: PasoManga): Promise<ResultadoManga> {
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id
  return conUsuario(c.usuario.id, async tx => {
    const [a] = await tx`select potrero_id from animales where id = ${p.animalId} and establecimiento_id = ${est} and estado = 'activo' and borrado_en is null`
    if (!a) return { ok: false as const, error: 'Ese animal no está en el rodeo' }
    const r =
      p.accion === 'pesar' ? (p.kg && p.kg > 0 ? await cargarPesada(tx, est, { animalId: p.animalId, fecha: hoy, kg: p.kg }, hoy) : { ok: false as const, error: 'Poné el peso' }) :
      p.accion === 'vacunar' ? await cargarSanidad(tx, est, { animalIds: [p.animalId], fecha: hoy, producto: p.producto || '', tipo: p.tipoSanidad || 'vacuna' }, hoy) :
      p.accion === 'tactar' ? await cargarTacto(tx, est, { animalId: p.animalId, fecha: hoy, prenada: !!p.prenada, condicionCorporal: p.cc }, hoy) :
      p.accion === 'destetar' ? await cargarDestete(tx, est, { animalIds: [p.animalId], fecha: hoy, kgPorAnimal: p.kg ? { [p.animalId]: p.kg } : undefined }, hoy) :
      p.accion === 'mover' ? (p.potreroId ? await moverPotrero(tx, est, { animalIds: [p.animalId], potreroId: p.potreroId, fecha: hoy }, hoy) : { ok: false as const, error: 'Elegí el potrero' }) :
      await cargarObservacion(tx, est, { animalId: p.animalId, fecha: hoy, texto: p.texto || '' }, hoy)
    if (!r.ok) return r
    const [e] = await tx`select id from eventos where animal_id = ${p.animalId} and borrado_en is null order by creado_en desc limit 1`
    return { ok: true as const, mensaje: r.mensaje, eventoId: e.id, potreroAnterior: p.accion === 'mover' ? a.potrero_id : null }
  })
}

export async function deshacerManga(eventoId: string, animalId: string, potreroAnterior: string | null, eraMovimiento: boolean) {
  const c = await exigirContexto()
  await conUsuario(c.usuario.id, async tx => {
    await tx`update eventos set borrado_en = now() where id = ${eventoId} and establecimiento_id = ${c.establecimiento.id}`
    if (eraMovimiento) await tx`update animales set potrero_id = ${potreroAnterior} where id = ${animalId} and establecimiento_id = ${c.establecimiento.id}`
  })
  revalidatePath('/ganaderia')
  return { ok: true as const, mensaje: 'Deshecho' }
}
