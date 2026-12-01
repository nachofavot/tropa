import 'server-only'
import { getContexto, type Contexto } from './sesion'

type Admin = Contexto & { usuario: NonNullable<Contexto['usuario']>; establecimiento: NonNullable<Contexto['establecimiento']> }

/** Para rutas /api que bajan archivos: 401 sin sesión, 403 si no es administrador. */
export async function adminParaRuta(): Promise<Admin | Response> {
  const c = await getContexto()
  if (!c.usuario || !c.establecimiento) return new Response('Ingresá para continuar', { status: 401 })
  if (c.rol !== 'admin') return new Response('Solo un administrador puede bajar este archivo', { status: 403 })
  return c as Admin
}
