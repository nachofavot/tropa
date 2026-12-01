'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { invitarUsuario } from '@/features/cuenta/acciones'
import { cambiarMiembro, guardarEstablecimiento } from './datos'

type R = { ok: true; mensaje: string } | { ok: false; error: string }
const t = (f: FormData, k: string) => String(f.get(k) || '').trim() || null

export async function guardarEstablecimientoAccion(f: FormData): Promise<R> {
  const c = await exigirContexto(true)
  const r = await conUsuario(c.usuario.id, tx => guardarEstablecimiento(tx, c.establecimiento.id, { nombre: String(f.get('nombre') || ''), renspa: t(f, 'renspa'), cuig: t(f, 'cuig'), localidad: t(f, 'localidad') }))
  if (!r.ok) return r
  revalidatePath('/', 'layout')
  return { ok: true, mensaje: 'Datos del campo guardados' }
}

export async function invitarAccion(f: FormData): Promise<R> {
  const email = String(f.get('email') || '').trim()
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Poné un email válido' }
  const r = await invitarUsuario(email, f.get('rol') === 'admin' ? 'admin' : 'empleado', t(f, 'nombre') ?? undefined)
  revalidatePath('/configuracion/usuarios')
  return r.ok ? { ok: true, mensaje: r.mensaje ?? 'Listo' } : r
}

export async function cambiarMiembroAccion(id: string, cambio: { rol: 'admin' | 'empleado' } | { quitar: true }): Promise<R> {
  const c = await exigirContexto(true)
  const r = await conUsuario(c.usuario.id, tx => cambiarMiembro(tx, c.establecimiento.id, id, cambio))
  if (!r.ok) return r
  revalidatePath('/configuracion/usuarios')
  return { ok: true, mensaje: 'quitar' in cambio ? 'Usuario quitado del campo' : 'Rol actualizado' }
}
