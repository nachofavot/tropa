'use client'
import { useTransition } from 'react'
import { guardarEstablecimientoAccion, invitarAccion, cambiarMiembroAccion } from './acciones'
import { useCarga } from '@/features/carga/CargaContext'
import type { Miembro } from './datos'

export function FormEstablecimiento({ e }: { e: { nombre: string; renspa: string | null; cuig: string | null; localidad: string | null } }) {
  const [pend, start] = useTransition(); const { avisar } = useCarga()
  return <section className="card"><h2>Establecimiento</h2>
    <form className="form" action={f => start(async () => { const r = await guardarEstablecimientoAccion(f); avisar(r.ok ? r.mensaje : r.error) })}>
      <label>Nombre del campo<input name="nombre" defaultValue={e.nombre} required /></label>
      <label>RENSPA<input name="renspa" defaultValue={e.renspa ?? ''} /></label>
      <label>CUIG<input name="cuig" defaultValue={e.cuig ?? ''} /></label>
      <label>Localidad<input name="localidad" defaultValue={e.localidad ?? ''} /></label>
      <p><button className="pri" disabled={pend}>Guardar</button></p>
    </form>
  </section>
}

export function Usuarios({ miembros, yo }: { miembros: Miembro[]; yo: string }) {
  const [pend, start] = useTransition(); const { avisar } = useCarga()
  const hacer = (p: Promise<{ ok: boolean; mensaje?: string; error?: string }>) => start(async () => { const r = await p; avisar(r.ok ? r.mensaje! : r.error!) })
  return <div className="g2">
    <section className="card" aria-busy={pend}><h2>Usuarios del campo</h2>
      <div className="scroll"><table className="stack"><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th></th></tr></thead>
        <tbody>{miembros.map(m => <tr key={m.id}>
          <td>{m.nombre || '—'}{m.usuarioId === yo && <span className="note"> (vos)</span>}</td><td>{m.email}</td>
          <td><select aria-label={`Rol de ${m.email}`} value={m.rol} disabled={pend} onChange={e => hacer(cambiarMiembroAccion(m.id, { rol: e.target.value as 'admin' | 'empleado' }))}><option value="admin">Administrador</option><option value="empleado">Empleado</option></select></td>
          <td>{m.usuarioId !== yo && <button disabled={pend} onClick={() => { if (confirm(`¿Quitar a ${m.email} del campo?`)) hacer(cambiarMiembroAccion(m.id, { quitar: true })) }}>Quitar</button>}</td>
        </tr>)}</tbody></table></div>
      <p className="hint">El administrador ve y edita todo. El empleado carga animales y eventos, pero no ve la plata, ni compras, ventas o configuración.</p>
    </section>
    <section className="card"><h2>Invitar a alguien</h2>
      <form className="form" action={f => hacer(invitarAccion(f))}>
        <label>Nombre<input name="nombre" placeholder="Ej: Ramón" /></label>
        <label>Email<input name="email" type="email" required /></label>
        <label>Rol<select name="rol" defaultValue="empleado"><option value="empleado">Empleado</option><option value="admin">Administrador</option></select></label>
        <p><button className="pri" disabled={pend}>Invitar</button></p>
      </form>
      <p className="hint">Le llega un email para crear su contraseña y entra directo a este campo.</p>
    </section>
  </div>
}
