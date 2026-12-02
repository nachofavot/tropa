import Link from 'next/link'
import { redirect } from 'next/navigation'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarMovimientos } from '@/features/finanzas/datos'
import { listarPrecios, precioA } from '@/features/finanzas/avanzadas'
import { listarLluvias } from '@/features/campo/datos'
import { Simulador } from '@/features/reportes/Simulador'
import { stockEn, indicadores, campaniaDe, nombreCampania, categoria, pesoEstimado, presente, madres, statsVaca, promedio } from '@/domain/rodeo'
import { textoEvento } from '@/features/animales/eventos'
import { TabsUrl } from '@/components/TabsUrl'
import { Kpi } from '@/components/Kpi'
import { Lineas } from '@/components/Graficos'
import { CATEGORIAS } from '@/domain/tipos'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

const TABS: [string, string][] = [['resumen', 'Resumen ejecutivo'], ['indicadores', 'Indicadores'], ['tiempo', 'Máquina del tiempo'], ['simulador', 'Simulador a 5 años'], ['informe', 'Informe mensual']]
const pc = (v: number | null) => (v == null ? '—' : `${Math.round(v)} %`)
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export default async function Reportes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await exigirContexto()
  if (c.rol !== 'admin') redirect('/inicio')
  const sp = await searchParams, tab = sp.tab || 'resumen', hoy = hoyAR(), est = c.establecimiento.id, cfg = c.establecimiento.config
  const { r, movs, precios, lluvias, ha } = await conUsuario(c.usuario.id, async tx => ({
    r: await cargarRodeo(tx, est, hoy), movs: await listarMovimientos(tx, est, {}), precios: await listarPrecios(tx, est),
    lluvias: await listarLluvias(tx, est, '1900-01-01'), ha: ((await tx`select coalesce(sum(hectareas), 0)::float ha from potreros where establecimiento_id = ${est} and borrado_en is null`)[0].ha as number),
  }))
  const cy = campaniaDe(hoy), camps = Array.from({ length: 5 }, (_, i) => cy - 4 + i), inds = camps.map(y => indicadores(r, y))
  const resultado = (y: number) => movs.filter(m => campaniaDe(m.fecha) === y).reduce((s, m) => s + (m.tipo === 'in' ? m.monto : -m.monto), 0)
  const valorA = (f: string) => { const pt = precioA(precios, f, 'terneroKg'); return pt ? r.animales.filter(a => presente(a, f)).reduce((s, a) => s + pesoEstimado(a, f) * pt * (['Vaca', 'Toro'].includes(categoria(a, f)) ? 0.75 : 1), 0) : null }

  return <>
    <div className="ph"><div><h1>Reportes</h1><p>Cómo viene el campo, campaña por campaña</p></div><button className="noimp" type="button" data-imprimir>Imprimir</button></div>
    <TabsUrl base="/reportes" items={TABS} activa={tab} />
    {tab === 'resumen' && (() => {
      const a = inds[4], b = inds[3], s = stockEn(r, hoy), res = resultado(cy - 1)
      return <>
        <div className="kg"><Kpi label="Cabezas" value={formatoNumero(s.total)} sub={`${s.Vaca} vacas`} icono="tag" /><Kpi label={`Preñez ${a.prenez != null ? a.nombre : b.nombre}`} value={pc(a.prenez ?? b.prenez)} icono="heart" /><Kpi label={`Destete ${b.nombre}`} value={pc(b.destete)} sub={b.pesoDestete ? `${Math.round(b.pesoDestete)} kg promedio` : undefined} icono="scale" /><Kpi label={`Resultado ${nombreCampania(cy - 1)}`} value={formatoPlata(res)} sub={ha ? `${formatoPlata(res / ha)} por hectárea` : undefined} icono="dollar" tono={res >= 0 ? 't2' : 't4'} /></div>
        <section className="card"><h2>En pocas palabras</h2><ul className="lista">
          <li>Hoy hay <b>{s.total} cabezas</b>: {CATEGORIAS.map(k => `${s[k]} ${k.toLowerCase()}${s[k] === 1 ? '' : 's'}`).join(', ')}.</li>
          {b.paricion != null && <li>En la campaña {b.nombre} parieron <b>{b.nacidos}</b> terneros ({pc(b.paricion)} de las vacas) y se destetaron <b>{b.destetados}</b>{b.pesoDestete ? ` con ${Math.round(b.pesoDestete)} kg promedio` : ''}.</li>}
          {b.kgDestetados > 0 && ha > 0 && <li>Se produjeron <b>{formatoNumero(b.kgDestetados / ha, 1)} kg de ternero por hectárea</b> al destete.</li>}
          {b.intervaloMeses != null && <li>Las vacas paren en promedio cada <b>{formatoNumero(b.intervaloMeses, 1)} meses</b> (lo ideal es 12).</li>}
          {b.mortandad != null && <li>La mortandad fue del <b>{formatoNumero(b.mortandad, 1)} %</b>{b.mortandadTerneros != null ? ` (terneros: ${formatoNumero(b.mortandadTerneros, 1)} %)` : ''}.</li>}
          <li>El resultado de la campaña {nombreCampania(cy - 1)} fue de <b>{formatoPlata(res)}</b>{resultado(cy - 2) ? `, contra ${formatoPlata(resultado(cy - 2))} de la anterior` : ''}.</li>
        </ul></section>
      </>
    })()}
    {tab === 'indicadores' && <>
      <section className="card"><div className="ch"><h2>Indicadores productivos</h2><span>por campaña (julio a junio)</span></div><div className="scroll"><table className="stack"><thead><tr><th>Indicador</th>{inds.map(x => <th key={x.campania} className="n">{x.nombre}</th>)}</tr></thead><tbody>
        {([['Vacas al inicio', x => String(x.vacas)], ['Preñez', x => pc(x.prenez)], ['Parición', x => pc(x.paricion)], ['Destete', x => pc(x.destete)], ['Peso al destete', x => (x.pesoDestete ? `${Math.round(x.pesoDestete)} kg` : '—')], ['Kg destetados', x => formatoNumero(x.kgDestetados)], ['Kg destetados por ha', x => (ha ? formatoNumero(x.kgDestetados / ha, 1) : '—')], ['Mortandad general', x => (x.mortandad == null ? '—' : `${formatoNumero(x.mortandad, 1)} %`)], ['Mortandad de terneros', x => (x.mortandadTerneros == null ? '—' : `${formatoNumero(x.mortandadTerneros, 1)} %`)], ['Resultado', x => formatoPlata(resultado(x.campania))], ['Resultado por ha', x => (ha ? formatoPlata(resultado(x.campania) / ha) : '—')]] as [string, (x: typeof inds[number]) => string][]).map(([l, fn]) => <tr key={l}><td>{l}</td>{inds.map(x => <td key={x.campania} className="n">{fn(x)}</td>)}</tr>)}
      </tbody></table></div></section>
      <section className="card"><div className="ch"><h2>Preñez y destete</h2></div><Lineas titulo="Preñez y destete por campaña" etiquetas={inds.map(x => x.nombre)} fmt={v => `${Math.round(v)} %`} series={[{ nombre: 'Preñez', valores: inds.map(x => x.prenez), color: 1 }, { nombre: 'Destete', valores: inds.map(x => x.destete), color: 2 }]} /></section>
    </>}
    {tab === 'tiempo' && (() => {
      const f = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha || '') ? sp.fecha! : `${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4)}`
      const s0 = stockEn(r, f), s1 = stockEn(r, hoy), v0 = valorA(f), v1 = valorA(hoy)
      const vacas0 = madres(r).filter(a => presente(a, f)).map(a => statsVaca(r, a).intervaloMeses).filter((x): x is number => x != null)
      return <>
        <section className="card"><form className="tools" method="get"><input type="hidden" name="tab" value="tiempo" /><label className="fila">Ver el campo como estaba el<input type="date" name="fecha" defaultValue={f} max={hoy} /></label><button>Ver</button></form></section>
        <div className="g2"><section className="card"><div className="ch"><h2>{formatoFecha(f)}</h2></div><table className="stack"><tbody>{CATEGORIAS.map(k => <tr key={k}><td>{k}</td><td className="n">{s0[k]}</td></tr>)}<tr><td><b>Total</b></td><td className="n"><b>{s0.total}</b></td></tr>{v0 != null && <tr><td>Valor estimado</td><td className="n">{formatoPlata(v0)}</td></tr>}</tbody></table></section>
          <section className="card"><div className="ch"><h2>Hoy</h2></div><table className="stack"><tbody>{CATEGORIAS.map(k => <tr key={k}><td>{k}</td><td className="n">{s1[k]} <small className="note">({s1[k] - s0[k] >= 0 ? '+' : ''}{s1[k] - s0[k]})</small></td></tr>)}<tr><td><b>Total</b></td><td className="n"><b>{s1.total}</b> <small className="note">({s1.total - s0.total >= 0 ? '+' : ''}{s1.total - s0.total})</small></td></tr>{v1 != null && <tr><td>Valor estimado</td><td className="n">{formatoPlata(v1)}</td></tr>}</tbody></table></section></div>
        <p className="note">El valor usa los precios de referencia de cada fecha (vacas y toros al 75 % del precio del ternero). {promedio(vacas0) ? `Intervalo entre partos de las vacas de entonces: ${formatoNumero(promedio(vacas0)!, 1)} meses.` : ''}</p>
      </>
    })()}
    {tab === 'simulador' && (() => { const s = stockEn(r, hoy); const pt = precioA(precios, hoy, 'terneroKg') ?? 0
      return <Simulador vacas={s.Vaca} vaquillonas={s.Vaquillona} terneras={s.Ternera} desde={Number(hoy.slice(0, 4)) + 1} inicial={{ retencion: 25, prenez: Math.round(inds[4].prenez ?? inds[3].prenez ?? 90), descarte: 15, precioKg: pt, pesoVenta: cfg.venta.pesoTernero, costoVaca: cfg.simulador.costoVaca, pesoVaca: 430 }} /> })()}
    {tab === 'informe' && (() => {
      const mes = /^\d{4}-\d{2}$/.test(sp.mes || '') ? sp.mes! : new Date(Date.parse(hoy.slice(0, 7) + '-01') - 864e5).toISOString().slice(0, 7)
      const ini = mes + '-01', fin = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).toISOString().slice(0, 10)
      const evs = r.animales.flatMap(a => a.eventos.filter(e => e.fecha >= ini && e.fecha <= fin).map(e => ({ e, a })))
      const cuenta = (t: string) => evs.filter(x => x.e.tipo === t).length
      const ms = movs.filter(m => m.fecha >= ini && m.fecha <= fin), ing = ms.filter(m => m.tipo === 'in').reduce((s, m) => s + m.monto, 0), egr = ms.filter(m => m.tipo === 'out').reduce((s, m) => s + m.monto, 0)
      const ll = lluvias.filter(l => l.fecha >= ini && l.fecha <= fin && !l.potreroId).reduce((s, l) => s + l.mm, 0)
      const ant = new Date(Date.parse(ini) - 864e5).toISOString().slice(0, 7), sig = new Date(Date.parse(fin) + 2 * 864e5).toISOString().slice(0, 7)
      return <section className="card informe"><div className="ch"><h2>Informe de {MESES[Number(mes.slice(5)) - 1]} {mes.slice(0, 4)}</h2><span className="fila noimp"><Link href={`/reportes?tab=informe&mes=${ant}`} scroll={false}>‹ Anterior</Link>{sig <= hoy.slice(0, 7) && <Link href={`/reportes?tab=informe&mes=${sig}`} scroll={false}>Siguiente ›</Link>}</span></div>
        <p><b>{c.establecimiento.nombre}</b> · stock al {formatoFecha(fin > hoy ? hoy : fin)}: {stockEn(r, fin > hoy ? hoy : fin).total} cabezas.</p>
        <table className="stack"><tbody>
          <tr><td>Nacimientos</td><td className="n">{r.animales.filter(a => a.nacimiento >= ini && a.nacimiento <= fin && a.madreId).length}</td></tr>
          <tr><td>Ventas</td><td className="n">{cuenta('venta')}</td></tr><tr><td>Compras</td><td className="n">{cuenta('compra')}</td></tr><tr><td>Bajas</td><td className="n">{cuenta('baja')}</td></tr>
          <tr><td>Pesadas</td><td className="n">{cuenta('pesada')}</td></tr><tr><td>Vacunas y tratamientos</td><td className="n">{cuenta('vacuna') + cuenta('tratamiento') + cuenta('antiparasitario')}</td></tr><tr><td>Tactos</td><td className="n">{cuenta('tacto')}</td></tr>
          <tr><td>Lluvia (pluviómetro del campo)</td><td className="n">{formatoNumero(ll)} mm</td></tr>
          <tr><td>Ingresos</td><td className="n">{formatoPlata(ing)}</td></tr><tr><td>Egresos</td><td className="n">{formatoPlata(egr)}</td></tr><tr><td><b>Resultado del mes</b></td><td className="n"><b>{formatoPlata(ing - egr)}</b></td></tr>
        </tbody></table>
        {evs.filter(x => ['venta', 'baja', 'compra'].includes(x.e.tipo)).length > 0 && <><h3>Altas y bajas</h3><ul className="lista">{evs.filter(x => ['venta', 'baja', 'compra'].includes(x.e.tipo)).map(x => <li key={x.e.id}>{formatoFecha(x.e.fecha)} · {x.a.caravana} · {textoEvento(x.e).titulo}: {textoEvento(x.e).detalle}</li>)}</ul></>}
      </section>
    })()}
  </>
}
