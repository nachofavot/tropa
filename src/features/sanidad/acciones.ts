'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { guardarTrabajo, completarTrabajo, agregarPlan, crearInsumo, moverInsumo, type TipoTrabajo } from './datos'
import type { Categoria } from '@/domain/tipos'

type R = { ok: true; mensaje: string } | { ok: false; error: string }
const listo = (r: R) => { if (r.ok) { revalidatePath('/sanidad'); revalidatePath('/inicio') } return r }
const t = (f: FormData, k: string) => String(f.get(k) || '').trim()

export async function guardarTrabajoAccion(f: FormData): Promise<R> {
  const c = await exigirContexto()
  return listo(await conUsuario(c.usuario.id, tx => guardarTrabajo(tx, c.establecimiento.id, {
    fecha: t(f, 'fecha'), titulo: t(f, 'titulo'), tipo: (t(f, 'tipo') || 'otro') as TipoTrabajo, notas: t(f, 'notas') || null,
    seleccion: { categoria: t(f, 'categoria') as Categoria | '', potreroId: t(f, 'potrero') || undefined, producto: t(f, 'producto') || undefined, insumoId: t(f, 'insumo') || undefined, dosis: Number(t(f, 'dosis')) || undefined },
  })))
}
export async function completarTrabajoAccion(id: string): Promise<R> {
  const c = await exigirContexto(), hoy = hoyAR()
  return listo(await conUsuario(c.usuario.id, async tx => completarTrabajo(tx, c.establecimiento.id, await cargarRodeo(tx, c.establecimiento.id, hoy), id, hoy)))
}
export async function borrarTrabajoAccion(id: string): Promise<R> {
  const c = await exigirContexto()
  await conUsuario(c.usuario.id, tx => tx`update trabajos set borrado_en = now() where id = ${id} and establecimiento_id = ${c.establecimiento.id}`)
  return listo({ ok: true, mensaje: 'Trabajo borrado' })
}
export async function agregarPlanAccion(anio: number): Promise<R> {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => agregarPlan(tx, c.establecimiento.id, anio, hoyAR())))
}
export async function crearInsumoAccion(f: FormData): Promise<R> {
  const c = await exigirContexto(true)
  return listo(await conUsuario(c.usuario.id, tx => crearInsumo(tx, c.establecimiento.id, { nombre: t(f, 'nombre'), unidad: t(f, 'unidad'), tipo: t(f, 'tipo') || 'sanitario', stockMinimo: Number(t(f, 'minimo')) || 0 })))
}
export async function moverInsumoAccion(f: FormData): Promise<R> {
  const c = await exigirContexto(), cant = Number(t(f, 'cantidad').replace(',', '.'))
  const signo = t(f, 'sentido') === 'uso' ? -1 : 1
  const costo = c.rol === 'admin' && t(f, 'costo') ? Number(t(f, 'costo').replace(/\./g, '').replace(',', '.')) : null
  return listo(await conUsuario(c.usuario.id, tx => moverInsumo(tx, c.establecimiento.id, { insumoId: t(f, 'insumo'), fecha: t(f, 'fecha') || hoyAR(), cantidad: signo * Math.abs(cant), costo, notas: t(f, 'notas') || null })))
}
