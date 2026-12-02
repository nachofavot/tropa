import 'server-only'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { conUsuario, sqlCliente } from './db'
import { modoPrueba, COOKIE_PRUEBA } from './modo'
import { supabaseServidor } from './supabase/server'
import { leerConfig, type ConfigCampo } from '@/domain/config'

export type Rol = 'admin' | 'empleado'
export interface Contexto {
  usuario: { id: string; email: string } | null
  establecimiento: { id: string; nombre: string; renspa: string | null; cuig: string | null; localidad: string | null; config: ConfigCampo } | null
  rol: Rol | null
}

export const usuarioActual = cache(async (): Promise<{ id: string; email: string } | null> => {
  if (modoPrueba()) {
    const uid = (await cookies()).get(COOKIE_PRUEBA)?.value
    if (!uid) return null
    const [u] = await sqlCliente()`select id, email from auth.users where id = ${uid}`
    return u ? { id: u.id, email: u.email } : null
  }
  const sb = await supabaseServidor()
  const { data } = await sb.auth.getClaims()
  const cl = data?.claims
  return cl?.sub ? { id: cl.sub, email: String(cl.email ?? '') } : null
})

export const getContexto = cache(async (): Promise<Contexto> => {
  const usuario = await usuarioActual()
  if (!usuario) return { usuario: null, establecimiento: null, rol: null }
  const filas = await conUsuario(usuario.id, tx => tx`
    select e.id, e.nombre, e.renspa, e.cuig, e.localidad, e.config, m.rol
    from miembros m join establecimientos e on e.id = m.establecimiento_id
    where m.usuario_id = ${usuario.id} and m.borrado_en is null and e.borrado_en is null
    order by m.creado_en limit 1`)
  const f = filas[0]
  return f
    ? { usuario, establecimiento: { id: f.id, nombre: f.nombre, renspa: f.renspa, cuig: f.cuig, localidad: f.localidad, config: leerConfig(f.config) }, rol: f.rol }
    : { usuario, establecimiento: null, rol: null }
})

/** Para server actions y consultas: exige sesión y campo, y opcionalmente rol admin. */
export async function exigirContexto(soloAdmin = false) {
  const c = await getContexto()
  if (!c.usuario || !c.establecimiento || !c.rol) throw new Error('Hay que iniciar sesión')
  if (soloAdmin && c.rol !== 'admin') throw new Error('Solo un administrador puede hacer esto')
  return c as { usuario: { id: string; email: string }; establecimiento: NonNullable<Contexto['establecimiento']>; rol: Rol }
}
