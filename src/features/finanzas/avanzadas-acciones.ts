'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { guardarCheque, cambiarEstadoCheque, guardarPresupuesto, guardarPrecio } from './avanzadas'

const t = (f: FormData, k: string) => String(f.get(k) || '').trim()
const n = (s: string) => (s ? Number(s.replace(/\./g, '').replace(',', '.')) : null)
const listo = <T extends { ok: boolean }>(r: T) => { if (r.ok) { revalidatePath('/finanzas'); revalidatePath('/inicio') } return r }

export async function chequeAccion(f: FormData) {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => guardarCheque(tx, c.establecimiento.id, { tipo: t(f, 'tipo') === 'emitido' ? 'emitido' : 'recibido', numero: t(f, 'numero') || null, banco: t(f, 'banco') || null, tercero: t(f, 'tercero') || null, monto: n(t(f, 'monto')) ?? 0, emision: t(f, 'emision') || null, vencimiento: t(f, 'vencimiento') })))
}
export async function estadoChequeAccion(id: string, estado: string) {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => cambiarEstadoCheque(tx, c.establecimiento.id, id, estado)))
}
export async function presupuestoAccion(campania: number, categoriaId: string, f: FormData) {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => guardarPresupuesto(tx, c.establecimiento.id, campania, categoriaId, n(t(f, 'monto')) ?? 0)))
}
export async function precioAccion(f: FormData) {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => guardarPrecio(tx, c.establecimiento.id, { fecha: t(f, 'fecha'), dolar: n(t(f, 'dolar')), terneroKg: n(t(f, 'ternero')), vacaKg: n(t(f, 'vaca')), novilloKg: n(t(f, 'novillo')) })))
}
