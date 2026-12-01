'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { borrarPotrero, guardarPotrero, type PotreroDatos } from './datos'

export async function guardarPotreroAccion(p: PotreroDatos) {
  const c = await exigirContexto(true)
  try { await conUsuario(c.usuario.id, tx => guardarPotrero(tx, c.establecimiento.id, p)) }
  catch (e) { return { ok: false as const, error: (e as Error).message } }
  revalidatePath('/configuracion/potreros')
  return { ok: true as const, mensaje: 'Potrero guardado' }
}

export async function borrarPotreroAccion(id: string) {
  const c = await exigirContexto(true)
  try { await conUsuario(c.usuario.id, tx => borrarPotrero(tx, c.establecimiento.id, id)) }
  catch (e) { return { ok: false as const, error: (e as Error).message } }
  revalidatePath('/configuracion/potreros')
  return { ok: true as const, mensaje: 'Potrero eliminado' }
}
