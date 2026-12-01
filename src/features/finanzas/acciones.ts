'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { guardarMovimiento, borrarMovimiento, importarMovimientos, categorias } from './datos'
import { parseGastosBot } from '@/features/importar/gastosbot'

type R = { ok: true; mensaje: string } | { ok: false; error: string }

export async function guardarMovimientoAccion(fd: FormData): Promise<R> {
  const c = await exigirContexto(true)
  const m = { id: String(fd.get('id') || '') || undefined, fecha: String(fd.get('fecha')), tipo: (fd.get('tipo') === 'in' ? 'in' : 'out') as 'in' | 'out', categoria: String(fd.get('categoria') || 'Otros'), concepto: String(fd.get('concepto') || ''), monto: Number(fd.get('monto')) }
  try { await conUsuario(c.usuario.id, tx => guardarMovimiento(tx, c.establecimiento.id, m)) } catch (e) { return { ok: false, error: (e as Error).message } }
  revalidatePath('/finanzas')
  return { ok: true, mensaje: m.id ? 'Movimiento actualizado' : 'Movimiento guardado' }
}

export async function borrarMovimientoAccion(id: string): Promise<R> {
  const c = await exigirContexto(true)
  await conUsuario(c.usuario.id, tx => borrarMovimiento(tx, c.establecimiento.id, id))
  revalidatePath('/finanzas')
  return { ok: true, mensaje: 'Movimiento eliminado' }
}

export async function categoriasAccion() {
  const c = await exigirContexto(true)
  return conUsuario(c.usuario.id, tx => categorias(tx, c.establecimiento.id))
}

export async function previsualizarGastosBot(texto: string) {
  const c = await exigirContexto(true)
  const cats = (await conUsuario(c.usuario.id, tx => categorias(tx, c.establecimiento.id))).map(x => x.nombre)
  return parseGastosBot(texto, cats)
}

export async function importarGastosBot(texto: string): Promise<R> {
  const c = await exigirContexto(true)
  return conUsuario(c.usuario.id, async tx => {
    const r = parseGastosBot(texto, (await categorias(tx, c.establecimiento.id)).map(x => x.nombre))
    if ('error' in r) return { ok: false as const, error: r.error }
    const n = await importarMovimientos(tx, c.establecimiento.id, r.items, 'gastosbot')
    revalidatePath('/finanzas')
    return { ok: true as const, mensaje: `Se importaron ${n.nuevos} movimientos${n.repetidos ? ` (${n.repetidos} ya estaban cargados)` : ''}` }
  })
}
