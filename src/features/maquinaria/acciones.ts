'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { guardarMaquina, guardarMantenimiento, actualizarHoras } from './datos'

const t = (f: FormData, k: string) => String(f.get(k) || '').trim()
const n = (s: string) => (s ? Number(s.replace(/\./g, '').replace(',', '.')) : null)
const listo = <T extends { ok: boolean }>(r: T) => { if (r.ok) { revalidatePath('/maquinaria'); revalidatePath('/inicio') } return r }

export async function maquinaAccion(f: FormData) {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => guardarMaquina(tx, c.establecimiento.id, { nombre: t(f, 'nombre'), tipo: t(f, 'tipo') || null, marca: t(f, 'marca') || null, modelo: t(f, 'modelo') || null, anio: n(t(f, 'anio')), horas: n(t(f, 'horas')) })))
}
export async function mantenimientoAccion(maquinaId: string, f: FormData) {
  const c = await exigirContexto()
  return listo(await conUsuario(c.usuario.id, tx => guardarMantenimiento(tx, c.establecimiento.id, { maquinaId, fecha: t(f, 'fecha') || hoyAR(), tipo: t(f, 'tipo'), horas: n(t(f, 'horas')), costo: c.rol === 'admin' ? n(t(f, 'costo')) : null, proximoFecha: t(f, 'pfecha') || null, proximoHoras: n(t(f, 'phoras')), notas: t(f, 'notas') || null })))
}
export async function horasAccion(id: string, f: FormData) {
  const c = await exigirContexto()
  const h = n(t(f, 'horas')); if (h == null) return { ok: false as const, error: 'Poné las horas' }
  return listo(await conUsuario(c.usuario.id, tx => actualizarHoras(tx, c.establecimiento.id, id, h)))
}
