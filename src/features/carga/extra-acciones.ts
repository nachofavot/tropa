'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarEntrega } from '@/features/engorde/datos'

export async function opcionesExtra() {
  const c = await exigirContexto()
  return conUsuario(c.usuario.id, async tx => ({
    potreros: (await tx`select id, nombre from potreros where establecimiento_id = ${c.establecimiento.id} and borrado_en is null order by orden, nombre`).map(p => ({ id: p.id as string, nombre: p.nombre as string })),
    tandas: (await tx`select id, nombre from tandas_encierre where establecimiento_id = ${c.establecimiento.id} and borrado_en is null and fin is null order by inicio desc`).map(t => ({ id: t.id as string, nombre: t.nombre as string })),
  }))
}
export async function entregaRapidaAccion(f: FormData) {
  const c = await exigirContexto(), n = (k: string) => Number(String(f.get(k) || '').replace(/\./g, '').replace(',', '.'))
  const r = await conUsuario(c.usuario.id, tx => cargarEntrega(tx, c.establecimiento.id, { tandaId: String(f.get('tanda')), fecha: String(f.get('fecha') || hoyAR()), kg: n('kg'), costo: c.rol === 'admin' && f.get('costo') ? n('costo') : null }))
  if (r.ok) revalidatePath('/engorde', 'layout')
  return r
}
