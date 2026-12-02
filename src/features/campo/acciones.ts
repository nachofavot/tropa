'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarLluvia, cargarRecuento } from './datos'

const t = (f: FormData, k: string) => String(f.get(k) || '').trim()
export async function lluviaAccion(f: FormData) {
  const c = await exigirContexto()
  const r = await conUsuario(c.usuario.id, tx => cargarLluvia(tx, c.establecimiento.id, { fecha: t(f, 'fecha') || hoyAR(), mm: Number(t(f, 'mm').replace(',', '.')), potreroId: t(f, 'potrero') || null }))
  if (r.ok) revalidatePath('/potreros')
  return r
}
export async function recuentoAccion(f: FormData) {
  const c = await exigirContexto()
  const r = await conUsuario(c.usuario.id, tx => cargarRecuento(tx, c.establecimiento.id, { potreroId: t(f, 'potrero'), fecha: t(f, 'fecha') || hoyAR(), contados: Number(t(f, 'contados')), notas: t(f, 'notas') || null }))
  if (r.ok) revalidatePath('/ganaderia')
  return r
}
