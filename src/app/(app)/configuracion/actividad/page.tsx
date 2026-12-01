import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { listarActividad } from '@/features/config/datos'

const hora = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default async function Actividad() {
  const c = await exigirContexto(true)
  const xs = await conUsuario(c.usuario.id, tx => listarActividad(tx, c.establecimiento.id))
  return <section className="card"><h2>Actividad</h2>
    <p className="hint" style={{ margin: '-6px 0 12px' }}>Todo lo que se cargó, editó o borró, con quién y cuándo. Se muestran los últimos 200 cambios.</p>
    {xs.length === 0 ? <p className="hint">Todavía no hay actividad.</p> :
      <div className="scroll"><table className="stack"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué hizo</th></tr></thead>
        <tbody>{xs.map((x, i) => <tr key={i}><td>{hora.format(new Date(x.en))}</td><td>{x.quien}</td><td>{x.texto}</td></tr>)}</tbody></table></div>}
  </section>
}
