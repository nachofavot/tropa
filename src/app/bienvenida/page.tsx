'use client'
import { useActionState } from 'react'
import { crearEstablecimiento } from '@/features/cuenta/acciones'
import { Logo } from '@/components/Logo'

export default function Bienvenida() {
  const [est, accion, pend] = useActionState(crearEstablecimiento, null)
  return (
    <main className="auth">
      <section className="card auth-card">
        <Logo />
        <h1>Bienvenido a Tropa</h1>
        <p className="hint">Empecemos por tu campo. Todo esto se puede cambiar después en Configuración.</p>
        <form action={accion} className="stack16">
          <label>Nombre del campo<input name="nombre" required placeholder="Ej.: La Esperanza" /></label>
          <div className="two">
            <label>RENSPA<input name="renspa" placeholder="Opcional" /></label>
            <label>CUIG (caravanas)<input name="cuig" placeholder="Opcional" /></label>
          </div>
          <label>Localidad<input name="localidad" placeholder="Opcional" /></label>
          {est && !est.ok && <p className="warn" role="alert">{est.error}</p>}
          <button className="pri" disabled={pend}>Crear el campo</button>
        </form>
      </section>
    </main>
  )
}
