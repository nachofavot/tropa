'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario, type Tx } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { leerPlanilla, previsualizar, type Previa, type Sistema } from './planilla'
import { importarPlanilla } from './importador'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))

async function sistema(tx: Tx, est: string): Promise<Sistema> {
  const filas = await tx`select id, caravana, estado, clave_externa, nacimiento from animales where establecimiento_id = ${est} and borrado_en is null and caravana is not null order by (estado = 'activo') desc`
  const m: Sistema['animales'] = new Map()
  for (const r of filas) if (!m.has(r.caravana)) m.set(r.caravana, { id: r.id, estado: r.estado, clave: r.clave_externa, nacimiento: iso(r.nacimiento) })
  return { animales: m }
}

async function archivo(fd: FormData) {
  const f = fd.get('archivo')
  if (!(f instanceof File) || !f.size) return null
  return Buffer.from(await f.arrayBuffer())
}

export async function previsualizarPlanilla(fd: FormData): Promise<Previa | { error: string }> {
  const c = await exigirContexto(true)
  const buf = await archivo(fd); if (!buf) return { error: 'Elegí un archivo' }
  const l = await leerPlanilla(buf)
  const p = await conUsuario(c.usuario.id, async tx => previsualizar(l.filas, await sistema(tx, c.establecimiento.id), hoyAR()))
  return { ...p, errores: [...l.errores, ...p.errores] }
}

export async function importarPlanillaAccion(fd: FormData): Promise<{ ok: true; mensaje: string } | { ok: false; error: string }> {
  const c = await exigirContexto(true)
  const buf = await archivo(fd); if (!buf) return { ok: false, error: 'Elegí un archivo' }
  const l = await leerPlanilla(buf)
  if (l.errores.length) return { ok: false, error: 'La planilla tiene errores: corregilos y volvé a subirla' }
  try {
    const r = await conUsuario(c.usuario.id, async tx => {
      const p = previsualizar(l.filas, await sistema(tx, c.establecimiento.id), hoyAR())
      if (p.errores.length) throw new Error('La planilla tiene errores: corregilos y volvé a subirla')
      return importarPlanilla(tx, c.establecimiento.id, l.filas, hoyAR())
    })
    revalidatePath('/ganaderia')
    return { ok: true, mensaje: `Importados ${r.animales} animales y ${r.eventos} eventos` }
  } catch (e) { return { ok: false, error: (e as Error).message } }
}
