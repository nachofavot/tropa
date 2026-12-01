import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { supabaseServidor } from '@/lib/supabase/server'
import { modoPrueba } from '@/lib/modo'

const TIPOS: EmailOtpType[] = ['signup', 'invite', 'recovery', 'email', 'email_change', 'magiclink']

/** Destino de los links de los emails de Supabase (confirmar cuenta, invitación, recuperar contraseña). */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token_hash')
  const tipo = req.nextUrl.searchParams.get('type') as EmailOtpType | null
  const ir = (p: string) => NextResponse.redirect(new URL(p, req.url))
  if (!token || !tipo || !TIPOS.includes(tipo) || modoPrueba()) return ir('/ingresar?aviso=link')
  const { error } = await (await supabaseServidor()).auth.verifyOtp({ type: tipo, token_hash: token })
  if (error) return ir('/ingresar?aviso=link')
  return ir(tipo === 'invite' || tipo === 'recovery' ? '/clave' : '/bienvenida')
}
