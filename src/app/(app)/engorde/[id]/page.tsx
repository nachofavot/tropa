import Link from 'next/link'
import { notFound } from 'next/navigation'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarTandas, resumenTanda } from '@/features/engorde/datos'
import { entrarAccion, entregaAccion, cerrarAccion } from '@/features/engorde/acciones'
import { coordenadas, pronostico } from '@/features/externos/datos'
import { proyeccionEncierre, categoria } from '@/domain/rodeo'
import { BotonAccion, FormAccion } from '@/components/Accion'
import { ElegirAnimales } from '@/features/engorde/ElegirAnimales'
import { listarPotreros } from '@/features/potreros/datos'
import { pesoA } from '@/domain/rodeo'
import { Kpi } from '@/components/Kpi'
import { Lineas } from '@/components/Graficos'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

const d2 = (v: number | null) => (v == null ? '—' : formatoNumero(v, 2))

export default async function TandaPagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin', cfg = c.establecimiento.config
  const { r, tandas, potreros } = await conUsuario(c.usuario.id, async tx => ({ r: await cargarRodeo(tx, est, hoy), tandas: await listarTandas(tx, est), potreros: await listarPotreros(tx, est) }))
  const nomPot = new Map(potreros.map(p => [p.id as string, p.nombre as string]))
  const t = tandas.find(x => x.id === id); if (!t) notFound()
  const s = resumenTanda(t, r)
  const enOtra = new Set(tandas.filter(x => !x.fin).flatMap(x => x.animales.filter(a => !a.salida).map(a => a.animalId)))
  const candidatos = r.animales.filter(a => a.estado === 'activo' && !enOtra.has(a.id) && ['Ternero', 'Ternera', 'Vaquillona'].includes(categoria(a, hoy))).sort((a, b) => (a.caravana || '').localeCompare(b.caravana || ''))
  const proy = s.pesoProm ? proyeccionEncierre(s.cabezas, s.pesoProm, { gdp: s.gdp ?? cfg.encierre.gdp, objetivo: t.objetivo, precioBalanceado: t.precioBalanceado, precioKg: 0 }) : null
  const ubic = cfg.ubicacion ?? (await coordenadas(c.establecimiento.localidad))
  const clima = !t.fin && ubic ? await pronostico(ubic.lat, ubic.lon) : null
  const calor = clima?.filter(d => d.ith >= 72) ?? []
  // curva: peso promedio de la tanda en cada fecha de pesada
  const fechas = [...new Set(s.filas.flatMap(f => f.a.pesadas.filter(p => p.fecha >= f.entrada && (!f.salida || p.fecha <= f.salida)).map(p => p.fecha)))].sort()
  const curva = fechas.map(fe => { const ws = s.filas.map(f => f.a.pesadas.filter(p => p.fecha <= fe && p.fecha >= f.entrada).pop()?.kg).filter((x): x is number => x != null); return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : null })
  const orden = [...s.filas].filter(f => f.gdp != null).sort((a, b) => b.gdp! - a.gdp!)
  return <>
    <div className="ph"><div><p><Link href="/engorde">‹ Engorde</Link></p><h1>{t.nombre}</h1><p>Entrada {formatoFecha(t.inicio)} · objetivo {t.objetivo} kg{t.fin ? ` · cerrada el ${formatoFecha(t.fin)}` : ''}</p></div>
      {admin && !t.fin && <BotonAccion accion={cerrarAccion.bind(null, t.id)} confirmar="Se cierra la tanda y salen todos los animales del encierre. ¿Seguimos?">Cerrar tanda</BotonAccion>}</div>
    <div className="kg">
      <Kpi label="Cabezas" value={String(t.fin ? s.filas.length : s.cabezas)} icono="box" />
      <Kpi label="Peso promedio" value={s.pesoProm ? `${Math.round(s.pesoProm)}` : '—'} sufijo=" kg" icono="scale" />
      <Kpi label="Ganancia diaria" value={d2(s.gdp)} sufijo=" kg" icono="leaf" />
      <Kpi label="Conversión" value={s.conversion ? formatoNumero(s.conversion, 1) : '—'} sub={`${formatoNumero(s.kgBal)} kg de balanceado`} icono="box" />
      {admin && <Kpi label="Costo por kg ganado" value={s.costoKg ? formatoPlata(s.costoKg) : '—'} sub={s.costoBal ? `${formatoPlata(s.costoBal)} en balanceado` : undefined} icono="dollar" tono="t1" />}
    </div>
    {calor.length > 0 && <div className="banner r"><span><b>Estrés por calor:</b> {calor.length} {calor.length === 1 ? 'día' : 'días'} con índice de {Math.max(...calor.map(d => d.ith))} ({calor.map(d => formatoFecha(d.fecha)).join(', ')}). Agua fresca de sobra, sombra, balanceado temprano y a la tardecita, y no mover ni pesar con calor.</span></div>}
    <div className="g21">
      <section className="card"><div className="ch"><h2>Curva de peso</h2><span>promedio de la tanda</span></div>
        {curva.length > 1 ? <Lineas titulo="Peso promedio de la tanda" cero={false} etiquetas={fechas.map(f => formatoFecha(f).slice(0, 5))} fmt={v => `${Math.round(v)} kg`} series={[{ nombre: 'Peso promedio', valores: curva }]} /> : <p className="hint">Con dos pesadas o más aparece la curva. Pesalos en la Manga.</p>}
      </section>
      <section className="card"><div className="ch"><h2>Proyección</h2><span>al peso objetivo</span></div>
        {proy && !t.fin ? <table className="stack"><tbody>
          <tr><td>Días que faltan</td><td className="n"><b>{proy.dias}</b></td></tr>
          <tr><td>Llegan alrededor del</td><td className="n">{formatoFecha(new Date(Date.parse(hoy) + proy.dias * 864e5).toISOString().slice(0, 10))}</td></tr>
          <tr><td>Balanceado que falta</td><td className="n">{formatoNumero(proy.balanceado / 1000, 1)} t</td></tr>
          {admin && t.precioBalanceado > 0 && <tr><td>Costo del balanceado que falta</td><td className="n">{formatoPlata(proy.costo)}</td></tr>}
          <tr><td>Ganancia diaria usada</td><td className="n">{d2(s.gdp ?? cfg.encierre.gdp)} kg</td></tr>
        </tbody></table> : <p className="hint">{t.fin ? 'La tanda está cerrada.' : 'Cargá una pesada para proyectar.'}</p>}
      </section>
    </div>
    <div className="g2">
      <section className="card"><div className="ch"><h2>Animales</h2><span>de mejor a peor ganancia</span></div>
        {s.filas.length ? <div className="scroll"><table className="stack"><thead><tr><th>Caravana</th><th className="n">Entró con</th><th className="n">Pesa</th><th className="n">Días</th><th className="n">Ganancia diaria</th></tr></thead><tbody>
          {[...orden, ...s.filas.filter(f => f.gdp == null)].map((f, i) => <tr key={f.a.id}><td><Link className="tag" href={`/animal/${f.a.id}`}>{f.a.caravana}</Link>{f.salida ? ' (salió)' : ''}</td><td className="n">{f.pin ? `${Math.round(f.pin)} kg` : '—'}</td><td className="n">{f.pout ? `${Math.round(f.pout)} kg` : '—'}{f.pout && f.pout >= t.objetivo ? ' ✓' : ''}</td><td className="n">{f.dias}</td>
            <td className="n" style={{ color: i < 3 && f.gdp != null ? 'var(--in)' : i >= orden.length - 3 && f.gdp != null && orden.length > 6 ? 'var(--red)' : undefined }}>{d2(f.gdp)}</td></tr>)}
        </tbody></table></div> : <p className="hint">Todavía no entró ningún animal.</p>}
      </section>
      <div>
        {!t.fin && <section className="card"><h2>Entrega de balanceado</h2><FormAccion accion={entregaAccion.bind(null, t.id)}>
          <label>Fecha<input name="fecha" type="date" defaultValue={hoy} /></label>
          <label>Kilos<input name="kg" inputMode="decimal" required /></label>
          {admin && <label>Costo total<input name="costo" inputMode="decimal" placeholder={t.precioBalanceado ? `Si lo dejás vacío: ${formatoPlata(t.precioBalanceado)} por kg` : 'Opcional'} /></label>}
          <p><button className="pri">Cargar entrega</button></p></FormAccion>
          {t.entregas.length > 0 && <p className="note">{t.entregas.length} entregas · última el {formatoFecha(t.entregas[t.entregas.length - 1].fecha)}</p>}</section>}
        {!t.fin && <section className="card"><h2>Entrar animales</h2>{candidatos.length ? <FormAccion accion={entrarAccion.bind(null, t.id)} className="form-col">
          <label>Fecha de entrada<input name="fecha" type="date" defaultValue={hoy} /></label>
          <ElegirAnimales key={candidatos.map(a => a.id).join()} candidatos={candidatos.map(a => ({ id: a.id, caravana: a.caravana || 's/c', categoria: categoria(a, hoy), peso: pesoA(a, hoy) ? Math.round(pesoA(a, hoy)!.kg) : null, potrero: a.potreroId ? nomPot.get(a.potreroId) ?? null : null }))} />
          <p><button className="pri">Entrar los elegidos</button></p></FormAccion> : <p className="hint">No hay terneros ni vaquillonas libres para entrar.</p>}</section>}
      </div>
    </div>
  </>
}
