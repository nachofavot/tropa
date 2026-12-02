'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { crearTanda, entrarAnimales, cargarEntrega, cerrarTanda } from './datos'

type R = { ok: true; mensaje: string } | { ok: false; error: string }
const t = (f: FormData, k: string) => String(f.get(k) || '').trim()
const n = (s: string) => Number(s.replace(/\./g, '').replace(',', '.')) || 0
const listo = (r: R) => { if (r.ok) { revalidatePath('/engorde', 'layout'); revalidatePath('/inicio') } return r }

export async function crearTandaAccion(f: FormData): Promise<R> {
  const c = await exigirContexto(true)
  const r = await conUsuario(c.usuario.id, tx => crearTanda(tx, c.establecimiento.id, { nombre: t(f, 'nombre'), inicio: t(f, 'inicio'), objetivo: n(t(f, 'objetivo')), precioBalanceado: n(t(f, 'precio')), potreroId: t(f, 'potrero') || null }))
  if (r.ok) { revalidatePath('/engorde'); redirect(`/engorde/${r.mensaje.split('|')[1]}`) }
  return r
}
export async function entrarAccion(tandaId: string, f: FormData): Promise<R> {
  const c = await exigirContexto()
  return listo(await conUsuario(c.usuario.id, tx => entrarAnimales(tx, c.establecimiento.id, tandaId, f.getAll('animal').map(String), t(f, 'fecha') || hoyAR(), hoyAR())))
}
export async function entregaAccion(tandaId: string, f: FormData): Promise<R> {
  const c = await exigirContexto()
  return listo(await conUsuario(c.usuario.id, tx => cargarEntrega(tx, c.establecimiento.id, { tandaId, fecha: t(f, 'fecha') || hoyAR(), kg: n(t(f, 'kg')), costo: c.rol === 'admin' && t(f, 'costo') ? n(t(f, 'costo')) : null })))
}
export async function cerrarAccion(tandaId: string): Promise<R> {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => cerrarTanda(tx, c.establecimiento.id, tandaId, hoyAR())))
}
