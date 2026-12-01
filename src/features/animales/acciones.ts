'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'

export async function borrarEvento(eventoId: string, animalId: string) {
  const c = await exigirContexto()
  await conUsuario(c.usuario.id, tx => tx`update eventos set borrado_en = now() where id = ${eventoId} and establecimiento_id = ${c.establecimiento.id}`)
  revalidatePath(`/animal/${animalId}`)
  return { ok: true as const, mensaje: 'Registro borrado' }
}
