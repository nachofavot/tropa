import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarTandas, resumenTanda } from '@/features/engorde/datos'
import { crearTandaAccion } from '@/features/engorde/acciones'
import { listarPotreros } from '@/features/potreros/datos'
import { FormAccion } from '@/components/Accion'
import { Kpi } from '@/components/Kpi'
import { Barras } from '@/components/Graficos'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

const d2 = (v: number | null) => (v == null ? '—' : formatoNumero(v, 2))

export default async function Engorde() {
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin', cfg = c.establecimiento.config.encierre
  const { r, tandas, potreros } = await conUsuario(c.usuario.id, async tx => ({ r: await cargarRodeo(tx, est, hoy), tandas: await listarTandas(tx, est), potreros: await listarPotreros(tx, est) }))
  const res = tandas.map(t => ({ t, s: resumenTanda(t, r) }))
  const abiertas = res.filter(x => !x.t.fin), cerradas = res.filter(x => x.t.fin)
  return <>
    <div className="ph"><div><h1>Engorde a corral</h1><p>Encierre de terneros con balanceado: ganancia diaria, conversión y cuándo vender</p></div></div>
    <div className="kg">
      <Kpi label="En encierre" value={formatoNumero(abiertas.reduce((s, x) => s + x.s.cabezas, 0))} sub={`${abiertas.length} ${abiertas.length === 1 ? 'tanda abierta' : 'tandas abiertas'}`} icono="box" />
      <Kpi label="Ganancia diaria" value={d2(abiertas[0]?.s.gdp ?? null)} sufijo=" kg" sub="tanda más reciente" icono="scale" />
      <Kpi label="Conversión" value={abiertas[0]?.s.conversion ? formatoNumero(abiertas[0].s.conversion, 1) : '—'} sub="kg de balanceado por kg ganado" icono="leaf" />
      <Kpi label="Listos para vender" value={formatoNumero(abiertas.reduce((s, x) => s + x.s.listos.length, 0))} sub={`con ${cfg.objetivo} kg o más`} icono="tag" tono="t2" />
    </div>
    <div className="g21">
      <section className="card"><div className="ch"><h2>Tandas</h2></div>
        {res.length ? <div className="scroll"><table className="stack"><thead><tr><th>Tanda</th><th>Entrada</th><th className="n">Cabezas</th><th className="n">Peso prom.</th><th className="n">Ganancia diaria</th><th className="n">Conversión</th>{admin && <th className="n">Costo por kg</th>}<th>Estado</th></tr></thead><tbody>
          {res.map(({ t, s }) => <tr key={t.id}><td><Link href={`/engorde/${t.id}`}>{t.nombre}</Link></td><td>{formatoFecha(t.inicio)}</td><td className="n">{t.fin ? s.filas.length : s.cabezas}</td><td className="n">{s.pesoProm ? `${Math.round(s.pesoProm)} kg` : '—'}</td><td className="n">{d2(s.gdp)}</td><td className="n">{s.conversion ? formatoNumero(s.conversion, 1) : '—'}</td>{admin && <td className="n">{s.costoKg ? formatoPlata(s.costoKg) : '—'}</td>}<td>{t.fin ? `Cerrada el ${formatoFecha(t.fin)}` : <span className="st">Abierta</span>}</td></tr>)}
        </tbody></table></div> : <p className="hint">Todavía no hay tandas. {admin ? 'Creá la primera acá al lado y después entrá los terneros.' : 'Las crea un administrador.'}</p>}
      </section>
      {admin && <section className="card"><h2>Nueva tanda</h2><FormAccion accion={crearTandaAccion}>
        <label>Nombre<input name="nombre" required defaultValue={`Encierre ${hoy.slice(0, 4)}`} /></label>
        <label>Fecha de entrada<input name="inicio" type="date" defaultValue={hoy} required /></label>
        <label>Peso objetivo (kg)<input name="objetivo" inputMode="numeric" defaultValue={cfg.objetivo} /></label>
        <label>Precio del balanceado por kg<input name="precio" inputMode="decimal" defaultValue={cfg.precioBalanceado || ''} /></label>
        <label>Corral o potrero<select name="potrero"><option value="">Sin cambiar</option>{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
        <p><button className="pri">Crear tanda</button></p></FormAccion></section>}
    </div>
    {cerradas.length > 1 && <section className="card"><div className="ch"><h2>Comparación de tandas cerradas</h2></div>
      <Barras titulo="Ganancia diaria por tanda" etiquetas={cerradas.map(x => x.t.nombre).reverse()} fmt={v => `${formatoNumero(v, 2)} kg`} series={[{ nombre: 'Ganancia diaria', valores: cerradas.map(x => x.s.gdp).reverse() }]} /></section>}
  </>
}
