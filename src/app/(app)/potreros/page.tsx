import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarPotreros } from '@/features/potreros/datos'
import { listarLluvias, EV } from '@/features/campo/datos'
import { lluviaAccion } from '@/features/campo/acciones'
import { activos, categoria } from '@/domain/rodeo'
import { TabsUrl } from '@/components/TabsUrl'
import { FormAccion } from '@/components/Accion'
import { Kpi } from '@/components/Kpi'
import { Barras } from '@/components/Graficos'
import { formatoFecha, formatoNumero } from '@/lib/formato'
import type { Categoria } from '@/domain/tipos'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export default async function Potreros({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab || 'mapa'
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id
  const hace12 = new Date(Date.parse(hoy) - 365 * 864e5).toISOString().slice(0, 10)
  const { r, potreros, lluvias } = await conUsuario(c.usuario.id, async tx => ({ r: await cargarRodeo(tx, est, hoy), potreros: await listarPotreros(tx, est), lluvias: await listarLluvias(tx, est, hace12) }))
  const porPot = new Map<string, Record<Categoria, number>>()
  for (const a of activos(r)) if (a.potreroId) { const m = porPot.get(a.potreroId) ?? { Vaca: 0, Vaquillona: 0, Ternera: 0, Ternero: 0, Toro: 0 }; m[categoria(a, hoy)]++; porPot.set(a.potreroId, m) }
  const ev = (id: string) => Object.entries(porPot.get(id) ?? {}).reduce((s, [k, n]) => s + EV[k as Categoria] * n, 0)
  const ha = potreros.reduce((s, p) => s + Number(p.hectareas), 0), evTot = potreros.reduce((s, p) => s + ev(p.id), 0)
  const mm30 = (id: string | null) => lluvias.filter(l => l.fecha >= new Date(Date.parse(hoy) - 30 * 864e5).toISOString().slice(0, 10) && (id === null || l.potreroId === id || !l.potreroId)).reduce((s, l) => s + l.mm, 0)
  const meses = Array.from({ length: 12 }, (_, i) => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); return d.toISOString().slice(0, 7) })
  // lluvia del campo por mes: promedio de las mediciones de cada día
  const porDia = new Map<string, number[]>(); lluvias.forEach(l => porDia.set(l.fecha, [...(porDia.get(l.fecha) ?? []), l.mm]))
  const lluviaMes = meses.map(m => [...porDia].filter(([d]) => d.startsWith(m)).reduce((s, [, v]) => s + v.reduce((a, b) => a + b, 0) / v.length, 0))
  return <>
    <div className="ph"><div><h1>Potreros</h1><p>Dónde está la hacienda, cuánta carga tiene cada potrero y cuánto llovió</p></div>{c.rol === 'admin' && <Link className="btn" href="/configuracion/potreros">Editar potreros</Link>}</div>
    <TabsUrl base="/potreros" items={[['mapa', 'Mapa del campo'], ['lluvias', 'Lluvias'], ['pasto', 'Pasto por satélite']]} activa={tab} />
    {tab === 'mapa' && <>
      <div className="kg"><Kpi label="Hectáreas" value={formatoNumero(ha)} icono="map" /><Kpi label="Carga del campo" value={ha ? formatoNumero(evTot / ha, 2) : '—'} sufijo=" EV/ha" sub={`${formatoNumero(evTot, 0)} equivalentes vaca`} icono="scale" /><Kpi label="Lluvia últimos 30 días" value={formatoNumero(mm30(null))} sufijo=" mm" icono="rain" /><Kpi label="Sin potrero asignado" value={String(activos(r).filter(a => !a.potreroId).length)} icono="tag" /></div>
      {potreros.length ? <div className="mapa">{potreros.map(p => { const m = porPot.get(p.id), carga = Number(p.hectareas) ? ev(p.id) / Number(p.hectareas) : null
        return <Link key={p.id} href={`/ganaderia?pot=${p.id}`} className={`pot${carga != null && carga > 1.2 ? ' alta' : ''}`} style={{ flexGrow: Math.max(1, Number(p.hectareas) || 1) }}>
          <b>{p.nombre}</b><small>{p.uso}{p.recurso ? ` · ${p.recurso}` : ''} · {formatoNumero(Number(p.hectareas))} ha</small>
          <span className="cab">{p.animales} <small>cabezas</small></span>
          {m && <small>{(Object.entries(m) as [Categoria, number][]).filter(([, n]) => n).map(([k, n]) => `${n} ${k.toLowerCase()}${n > 1 ? 's' : ''}`).join(' · ')}</small>}
          <small>{carga != null ? `${formatoNumero(carga, 2)} EV/ha` : 'sin hectáreas cargadas'}</small>
        </Link> })}</div> : <section className="card"><p className="hint">Todavía no hay potreros. Cargalos en Configuración → Potreros.</p></section>}
      <p className="note">Carga en equivalentes vaca (EV): vaca 1, toro 1,3, vaquillona 0,8 y ternero 0,5. Más de 1,2 EV/ha se marca en naranja. Tocá un potrero para ver sus animales.</p>
    </>}
    {tab === 'lluvias' && <div className="g21">
      <section className="card"><div className="ch"><h2>Lluvia por mes</h2><span>últimos 12 meses · {formatoNumero(lluviaMes.reduce((a, b) => a + b, 0))} mm en total</span></div>
        <Barras titulo="Lluvia por mes" etiquetas={meses.map(m => MESES[Number(m.slice(5)) - 1])} fmt={v => `${formatoNumero(v)} mm`} series={[{ nombre: 'Lluvia', valores: lluviaMes, color: 2 }]} />
        {lluvias.length > 0 && <table className="stack" style={{ marginTop: 12 }}><thead><tr><th>Fecha</th><th>Dónde</th><th className="n">mm</th></tr></thead><tbody>{lluvias.slice(0, 15).map(l => <tr key={l.id}><td>{formatoFecha(l.fecha)}</td><td>{l.potrero ?? 'Pluviómetro del campo'}</td><td className="n">{formatoNumero(l.mm, 1)}</td></tr>)}</tbody></table>}
      </section>
      <section className="card"><h2>Cargar lluvia</h2><FormAccion accion={lluviaAccion}>
        <label>Fecha<input name="fecha" type="date" defaultValue={hoy} /></label>
        <label>Milímetros<input name="mm" inputMode="decimal" required /></label>
        <label>Dónde<select name="potrero"><option value="">Pluviómetro del campo</option>{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
        <p><button className="pri">Guardar</button></p></FormAccion></section>
    </div>}
    {tab === 'pasto' && <section className="card"><h2>Pasto por satélite</h2>
      <p>Muestra cuánto pasto verde hay en cada potrero con imágenes satelitales (índice de vegetación NDVI), para saber cuántos días de pastoreo le quedan.</p>
      <p className="hint">Próximamente: necesita dibujar los potreros en el mapa y una cuenta gratuita de imágenes satelitales (Sentinel Hub o similar). El sistema ya está preparado para sumarla.</p></section>}
  </>
}
