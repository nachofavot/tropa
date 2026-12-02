'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'

/** Arma un catálogo de venta con los animales elegidos y devuelve el enlace público. */
export async function crearCatalogo(ids: string[], titulo: string, precioKg: number | null) {
  const c = await exigirContexto(true)
  if (!ids.length) return { ok: false as const, error: 'Elegí animales' }
  const [cat] = await conUsuario(c.usuario.id, tx => tx`insert into catalogos(establecimiento_id, titulo, animales, precio_kg) values (${c.establecimiento.id}, ${titulo || 'Hacienda en venta'}, ${ids}, ${precioKg}) returning token`)
  revalidatePath('/ganaderia')
  return { ok: true as const, mensaje: 'Catálogo creado', token: cat.token as string }
}
export async function desactivarCatalogo(id: string) {
  const c = await exigirContexto(true)
  await conUsuario(c.usuario.id, tx => tx`update catalogos set activo = false where id = ${id} and establecimiento_id = ${c.establecimiento.id}`)
  revalidatePath('/ganaderia')
  return { ok: true as const, mensaje: 'El enlace dejó de funcionar' }
}
