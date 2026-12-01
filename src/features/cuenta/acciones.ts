'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { conUsuario, sqlCliente } from '@/lib/db'
import { modoPrueba, COOKIE_PRUEBA } from '@/lib/modo'
import { supabaseServidor } from '@/lib/supabase/server'
import { exigirContexto, usuarioActual } from '@/lib/sesion'

export type Resultado = { ok: true; mensaje?: string } | { ok: false; error: string }

const credenciales = (f: FormData) => ({ email: String(f.get('email') || '').trim().toLowerCase(), clave: String(f.get('clave') || '') })

async function sesionPrueba(email: string, crear: boolean) {
  const sql = sqlCliente()
  let [u] = await sql`select id from auth.users where email = ${email}`
  if (!u && !crear) return false
  if (!u) [u] = await sql`insert into auth.users(id, email) values (${randomUUID()}, ${email}) returning id`
  ;(await cookies()).set(COOKIE_PRUEBA, u.id, { httpOnly: true, sameSite: 'lax', path: '/' })
  return true
}

export async function ingresar(_: Resultado | null, f: FormData): Promise<Resultado> {
  const { email, clave } = credenciales(f)
  if (!email || !clave) return { ok: false, error: 'Completá email y contraseña' }
  if (modoPrueba()) { if (!(await sesionPrueba(email, false))) return { ok: false, error: 'Email o contraseña incorrectos' } }
  else {
    const { error } = await (await supabaseServidor()).auth.signInWithPassword({ email, password: clave })
    if (error) return { ok: false, error: 'Email o contraseña incorrectos' }
  }
  redirect('/ganaderia')
}

export async function registrar(_: Resultado | null, f: FormData): Promise<Resultado> {
  const { email, clave } = credenciales(f)
  if (!email || clave.length < 8) return { ok: false, error: 'La contraseña tiene que tener al menos 8 caracteres' }
  if (modoPrueba()) await sesionPrueba(email, true)
  else {
    const { data, error } = await (await supabaseServidor()).auth.signUp({ email, password: clave })
    if (error) return { ok: false, error: error.message }
    if (!data.session) return { ok: true, mensaje: 'Te mandamos un email para confirmar la cuenta. Después ingresá.' }
  }
  redirect('/bienvenida')
}

export async function salir() {
  if (modoPrueba()) (await cookies()).delete(COOKIE_PRUEBA)
  else await (await supabaseServidor()).auth.signOut()
  redirect('/ingresar')
}

export async function crearEstablecimiento(_: Resultado | null, f: FormData): Promise<Resultado> {
  const u = await usuarioActual()
  if (!u) redirect('/ingresar')
  const nombre = String(f.get('nombre') || '').trim()
  if (!nombre) return { ok: false, error: 'Poné el nombre del campo' }
  const t = (k: string) => String(f.get(k) || '').trim() || null
  await conUsuario(u.id, tx => tx`select crear_establecimiento(${nombre}, ${t('renspa')}, ${t('cuig')}, ${t('localidad')})`)
  redirect('/ganaderia')
}

/** Invita por email a un usuario nuevo con un rol. Solo admin. */
export async function invitarUsuario(email: string, rol: 'admin' | 'empleado', nombre?: string): Promise<Resultado> {
  const c = await exigirContexto(true)
  email = email.trim().toLowerCase()
  let uid: string
  if (modoPrueba()) {
    const sql = sqlCliente()
    let [u] = await sql`select id from auth.users where email = ${email}`
    if (!u) [u] = await sql`insert into auth.users(id, email) values (${randomUUID()}, ${email}) returning id`
    uid = u.id
  } else {
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email)
    if (error || !data.user) return { ok: false, error: error?.message || 'No se pudo invitar' }
    uid = data.user.id
  }
  try {
    await conUsuario(c.usuario.id, tx => tx`insert into miembros(establecimiento_id, usuario_id, rol, nombre, email) values (${c.establecimiento.id}, ${uid}, ${rol}, ${nombre || null}, ${email})`)
  } catch { return { ok: false, error: 'Ese usuario ya es parte del campo' } }
  return { ok: true, mensaje: `Invitación enviada a ${email}` }
}

/** Manda el email para elegir una contraseña nueva. No dice si el email existe. */
export async function recuperarClave(_: Resultado | null, f: FormData): Promise<Resultado> {
  const email = String(f.get('email') || '').trim().toLowerCase()
  if (!email) return { ok: false, error: 'Poné tu email' }
  if (!modoPrueba()) await (await supabaseServidor()).auth.resetPasswordForEmail(email)
  return { ok: true, mensaje: 'Si el email está registrado, te llega un link para elegir una contraseña nueva' }
}

/** Guarda la contraseña nueva (después de una invitación o de "olvidé mi contraseña"). */
export async function actualizarClave(_: Resultado | null, f: FormData): Promise<Resultado> {
  const u = await usuarioActual()
  if (!u) redirect('/ingresar')
  const clave = String(f.get('clave') || '')
  if (clave.length < 8) return { ok: false, error: 'La contraseña tiene que tener al menos 8 caracteres' }
  if (!modoPrueba()) {
    const { error } = await (await supabaseServidor()).auth.updateUser({ password: clave })
    if (error) return { ok: false, error: 'No se pudo guardar la contraseña. Probá de nuevo.' }
  }
  redirect('/ganaderia')
}
