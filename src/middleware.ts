import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

const PUBLICAS = ['/ingresar', '/auth/', '/catalogo/']

export async function middleware(req: NextRequest) {
  const publica = PUBLICAS.some(p => req.nextUrl.pathname.startsWith(p))
  if (process.env.AUTH_MODO === 'prueba' && process.env.VERCEL !== '1') {
    if (!publica && !req.cookies.get('tropa_uid')) return NextResponse.redirect(new URL('/ingresar', req.url))
    return NextResponse.next()
  }
  let res = NextResponse.next({ request: req })
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: lista => { lista.forEach(({ name, value }) => req.cookies.set(name, value)); res = NextResponse.next({ request: req }); lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options)) },
    },
  })
  // getClaims verifica el token localmente (claves asimétricas) sin ir al servidor de Supabase en cada clic
  const { data } = await sb.auth.getClaims()
  if (!data?.claims && !publica) return NextResponse.redirect(new URL('/ingresar', req.url))
  return res
}

export const config = { matcher: ['/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2?)$).*)'] }
