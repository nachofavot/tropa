'use client'
import { Suspense, useActionState, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ingresar, registrar, recuperarClave } from '@/features/cuenta/acciones'
import { Logo } from '@/components/Logo'

export default function Ingresar() {
  return <Suspense><Formulario /></Suspense>
}

function Formulario() {
  const [modo, setModo] = useState<'ingresar' | 'registrar' | 'recuperar'>('ingresar')
  const [estI, accI, pendI] = useActionState(ingresar, null)
  const [estR, accR, pendR] = useActionState(registrar, null)
  const [estC, accC, pendC] = useActionState(recuperarClave, null)
  const aviso = useSearchParams().get('aviso')
  const est = { ingresar: estI, registrar: estR, recuperar: estC }[modo]
  const accion = { ingresar: accI, registrar: accR, recuperar: accC }[modo]
  return (
    <main className="auth">
      <section className="card auth-card">
        <Logo />
        <h1>{{ ingresar: 'Ingresá a tu campo', registrar: 'Creá tu cuenta', recuperar: 'Recuperá tu contraseña' }[modo]}</h1>
        {aviso === 'link' && <p className="warn" role="alert">El link venció o ya se usó. Ingresá, o pedí uno nuevo con “Olvidé mi contraseña”.</p>}
        <div className="seg">
          <button type="button" className={modo === 'ingresar' ? 'on' : ''} onClick={() => setModo('ingresar')}>Ingresar</button>
          <button type="button" className={modo === 'registrar' ? 'on' : ''} onClick={() => setModo('registrar')}>Crear cuenta</button>
        </div>
        <form action={accion} className="stack16">
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          {modo !== 'recuperar' && <label>Contraseña<input name="clave" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} minLength={modo === 'registrar' ? 8 : undefined} required /></label>}
          {est && !est.ok && <p className="warn" role="alert">{est.error}</p>}
          {est && est.ok && est.mensaje && <p className="banner g">{est.mensaje}</p>}
          <button className="pri" disabled={pendI || pendR || pendC}>{{ ingresar: 'Entrar', registrar: 'Crear mi cuenta', recuperar: 'Mandarme el email' }[modo]}</button>
        </form>
        {modo === 'ingresar' && <button type="button" className="link" onClick={() => setModo('recuperar')}>Olvidé mi contraseña</button>}
      </section>
    </main>
  )
}
