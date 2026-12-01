'use client'
import { useActionState } from 'react'
import { actualizarClave } from '@/features/cuenta/acciones'
import { Logo } from '@/components/Logo'

export default function Clave() {
  const [est, acc, pend] = useActionState(actualizarClave, null)
  return (
    <main className="auth">
      <section className="card auth-card">
        <Logo />
        <h1>Elegí tu contraseña</h1>
        <form action={acc} className="stack16">
          <label>Contraseña nueva<input name="clave" type="password" autoComplete="new-password" minLength={8} required /></label>
          {est && !est.ok && <p className="warn" role="alert">{est.error}</p>}
          <button className="pri" disabled={pend}>Guardar contraseña</button>
        </form>
      </section>
    </main>
  )
}
