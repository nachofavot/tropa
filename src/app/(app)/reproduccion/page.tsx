import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { temporadas, asignaciones, hembrasServicio, torosActivos } from '@/features/reproduccion/datos'
import { crearTemporadaAccion, asignarToroAccion, armarServicioAccion, marcarReposicionAccion } from '@/features/reproduccion/acciones'
import { paricion, descarte, reposicion, indiceDestete, statsVaca, madres, parientes, indicadores, campaniaDe, TRAMOS, type AnimalR } from '@/domain/rodeo'
import { TabsUrl } from '@/components/TabsUrl'
import { Kpi } from '@/components/Kpi'
import { Barras } from '@/components/Graficos'
import { BotonAccion, FormAccion, SelectAccion } from '@/components/Accion'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

const TABS: [string, string][] = [['servicio', 'Servicio en curso'], ['paricion', 'Parición'], ['genetico', 'Valor genético'], ['descarte', 'Descarte'], ['reposicion', 'Reposición'], ['toros', 'Toros'], ['madres', 'Ranking de madres'], ['campanias', 'Campañas']]
const Car = ({ a }: { a: AnimalR }) => <Link className="tag" href={`/animal/${a.id}`}>{a.caravana || 's/c'}</Link>
const dec = (v: number | null | undefined, d = 1) => (v == null ? '—' : formatoNumero(v, d))
const kg = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v)} kg`)

export default async function Reproduccion({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab || 'servicio'
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin'
  const { r, ts, asig } = await conUsuario(c.usuario.id, async tx => {
    const r = await cargarRodeo(tx, est, hoy), ts = await temporadas(tx, est)
    const actual = ts.find(t => t.inicio <= hoy && t.fin >= hoy) ?? ts[0]
    return { r, ts, asig: actual ? await asignaciones(tx, actual.id) : new Map<string, string | null>() }
  })
  const actual = ts.find(t => t.inicio <= hoy && t.fin >= hoy) ?? ts[0]
  const anioHoy = Number(hoy.slice(0, 4))
  return <>
    <div className="ph"><div><h1>Reproducción</h1><p>Servicio, parición, genética y las decisiones de descarte y reposición</p></div></div>
    <TabsUrl base="/reproduccion" items={TABS} activa={tab} />
    {tab === 'servicio' && <Servicio />}
    {tab === 'paricion' && <Paricion />}
    {tab === 'genetico' && <Genetico />}
    {tab === 'descarte' && <Descarte />}
    {tab === 'reposicion' && <Reposicion />}
    {tab === 'toros' && <Toros />}
    {tab === 'madres' && <Madres />}
    {tab === 'campanias' && <Campanias />}
  </>

  function Servicio() {
    const toros = torosActivos(r)
    const nuevo = admin && <section className="card"><h2>{actual ? 'Nuevo servicio' : 'Empezá el servicio'}</h2>
      <FormAccion accion={crearTemporadaAccion}>
        <label>Año<input name="anio" type="number" defaultValue={actual ? actual.anio + 1 : anioHoy} required /></label>
        <label>Inicio<input name="inicio" type="date" defaultValue={`${actual ? actual.anio + 1 : anioHoy}-${String(c.establecimiento.config.servicio.mesInicio).padStart(2, '0')}-01`} required /></label>
        <label>Fin<input name="fin" type="date" required /></label>
        <p><button className="pri">Crear servicio</button></p>
      </FormAccion></section>
    if (!actual) return <div className="g2">{nuevo || <section className="card"><p className="hint">Todavía no hay un servicio cargado. Lo crea un administrador.</p></section>}</div>
    const hs = hembrasServicio(r, actual.inicio)
    const filas = hs.map(h => { const t = asig.get(h.id) ? r.porId.get(asig.get(h.id)!) : undefined; return { h, t, par: t ? parientes(r, h, t) : null } })
    const conflictos = filas.filter(f => f.par), sinToro = filas.filter(f => !f.t)
    const carga = new Map<string, number>(); filas.forEach(f => f.t && carga.set(f.t.id, (carga.get(f.t.id) ?? 0) + 1))
    return <>
      <div className="kg">
        <Kpi label={`Servicio ${actual.anio}`} value={formatoNumero(hs.length)} sub={`hembras · ${formatoFecha(actual.inicio)} al ${formatoFecha(actual.fin)}`} icono="heart" />
        <Kpi label="Toros" value={formatoNumero(toros.length)} sub={toros.length ? `${Math.round(hs.length / toros.length)} hembras por toro` : 'cargá un toro en su ficha'} icono="shield" />
        <Kpi label="Con toro pariente" value={formatoNumero(conflictos.length)} sub="consanguinidad" icono="alert" tono={conflictos.length ? 't4' : undefined} />
        <Kpi label="Sin toro asignado" value={formatoNumero(sinToro.length)} icono="tag" />
      </div>
      <section className="card"><div className="ch"><h2>Asignación de toros</h2>
        {admin && <BotonAccion className="pri" accion={armarServicioAccion.bind(null, actual.id)} confirmar="Se reasignan todas las hembras evitando parientes y repartiendo la carga. ¿Seguimos?">Armar automáticamente</BotonAccion>}</div>
        {!toros.length ? <p className="hint">No hay toros activos. En la ficha de cada toro marcalo como toro.</p> :
          <div className="scroll"><table className="stack"><thead><tr><th>Hembra</th><th>Categoría</th><th className="n">Partos</th><th>Toro</th><th>Aviso</th></tr></thead><tbody>
            {filas.map(({ h, t, par }) => <tr key={h.id}><td><Car a={h} /></td><td>{h.partos.length ? 'Vaca' : 'Vaquillona'}</td><td className="n">{h.partos.length}</td>
              <td><SelectAccion etiqueta={`Toro para ${h.caravana}`} valor={t?.id ?? ''} accion={asignarToroAccion.bind(null, actual.id, h.id)} opciones={[['', 'Sin asignar'], ...toros.map(x => [x.id, `${x.caravana}${x.apodo ? ' · ' + x.apodo : ''} (${carga.get(x.id) ?? 0})`] as [string, string])]} /></td>
              <td>{par ? <span className="st r">{par}</span> : t ? <span className="st g">OK</span> : ''}</td></tr>)}
          </tbody></table></div>}
        <p className="note">El toro asignado queda como servicio de la hembra: cuando nazca la cría, el padre se completa solo.</p>
      </section>
      {nuevo && <div className="g2">{nuevo}</div>}
    </>
  }

  function Paricion() {
    const anios = Array.from({ length: 6 }, (_, i) => anioHoy - 5 + i)
    const p = paricion(r, anios)
    return <>
      <div className="banner g">La parición se divide en tramos de 21 días desde el primer parto: <b>cabeza</b>, <b>cuerpo</b> y <b>cola</b>. Un rodeo concentrado en la cabeza desteta terneros más pesados.</div>
      <div className="kg">{TRAMOS.map((t, i) => { const vs = p.porAnio.map(a => a.desteteTramo[i]).filter((x): x is number => x != null); return <Kpi key={t} label={`Destete promedio · ${t.toLowerCase()}`} value={vs.length ? `${Math.round(vs.reduce((s, x) => s + x, 0) / vs.length)} kg` : '—'} icono="scale" /> })}
        <Kpi label="Paren en la cola seguido" value={String(p.cola.length)} sub="2 o más veces en 4 años" icono="alert" tono={p.cola.length ? 't3' : undefined} /></div>
      <div className="g21">
        <section className="card"><div className="ch"><h2>Distribución de la parición</h2><span>% de partos en cada tramo</span></div>
          <Barras titulo="Parición por tramo y año" etiquetas={anios.map(String)} fmt={v => `${v} %`} series={TRAMOS.map((t, i) => ({ nombre: t, valores: p.porAnio.map(a => (a.n ? a.pct[i] : null)), color: (i + 1) as 1 | 2 | 3 }))} />
        </section>
        <section className="card"><div className="ch"><h2>Paren en la cola</h2><span>para revisar</span></div>
          {p.cola.length ? <table className="stack"><thead><tr><th>Vaca</th><th className="n">En la cola</th><th className="n">Partos</th></tr></thead><tbody>{p.cola.slice(0, 15).map(x => <tr key={x.vaca.id}><td><Car a={x.vaca} /></td><td className="n">{x.enCola}</td><td className="n">{x.partos}</td></tr>)}</tbody></table> : <p className="hint">Ninguna vaca parió en la cola dos veces o más.</p>}
        </section>
      </div>
    </>
  }

  function Genetico() {
    const i = indiceDestete(r)
    const vacas = madres(r).filter(a => a.estado === 'activo' && i.madre.get(a.id)).sort((a, b) => i.madre.get(b.id)!.v - i.madre.get(a.id)!.v)
    const toros = r.animales.filter(a => i.padre.get(a.id)).sort((a, b) => i.padre.get(b.id)!.v - i.padre.get(a.id)!.v)
    const fila = (a: AnimalR, x: { v: number; n: number }) => <tr key={a.id}><td><Car a={a} /></td><td className="n"><b style={{ color: x.v >= 103 ? 'var(--in)' : x.v <= 97 ? 'var(--red)' : undefined }}>{dec(x.v, 0)}</b></td><td className="n">{x.n}</td></tr>
    return <>
      <div className="banner g">El índice compara el peso al destete de cada cría con el promedio de su año y sexo (100 = promedio). Arriba de 100, la madre o el toro producen terneros más pesados que el rodeo.</div>
      {!vacas.length ? <section className="card"><p className="hint">Hace falta cargar destetes con peso para calcular el valor genético.</p></section> :
        <div className="g2"><section className="card"><div className="ch"><h2>Madres</h2><span>índice de sus crías</span></div><div className="scroll"><table className="stack"><thead><tr><th>Vaca</th><th className="n">Índice</th><th className="n">Crías</th></tr></thead><tbody>{vacas.slice(0, 40).map(a => fila(a, i.madre.get(a.id)!))}</tbody></table></div></section>
          <section className="card"><div className="ch"><h2>Toros</h2><span>índice de sus hijos</span></div><table className="stack"><thead><tr><th>Toro</th><th className="n">Índice</th><th className="n">Hijos</th></tr></thead><tbody>{toros.map(a => fila(a, i.padre.get(a.id)!))}</tbody></table></section></div>}
    </>
  }

  function Descarte() {
    const d = descarte(r)
    return <section className="card"><div className="ch"><h2>Candidatas a descarte</h2><span>de más a menos urgente</span></div>
      {d.length ? <div className="scroll"><table className="stack"><thead><tr><th>Vaca</th><th className="n">Edad</th><th className="n">Partos</th><th className="n">Destete prom.</th><th>Motivos</th></tr></thead><tbody>
        {d.map(x => <tr key={x.vaca.id}><td><Car a={x.vaca} /></td><td className="n">{x.edad} años</td><td className="n">{x.stats.partos}</td><td className="n">{kg(x.stats.desteteProm)}</td><td>{x.motivos.join(' · ')}</td></tr>)}
      </tbody></table></div> : <p className="hint">No hay vacas con motivos de descarte. Se basa en tactos, edad, intervalo entre partos y peso de sus terneros.</p>}</section>
  }

  function Reposicion() {
    const rp = reposicion(r)
    return <section className="card"><div className="ch"><h2>Terneras para reposición</h2><span>ordenadas por potencial de madre, abuela y toro</span></div>
      {rp.length ? <div className="scroll"><table className="stack"><thead><tr><th>Ternera</th><th>Por qué</th><th>Reposición</th></tr></thead><tbody>
        {rp.map(x => <tr key={x.ternera.id}><td><Car a={x.ternera} /></td><td>{x.motivos.join(' · ') || '—'}</td>
          <td><BotonAccion className={x.ternera.reposicion ? 'pri' : ''} accion={marcarReposicionAccion.bind(null, x.ternera.id, !x.ternera.reposicion)}>{x.ternera.reposicion ? 'Elegida' : 'Elegir'}</BotonAccion></td></tr>)}
      </tbody></table></div> : <p className="hint">No hay terneras en el rodeo.</p>}</section>
  }

  function Toros() {
    const i = indiceDestete(r)
    const ts = r.animales.filter(a => a.esToro)
    return <section className="card"><div className="ch"><h2>Toros</h2></div>
      {ts.length ? <div className="scroll"><table className="stack"><thead><tr><th>Toro</th><th>Estado</th><th className="n">Edad</th><th className="n">Hijos</th><th className="n">Peso al nacer</th><th className="n">Destete</th><th className="n">Índice</th></tr></thead><tbody>
        {ts.map(t => { const hs = t.hijos.map(h => r.porId.get(h)!); const pn = hs.filter(h => h.pesoNacer).map(h => h.pesoNacer!); const de = hs.filter(h => h.destete).map(h => h.destete!.kg)
          return <tr key={t.id}><td><Car a={t} />{t.apodo ? ` ${t.apodo}` : ''}</td><td>{t.estado === 'activo' ? 'En servicio' : t.estado === 'vendido' ? 'Vendido' : 'Baja'}</td><td className="n">{Math.floor((Date.parse(hoy) - Date.parse(t.nacimiento)) / 3.156e10)} años</td><td className="n">{hs.length}</td><td className="n">{pn.length ? `${dec(pn.reduce((s, x) => s + x, 0) / pn.length)} kg` : '—'}</td><td className="n">{de.length ? kg(de.reduce((s, x) => s + x, 0) / de.length) : '—'}</td><td className="n">{dec(i.padre.get(t.id)?.v, 0)}</td></tr> })}
      </tbody></table></div> : <p className="hint">No hay toros cargados.</p>}</section>
  }

  function Madres() {
    const ms = madres(r).filter(a => a.estado === 'activo').map(a => ({ a, s: statsVaca(r, a) })).sort((x, y) => (y.s.kgVendidos || 0) - (x.s.kgVendidos || 0) || (y.s.desteteProm ?? 0) - (x.s.desteteProm ?? 0))
    return <section className="card"><div className="ch"><h2>Ranking de madres</h2><span>por kilos que produjeron</span></div>
      {ms.length ? <div className="scroll"><table className="stack"><thead><tr><th>Vaca</th><th className="n">Partos</th><th className="n">Intervalo</th><th className="n">Destete prom.</th><th className="n">Kg vendidos</th>{admin && <th className="n">Plata generada</th>}<th className="n">Hijas en el rodeo</th></tr></thead><tbody>
        {ms.slice(0, 60).map(({ a, s }) => <tr key={a.id}><td><Car a={a} /></td><td className="n">{s.partos}</td><td className="n">{s.intervaloMeses ? `${dec(s.intervaloMeses)} m` : '—'}</td><td className="n">{kg(s.desteteProm)}</td><td className="n">{s.kgVendidos ? formatoNumero(s.kgVendidos) : '—'}</td>{admin && <td className="n">{s.plataVendida ? formatoPlata(s.plataVendida) : '—'}</td>}<td className="n">{s.hijasActivas}</td></tr>)}
      </tbody></table></div> : <p className="hint">Todavía no hay vacas con partos cargados.</p>}</section>
  }

  function Campanias() {
    const cs = Array.from({ length: 6 }, (_, i) => campaniaDe(hoy) - 5 + i).map(y => indicadores(r, y))
    const pc = (v: number | null) => (v == null ? '—' : `${Math.round(v)} %`)
    return <>
      <section className="card"><div className="ch"><h2>Preñez y destete por campaña</h2><span>julio a junio</span></div>
        <Barras titulo="Preñez y destete por campaña" etiquetas={cs.map(x => x.nombre)} fmt={v => `${Math.round(v)} %`} series={[{ nombre: 'Preñez', valores: cs.map(x => x.prenez), color: 1 }, { nombre: 'Destete', valores: cs.map(x => x.destete), color: 2 }]} /></section>
      <section className="card"><div className="scroll"><table className="stack"><thead><tr><th>Campaña</th><th className="n">Vacas</th><th className="n">Preñez</th><th className="n">Parición</th><th className="n">Destete</th><th className="n">Peso destete</th><th className="n">Mortandad terneros</th></tr></thead><tbody>
        {cs.map(x => <tr key={x.campania}><td>{x.nombre}</td><td className="n">{x.vacas}</td><td className="n">{pc(x.prenez)}</td><td className="n">{pc(x.paricion)}</td><td className="n">{pc(x.destete)}</td><td className="n">{kg(x.pesoDestete)}</td><td className="n">{pc(x.mortandadTerneros)}</td></tr>)}
      </tbody></table></div></section>
    </>
  }
}
