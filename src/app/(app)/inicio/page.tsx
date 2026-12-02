import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { calcularAvisos } from '@/features/avisos/calcular'
import { ListaAvisos } from '@/features/avisos/ListaAvisos'
import { dolar, coordenadas, pronostico } from '@/features/externos/datos'
import { stockEn, evolucionStock, indicadores, campaniaDe, activos, pesoEstimado, categoria } from '@/domain/rodeo'
import { Kpi } from '@/components/Kpi'
import { Barras, Lineas } from '@/components/Graficos'
import { formatoPlata, formatoFecha, formatoNumero } from '@/lib/formato'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const mesCorto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`
const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v)} %`)

export default async function Inicio() {
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin', cfg = c.establecimiento.config
  const { r, avisos, trabajos, plata, precio } = await conUsuario(c.usuario.id, async tx => {
    const r = await cargarRodeo(tx, est, hoy)
    const avisos = await calcularAvisos(tx, est, r, cfg, admin)
    const trabajos = await tx`select id, fecha, titulo, tipo from trabajos where establecimiento_id = ${est} and borrado_en is null and not hecho and fecha >= ${hoy} order by fecha limit 6`
    const plata = admin ? await tx`select to_char(fecha, 'YYYY-MM') mes, tipo, sum(monto)::float total from movimientos_financieros
        where establecimiento_id = ${est} and borrado_en is null and fecha > (${hoy}::date - interval '12 months') group by 1, 2` : []
    const [precio] = admin ? await tx`select * from precios_referencia where establecimiento_id = ${est} and borrado_en is null order by fecha desc limit 1` : []
    return { r, avisos, trabajos, plata, precio }
  })
  const ubic = cfg.ubicacion ?? (await coordenadas(c.establecimiento.localidad))
  const [usd, clima] = await Promise.all([admin ? dolar() : null, ubic ? pronostico(ubic.lat, ubic.lon) : null])

  const s = stockEn(r, hoy), ind = indicadores(r, campaniaDe(hoy)), indAnt = indicadores(r, campaniaDe(hoy) - 1)
  const evo = evolucionStock(r, 24)
  const meses = Array.from({ length: 12 }, (_, i) => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); return d.toISOString().slice(0, 7) })
  const porMes = (t: string) => meses.map(m => plata.find(p => p.mes === m && p.tipo === t)?.total ?? 0)
  const valor = precio && (precio.ternero_kg || precio.vaca_kg)
    ? activos(r).reduce((sum, a) => { const cat = categoria(a, hoy), kg = pesoEstimado(a, hoy); const p = cat === 'Vaca' || cat === 'Toro' ? Number(precio.vaca_kg || precio.ternero_kg) : Number(precio.ternero_kg || precio.vaca_kg); return sum + kg * p }, 0) : null
  const prenez = ind.prenez ?? indAnt.prenez

  return <>
    <div className="ph"><div><h1>Inicio</h1><p>{c.establecimiento.nombre} · {formatoFecha(hoy)}</p></div></div>
    <div className="kg">
      <Kpi label="Cabezas" value={formatoNumero(s.total)} sub={`${s.Vaca} ${s.Vaca === 1 ? 'vaca' : 'vacas'} · ${s.Vaquillona} ${s.Vaquillona === 1 ? 'vaquillona' : 'vaquillonas'} · ${s.Toro} ${s.Toro === 1 ? 'toro' : 'toros'}`} icono="tag" />
      <Kpi label="Terneros al pie" value={formatoNumero(s.Ternero + s.Ternera)} sub={`${s.Ternero} machos · ${s.Ternera} hembras`} icono="scale" />
      <Kpi label="Preñez" value={pct(prenez)} sub={ind.prenez != null ? `tacto de la campaña ${ind.nombre}` : indAnt.prenez != null ? `campaña ${indAnt.nombre}` : 'sin tactos cargados'} icono="heart" tono="t2" />
      <Kpi label="Destete" value={pct(indAnt.destete)} sub={indAnt.pesoDestete ? `${Math.round(indAnt.pesoDestete)} kg promedio · ${indAnt.nombre}` : `campaña ${indAnt.nombre}`} icono="leaf" />
      {admin && valor != null && <Kpi label="Valor estimado del rodeo" value={formatoPlata(valor)} sub={`con precios del ${formatoFecha(iso(precio.fecha))}`} icono="dollar" tono="t1" />}
    </div>
    <div className="g21">
      <section className="card"><div className="ch"><h2>Para mirar hoy</h2><span>{avisos.length ? `${avisos.length} ${avisos.length === 1 ? 'tema' : 'temas'}` : ''}</span></div><ListaAvisos avisos={avisos.slice(0, 6)} />{avisos.length > 6 && <p><Link href="/avisos">Ver los {avisos.length} avisos</Link></p>}</section>
      <section className="card"><div className="ch"><h2>Próximos trabajos</h2><Link href="/sanidad">Calendario</Link></div>
        {trabajos.length ? <ul className="trab">{trabajos.map(t => <li key={t.id}><span>{t.titulo}</span><span className="note">{formatoFecha(iso(t.fecha))}</span></li>)}</ul> : <p className="hint">No hay trabajos planificados. Sumalos en Sanidad → Calendario.</p>}
      </section>
    </div>
    <div className="g2">
      <section className="card"><div className="ch"><h2>Evolución del stock</h2><span>últimos 24 meses</span></div>
        <Lineas titulo="Cabezas y vacas por mes" etiquetas={evo.map(e => mesCorto(e.mes))} series={[{ nombre: 'Cabezas', valores: evo.map(e => e.total), color: 1 }, { nombre: 'Vacas', valores: evo.map(e => e.vacas), color: 2 }]} />
      </section>
      {admin ? <section className="card"><div className="ch"><h2>Ingresos y egresos</h2><span>últimos 12 meses</span></div>
        {plata.length ? <Barras titulo="Ingresos y egresos por mes" etiquetas={meses.map(mesCorto)} fmt={formatoPlata} series={[{ nombre: 'Ingresos', valores: porMes('in'), color: 1 }, { nombre: 'Egresos', valores: porMes('out'), color: 3 }]} /> : <p className="hint">Todavía no hay movimientos de plata. Cargalos con el botón Cargar o importá el CSV de GastosBot en Configuración.</p>}
      </section> : <section className="card"><div className="ch"><h2>Rodeo por categoría</h2></div>
        <Barras titulo="Cabezas por categoría" etiquetas={['Vacas', 'Vaquillonas', 'Terneras', 'Terneros', 'Toros']} series={[{ nombre: 'Cabezas', valores: [s.Vaca, s.Vaquillona, s.Ternera, s.Ternero, s.Toro] }]} />
      </section>}
    </div>
    <div className="g2">
      {clima && <section className="card"><div className="ch"><h2>Pronóstico</h2><span>{ubic?.nombre} · índice de calor (ITH)</span></div>
        <div className="wx">{clima.map(d => <div key={d.fecha} className={d.ith >= 79 ? 'r' : d.ith >= 72 ? 'o' : ''}><span>{['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(d.fecha + 'T12:00').getDay()]} {Number(d.fecha.slice(8))}</span><b>{d.max}°</b><small>{d.min}° · {d.lluvia ? `${formatoNumero(d.lluvia)} mm` : 'sin lluvia'}</small><em>ITH {d.ith}</em></div>)}</div>
        {clima.some(d => d.ith >= 72) && <p style={{ margin: '12px 0 0' }}><b>Hay días con estrés por calor.</b> Agua fresca de sobra, sombra, y no mover ni pesar en las horas de más calor.</p>}
      </section>}
      {admin && <section className="card"><div className="ch"><h2>Precios de referencia</h2><Link href="/configuracion/precios">Cargar precios</Link></div>
        <table className="stack"><tbody>
          {usd?.oficial != null && <tr><td>Dólar oficial</td><td className="n">{formatoPlata(usd.oficial)}</td></tr>}
          {usd?.blue != null && <tr><td>Dólar blue</td><td className="n">{formatoPlata(usd.blue)}</td></tr>}
          {usd?.mep != null && <tr><td>Dólar MEP</td><td className="n">{formatoPlata(usd.mep)}</td></tr>}
          {precio?.ternero_kg && <tr><td>Ternero (por kg)</td><td className="n">{formatoPlata(Number(precio.ternero_kg))}</td></tr>}
          {precio?.novillo_kg && <tr><td>Novillo (por kg)</td><td className="n">{formatoPlata(Number(precio.novillo_kg))}</td></tr>}
          {precio?.vaca_kg && <tr><td>Vaca (por kg)</td><td className="n">{formatoPlata(Number(precio.vaca_kg))}</td></tr>}
        </tbody></table>
        <p className="note">{usd ? 'Dólar de dolarapi.com. ' : 'No se pudo traer el dólar ahora. '}{precio ? `Hacienda cargada el ${formatoFecha(iso(precio.fecha))}.` : 'Cargá el precio de la hacienda para ver el valor del rodeo.'}</p>
      </section>}
    </div>
  </>
}
