import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarMaquinas, estadoService } from '@/features/maquinaria/datos'
import { maquinaAccion, mantenimientoAccion, horasAccion } from '@/features/maquinaria/acciones'
import { FormAccion } from '@/components/Accion'
import { Kpi } from '@/components/Kpi'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

export default async function Maquinaria() {
  const c = await exigirContexto(), hoy = hoyAR(), admin = c.rol === 'admin'
  const ms = await conUsuario(c.usuario.id, tx => listarMaquinas(tx, c.establecimiento.id))
  const est = ms.map(m => ({ m, e: estadoService(m, hoy) }))
  const anio = hoy.slice(0, 4)
  const gasto = ms.flatMap(m => m.mantenimientos).filter(x => x.fecha.startsWith(anio)).reduce((s, x) => s + (x.costo ?? 0), 0)
  return <>
    <div className="ph"><div><h1>Maquinaria</h1><p>Equipos, mantenimientos y avisos de service</p></div></div>
    <div className="kg"><Kpi label="Equipos" value={String(ms.length)} icono="tool" /><Kpi label="Service vencido" value={String(est.filter(x => x.e.nivel === 'r').length)} icono="alert" tono={est.some(x => x.e.nivel === 'r') ? 't4' : undefined} /><Kpi label="Service pronto" value={String(est.filter(x => x.e.nivel === 'o').length)} icono="cal" />{admin && <Kpi label={`Gasto en mantenimiento ${anio}`} value={formatoPlata(gasto)} icono="dollar" />}</div>
    <div className="g21">
      <div>{ms.length ? est.map(({ m, e }) => <section key={m.id} className="card"><div className="ch"><h2>{m.nombre}</h2>{e.nivel && <span className={`st ${e.nivel === 'g' ? '' : e.nivel}`}>{e.texto}</span>}</div>
        <p className="hint">{[m.tipo, m.marca, m.modelo, m.anio].filter(Boolean).join(' · ') || 'Sin datos'}{m.horas != null ? ` · ${formatoNumero(m.horas)} horas` : ''}</p>
        {m.mantenimientos.length > 0 && <table className="stack"><thead><tr><th>Fecha</th><th>Qué se hizo</th><th className="n">Horas</th>{admin && <th className="n">Costo</th>}<th>Próximo</th></tr></thead><tbody>
          {m.mantenimientos.slice(0, 6).map(x => <tr key={x.id}><td>{formatoFecha(x.fecha)}</td><td>{x.tipo}</td><td className="n">{x.horas != null ? formatoNumero(x.horas) : '—'}</td>{admin && <td className="n">{x.costo ? formatoPlata(x.costo) : '—'}</td>}<td>{[x.proximoFecha && formatoFecha(x.proximoFecha), x.proximoHoras != null && `${formatoNumero(x.proximoHoras)} h`].filter(Boolean).join(' o ') || '—'}</td></tr>)}</tbody></table>}
        <details><summary>Cargar mantenimiento u horas</summary>
          <div className="g2" style={{ marginTop: 10 }}>
            <FormAccion accion={mantenimientoAccion.bind(null, m.id)}>
              <label>Qué se hizo<input name="tipo" required placeholder="Ej: Cambio de aceite y filtros" /></label>
              <label>Fecha<input name="fecha" type="date" defaultValue={hoy} /></label>
              <label>Horas del equipo<input name="horas" inputMode="decimal" /></label>
              {admin && <label>Costo<input name="costo" inputMode="decimal" /></label>}
              <label>Próximo service (fecha)<input name="pfecha" type="date" /></label>
              <label>Próximo service (horas)<input name="phoras" inputMode="decimal" /></label>
              <p><button className="pri">Guardar</button></p></FormAccion>
            <FormAccion accion={horasAccion.bind(null, m.id)}><label>Horas actuales<input name="horas" inputMode="decimal" defaultValue={m.horas ?? ''} /></label><p><button>Actualizar horas</button></p></FormAccion>
          </div></details>
      </section>) : <section className="card"><p className="hint">Todavía no hay equipos cargados.</p></section>}</div>
      {admin && <section className="card"><h2>Nuevo equipo</h2><FormAccion accion={maquinaAccion}>
        <label>Nombre<input name="nombre" required placeholder="Ej: Tractor John Deere" /></label>
        <label>Tipo<input name="tipo" placeholder="Tractor, mixer, camioneta…" /></label>
        <label>Marca<input name="marca" /></label><label>Modelo<input name="modelo" /></label>
        <label>Año<input name="anio" inputMode="numeric" /></label><label>Horas actuales<input name="horas" inputMode="decimal" /></label>
        <p><button className="pri">Agregar</button></p></FormAccion></section>}
    </div>
  </>
}
