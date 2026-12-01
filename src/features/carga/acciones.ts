'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario, type Tx } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarAnimales } from '@/features/animales/consultas'
import type { Categoria } from '@/domain/tipos'
import * as D from './datos'
import { esquemas, seleccion, deForm, primerError } from './esquemas'

type R = D.Resultado

async function correr(fn: (tx: Tx, est: string, hoy: string) => Promise<R>): Promise<R> {
  const c = await exigirContexto()
  const r = await conUsuario(c.usuario.id, tx => fn(tx, c.establecimiento.id, hoyAR()))
  if (r.ok) { revalidatePath('/ganaderia'); revalidatePath('/animal/[id]', 'page'); revalidatePath('/finanzas') }
  return r
}

/** Busca un animal activo por caravana (o por id). */
async function porCaravana(tx: Tx, est: string, car: string, activo = true): Promise<string | null> {
  const v = car.trim()
  if (/^[0-9a-f-]{36}$/.test(v)) return v
  const [r] = await tx`select id from animales where establecimiento_id = ${est} and caravana = ${v} and borrado_en is null ${activo ? tx`and estado = 'activo'` : tx``} limit 1`
  return r?.id ?? null
}

/** Resuelve la selección del formulario (por caravanas, categoría o potrero) a ids de animales activos. */
async function resolver(tx: Tx, est: string, hoy: string, fd: FormData): Promise<{ ids: string[] } | { error: string }> {
  const s = seleccion.safeParse({ modo: fd.get('sel_modo'), valor: fd.get('sel_valor') })
  if (!s.success) return { error: 'Elegí los animales' }
  const { modo, valor } = s.data
  if (modo === 'ids') return { ids: valor.split(',').filter(Boolean) }
  if (modo === 'potrero') return { ids: (await tx`select id from animales where establecimiento_id = ${est} and potrero_id = ${valor} and estado = 'activo' and borrado_en is null`).map(r => r.id) }
  if (modo === 'categoria') return { ids: (await listarAnimales(tx, est, { categoria: valor as Categoria, estado: 'activo' }, hoy)).map(a => a.id) }
  const cars = valor.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean)
  const ids: string[] = [], faltan: string[] = []
  for (const c of cars) { const id = await porCaravana(tx, est, c); id ? ids.push(id) : faltan.push(c) }
  if (faltan.length) return { error: `No están en el rodeo: ${faltan.join(', ')}` }
  return { ids }
}

function parse<K extends keyof typeof esquemas>(k: K, fd: FormData) {
  const r = esquemas[k].safeParse(deForm(fd))
  return r.success ? { d: r.data as never } : { error: primerError(r.error) }
}

