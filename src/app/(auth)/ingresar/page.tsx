'use client'
import { useActionState, useState } from 'react'
import { ingresar, registrar } from '@/features/cuenta/acciones'
import { Logo } from '@/components/Logo'

export default function Ingresar() {
  const [modo, setModo] = useState<'ingresar' | 'registrar'>('ingresar')
  const [estI, accI, pendI] = useActionState(ingresar, null)
  const [estR, accR, pendR] = useActionState(registrar, null)
  const est = modo === 'ingresar' ? estI : estR
  return (
    <main className="auth">
      <section className="card auth-card">
        <Logo />
        <h1>{modo === 'ingresar' ? 'Ingresá a tu campo' : 'Creá tu cuenta'}</h1>
        <div className="seg">
          <button type="button" className={modo === 'ingresar' ? 'on' : ''} onClick={() => setModo('ingresar')}>Ingresar</button>
          <button type="button" className={modo === 'registrar' ? 'on' : ''} onClick={() => setModo('registrar')}>Crear cuenta</button>
        </div>
        <form action={modo === 'ingresar' ? accI : accR} className="stack16">
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Contraseña<input name="clave" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} minLength={modo === 'registrar' ? 8 : undefined} required /></label>
          {est && !est.ok && <p className="warn" role="alert">{est.error}</p>}
          {est && est.ok && est.mensaje && <p className="banner g">{est.mensaje}</p>}
          <button className="pri" disabled={pendI || pendR}>{modo === 'ingresar' ? 'Entrar' : 'Crear mi cuenta'}</button>
        </form>
      </section>
    </main>
  )
}
