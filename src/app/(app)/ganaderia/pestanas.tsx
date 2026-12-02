import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarPotreros } from '@/features/potreros/datos'
import { listarRecuentos } from '@/features/campo/datos'
import { recuentoAccion } from '@/features/campo/acciones'
import { textoEvento, GRUPO_EVENTO } from '@/features/animales/eventos'
import { activos, categoria, gdp, stockEn, campaniaDe, nombreCampania, promedio } from '@/domain/rodeo'
import { CATEGORIAS, type Categoria } from '@/domain/tipos'
import { FormAccion } from '@/components/Accion'
import { Barras } from '@/components/Graficos'
import { formatoFecha, formatoNumero } from '@/lib/formato'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
const d2 = (v: number | null) => (v == null ? '—' : formatoNumero(v, 2))

export async function OtrasPestanas({ tab, sp }: { tab: string; sp: Record<string, string | undefined> }) {
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin'
  const { r, potreros, recuentos, ops } = await conUsuario(c.usuario.id, async tx => ({
    r: await cargarRodeo(tx, est, hoy), potreros: await listarPotreros(tx, est),
    recuentos: tab === 'recuento' ? await listarRecuentos(tx, est) : [],
    ops: tab === 'existencias' && admin ? await tx`select o.id, o.tipo, o.fecha, o.contraparte, o.dte, o.kg_total::float kg, (select count(*)::int from operacion_items i where i.operacion_id = o.id and i.borrado_en is null) n from operaciones_hacienda o where o.establecimiento_id = ${est} and o.borrado_en is null order by o.fecha desc` : [],
  }))

  if (tab === 'movimientos') {
    const grupo = sp.grupo || ''
    const evs = r.animales.flatMap(a => a.eventos.map(e => ({ e, a }))).filter(x => !grupo || GRUPO_EVENTO[x.e.tipo] === grupo).sort((x, y) => y.e.fecha.localeCompare(x.e.fecha)).slice(0, 200)
    return <section className="card"><div className="ch"><h2>Movimientos del rodeo</h2>
      <span className="fila">{['', 'Pesadas', 'Sanidad', 'Reproducción', 'Movimientos', 'Comercial'].map(g => <Link key={g} href={`/ganaderia?tab=movimientos${g ? `&grupo=${encodeURIComponent(g)}` : ''}`} aria-current={g === grupo ? 'page' : undefined} className="tablink" scroll={false}>{g || 'Todos'}</Link>)}</span></div>
      {evs.length ? <div className="scroll"><table className="stack"><thead><tr><th>Fecha</th><th>Animal</th><th>Evento</th><th>Detalle</th></tr></thead><tbody>
        {evs.map(({ e, a }) => { const t = textoEvento(e); return <tr key={e.id}><td>{formatoFecha(e.fecha)}</td><td><Link className="tag" href={`/animal/${a.id}`}>{a.caravana}</Link></td><td>{t.titulo}</td><td>{t.detalle}</td></tr> })}
      </tbody></table></div> : <p className="hint">No hay movimientos cargados.</p>}<p className="note">Se muestran los últimos 200.</p></section>
  }

  if (tab === 'pesadas') {
    const cat = (sp.cat || '') as Categoria | ''
    const as = activos(r).filter(a => a.pesadas.length && (!cat || categoria(a, hoy) === cat)).map(a => { const ps = a.pesadas, u = ps[ps.length - 1], pen = ps[ps.length - 2]
      return { a, u, ultima: pen ? gdp(a, pen.fecha) : null, total: gdp(a) } }).sort((x, y) => y.u.fecha.localeCompare(x.u.fecha))
    const porCat = CATEGORIAS.map(k => promedio(activos(r).filter(a => categoria(a, hoy) === k).map(a => { const ps = a.pesadas; return ps.length > 1 ? gdp(a, ps[ps.length - 2].fecha) : null }).filter((x): x is number => x != null)))
    return <>
      <section className="card"><div className="ch"><h2>Ganancia diaria por categoría</h2><span>entre las dos últimas pesadas</span></div>
        <Barras titulo="Ganancia diaria promedio por categoría" etiquetas={CATEGORIAS.map(String)} fmt={v => `${formatoNumero(v, 2)} kg`} series={[{ nombre: 'kg por día', valores: porCat }]} /></section>
      <section className="card"><div className="ch"><h2>Pesadas</h2><span className="fila">{(['', ...CATEGORIAS] as const).map(k => <Link key={k} className="tablink" aria-current={k === cat ? 'page' : undefined} href={`/ganaderia?tab=pesadas${k ? `&cat=${k}` : ''}`} scroll={false}>{k || 'Todas'}</Link>)}</span></div>
        {as.length ? <div className="scroll"><table className="stack"><thead><tr><th>Caravana</th><th>Categoría</th><th className="n">Último peso</th><th>Fecha</th><th className="n">Ganancia última</th><th className="n">Ganancia total</th><th className="n">Pesadas</th></tr></thead><tbody>
          {as.map(x => <tr key={x.a.id}><td><Link className="tag" href={`/animal/${x.a.id}`}>{x.a.caravana}</Link></td><td>{categoria(x.a, hoy)}</td><td className="n">{Math.round(x.u.kg)} kg</td><td>{formatoFecha(x.u.fecha)}</td><td className="n">{d2(x.ultima)}</td><td className="n">{d2(x.total)}</td><td className="n">{x.a.pesadas.length}</td></tr>)}
        </tbody></table></div> : <p className="hint">No hay pesadas. Se cargan con el botón Cargar o en la Manga.</p>}</section>
    </>
  }

  if (tab === 'recuento') return <div className="g21">
    <section className="card"><div className="ch"><h2>Recuentos</h2><span>lo contado contra lo que dice el sistema</span></div>
      {recuentos.length ? <table className="stack"><thead><tr><th>Fecha</th><th>Potrero</th><th className="n">Contados</th><th className="n">Sistema</th><th className="n">Diferencia</th></tr></thead><tbody>
        {recuentos.map(x => { const d = x.contados - x.esperados; return <tr key={x.id}><td>{formatoFecha(x.fecha)}</td><td>{x.potrero}</td><td className="n">{x.contados}</td><td className="n">{x.esperados}</td><td className="n" style={{ color: d ? 'var(--red)' : 'var(--in)', fontWeight: 600 }}>{d > 0 ? `+${d}` : d}</td></tr> })}
      </tbody></table> : <p className="hint">Todavía no hay recuentos.</p>}</section>
    <section className="card"><h2>Contar un potrero</h2>{potreros.length ? <FormAccion accion={recuentoAccion}>
      <label>Potrero<select name="potrero">{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre} (sistema: {p.animales})</option>)}</select></label>
      <label>Cabezas contadas<input name="contados" type="number" min="0" required /></label>
      <label>Fecha<input name="fecha" type="date" defaultValue={hoy} /></label>
      <label>Notas<input name="notas" placeholder="Opcional" /></label>
      <p><button className="pri">Guardar recuento</button></p></FormAccion> : <p className="hint">Primero cargá los potreros.</p>}</section>
  </div>

  if (tab === 'existencias' && admin) {
    const camps = Array.from({ length: 4 }, (_, i) => campaniaDe(hoy) - 3 + i)
    const cuadre = camps.map(y => {
      const ini = `${y}-07-01`, fin0 = `${y + 1}-06-30`, fin = fin0 > hoy ? hoy : fin0, en = (f: string) => f >= ini && f <= fin
      const s0 = stockEn(r, new Date(Date.parse(ini) - 864e5).toISOString().slice(0, 10)).total, s1 = stockEn(r, fin).total
      const nac = r.animales.filter(a => en(a.nacimiento) && !a.compra).length, com = r.animales.filter(a => a.compra && en(a.compra.fecha)).length
      const ven = r.animales.filter(a => a.venta && en(a.venta.fecha)).length, baj = r.animales.filter(a => a.baja && en(a.baja.fecha)).length
      return { y, s0, nac, com, ven, baj, s1, dif: s0 + nac + com - ven - baj - s1 }
    })
    return <>
      <section className="card"><div className="ch"><h2>Cuadre de existencias</h2><span>por campaña (julio a junio)</span></div>
        <div className="scroll"><table className="stack"><thead><tr><th>Campaña</th><th className="n">Stock inicial</th><th className="n">+ Nacimientos</th><th className="n">+ Compras</th><th className="n">− Ventas</th><th className="n">− Bajas</th><th className="n">= Stock final</th><th className="n">Diferencia</th></tr></thead><tbody>
          {cuadre.map(x => <tr key={x.y}><td>{nombreCampania(x.y)}</td><td className="n">{x.s0}</td><td className="n">{x.nac}</td><td className="n">{x.com}</td><td className="n">{x.ven}</td><td className="n">{x.baj}</td><td className="n"><b>{x.s1}</b></td><td className="n" style={{ color: x.dif ? 'var(--red)' : 'var(--in)' }}>{x.dif || 'cuadra'}</td></tr>)}
        </tbody></table></div><p className="note">Si no cuadra, suele faltar cargar una baja o una venta de animales que salieron del campo.</p></section>
      <section className="card"><div className="ch"><h2>Guías (DT-e) de compras y ventas</h2></div>
        {ops.length ? <div className="scroll"><table className="stack"><thead><tr><th>Fecha</th><th>Operación</th><th>DT-e</th><th>Contraparte</th><th className="n">Cabezas</th><th className="n">Kilos</th></tr></thead><tbody>
          {ops.map(o => <tr key={o.id}><td>{formatoFecha(iso(o.fecha))}</td><td>{o.tipo === 'venta' ? 'Venta' : 'Compra'}</td><td>{o.dte || <span className="st o">falta</span>}</td><td>{o.contraparte ?? '—'}</td><td className="n">{o.n}</td><td className="n">{o.kg ? formatoNumero(o.kg) : '—'}</td></tr>)}
        </tbody></table></div> : <p className="hint">No hay compras ni ventas cargadas.</p>}</section>
    </>
  }
  return <section className="card"><p className="hint">Esta sección no existe.</p></section>
}