export async function accionNacimiento(fd: FormData): Promise<R> {
  const p = parse('nacimiento', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { madre: string; fecha: string; sexo: 'H' | 'M'; pesoNacer: number; caravana?: string; padreId?: string; tipoParto: 'Normal'; obs?: string }
  return correr(async (tx, est, hoy) => {
    const madreId = await porCaravana(tx, est, d.madre)
    if (!madreId) return { ok: false, error: `La madre ${d.madre} no está en el rodeo` }
    return D.cargarNacimiento(tx, est, { ...d, madreId }, hoy)
  })
}
export async function accionPesada(fd: FormData): Promise<R> {
  const p = parse('pesada', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { caravana: string; fecha: string; kg: number }
  return correr(async (tx, est, hoy) => { const id = await porCaravana(tx, est, d.caravana); return id ? D.cargarPesada(tx, est, { animalId: id, fecha: d.fecha, kg: d.kg }, hoy) : { ok: false, error: `La caravana ${d.caravana} no está en el rodeo` } })
}
export async function accionSanidad(fd: FormData): Promise<R> {
  const p = parse('sanidad', fd); if ('error' in p) return { ok: false, error: p.error! }
  return correr(async (tx, est, hoy) => { const s = await resolver(tx, est, hoy, fd); if ('error' in s) return { ok: false, error: s.error }; if (!s.ids.length) return { ok: false, error: 'No hay animales en esa selección' }; return D.cargarSanidad(tx, est, { ...(p.d as object), animalIds: s.ids } as never, hoy) })
}
export async function accionPotrero(fd: FormData): Promise<R> {
  const p = parse('potrero', fd); if ('error' in p) return { ok: false, error: p.error! }
  return correr(async (tx, est, hoy) => { const s = await resolver(tx, est, hoy, fd); if ('error' in s) return { ok: false, error: s.error }; if (!s.ids.length) return { ok: false, error: 'No hay animales en esa selección' }; return D.moverPotrero(tx, est, { ...(p.d as object), animalIds: s.ids } as never, hoy) })
}
export async function accionTacto(fd: FormData): Promise<R> {
  const p = parse('tacto', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { caravana: string; fecha: string; prenada: 'si' | 'no'; cc: number }
  return correr(async (tx, est, hoy) => { const id = await porCaravana(tx, est, d.caravana); return id ? D.cargarTacto(tx, est, { animalId: id, fecha: d.fecha, prenada: d.prenada === 'si', condicionCorporal: d.cc }, hoy) : { ok: false, error: `La caravana ${d.caravana} no está en el rodeo` } })
}
export async function accionDestete(fd: FormData): Promise<R> {
  const p = parse('destete', fd); if ('error' in p) return { ok: false, error: p.error! }
  return correr(async (tx, est, hoy) => { const s = await resolver(tx, est, hoy, fd); if ('error' in s) return { ok: false, error: s.error }; if (!s.ids.length) return { ok: false, error: 'No hay terneros en esa selección' }; return D.cargarDestete(tx, est, { ...(p.d as object), animalIds: s.ids } as never, hoy) })
}
export async function accionCompra(fd: FormData): Promise<R> {
  const p = parse('compra', fd); if ('error' in p) return { ok: false, error: p.error! }
  return correr((tx, est, hoy) => D.cargarCompra(tx, est, p.d, hoy))
}
export async function accionVenta(fd: FormData): Promise<R> {
  const p = parse('venta', fd); if ('error' in p) return { ok: false, error: p.error! }
  return correr(async (tx, est, hoy) => { const s = await resolver(tx, est, hoy, fd); if ('error' in s) return { ok: false, error: s.error }; if (!s.ids.length) return { ok: false, error: 'No hay animales en esa selección' }; return D.cargarVenta(tx, est, { ...(p.d as object), animalIds: s.ids } as never, hoy) })
}
export async function accionBaja(fd: FormData): Promise<R> {
  const p = parse('baja', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { caravana: string; fecha: string; causa: string; detalle?: string }
  return correr(async (tx, est, hoy) => { const id = await porCaravana(tx, est, d.caravana); return id ? D.cargarBaja(tx, est, { animalId: id, ...d }, hoy) : { ok: false, error: `La caravana ${d.caravana} no está en el rodeo` } })
}
export async function accionCaravana(fd: FormData): Promise<R> {
  const p = parse('caravana', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { fecha: string; caravana: string }
  return correr((tx, est, hoy) => D.asignarCaravana(tx, est, { animalId: String(fd.get('animalId')), ...d }, hoy))
}
export async function accionObservacion(fd: FormData): Promise<R> {
  const p = parse('observacion', fd); if ('error' in p) return { ok: false, error: p.error! }
  const d = p.d as { caravana: string; fecha: string; texto: string }
  return correr(async (tx, est, hoy) => { const id = await porCaravana(tx, est, d.caravana); return id ? D.cargarObservacion(tx, est, { animalId: id, ...d }, hoy) : { ok: false, error: `La caravana ${d.caravana} no está en el rodeo` } })
}

/** Datos para armar los formularios: potreros, toros y animales activos. */
export async function datosCarga(ids: string[] = []) {
  const c = await exigirContexto()
  const hoy = hoyAR()
  return conUsuario(c.usuario.id, async tx => {
    const activos = await listarAnimales(tx, c.establecimiento.id, { estado: 'activo' }, hoy)
    const potreros = await tx`select id, nombre, uso from potreros where establecimiento_id = ${c.establecimiento.id} and borrado_en is null order by orden, nombre`
    return {
      hoy, rol: c.rol,
      potreros: potreros.map(p => ({ id: p.id as string, nombre: p.nombre as string, uso: p.uso as string })),
      toros: activos.filter(a => a.esToro).map(a => ({ id: a.id, nombre: `${a.caravana ?? ''}${a.apodo ? ' ' + a.apodo : ''}`.trim() })),
      animales: activos.map(a => ({ id: a.id, caravana: a.caravana, categoria: a.categoria, apodo: a.apodo, potreroId: a.potreroId })),
      seleccion: activos.filter(a => ids.includes(a.id)).map(a => ({ id: a.id, caravana: a.caravana, categoria: a.categoria })),
    }
  })
}
