import Link from 'next/link'
import { redirect } from 'next/navigation'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarMovimientos, categorias } from '@/features/finanzas/datos'
import { listarCheques, presupuestos, listarPrecios, precioA } from '@/features/finanzas/avanzadas'
import { chequeAccion, estadoChequeAccion, presupuestoAccion } from '@/features/finanzas/avanzadas-acciones'
import { TablaMovimientos } from '@/features/finanzas/TablaMovimientos'
import { campaniaDe, nombreCampania } from '@/domain/rodeo'
import { dolar } from '@/features/externos/datos'
import { Kpi } from '@/components/Kpi'
import { Barras } from '@/components/Graficos'
import { TabsUrl } from '@/components/TabsUrl'
import { FormAccion, SelectAccion } from '@/components/Accion'
import { Icono } from '@/components/Icono'
import { formatoFecha, formatoPlata, formatoNumero } from '@/lib/formato'

const TABS: [string, string][] = [['resumen', 'Resumen'], ['movimientos', 'Movimientos'], ['campanias', 'Por campaña'], ['presupuesto', 'Presupuesto'], ['cheques', 'Cheques'], ['contador', 'Para el contador']]
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const ESTADOS: [string, string][] = [['pendiente', 'Pendiente'], ['depositado', 'Depositado'], ['cobrado', 'Cobrado'], ['pagado', 'Pagado'], ['endosado', 'Endosado'], ['rechazado', 'Rechazado']]

export default async function Finanzas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await exigirContexto()
  if (c.rol !== 'admin') redirect('/inicio')
  const sp = await searchParams, tab = sp.tab || 'resumen', hoy = hoyAR(), est = c.establecimiento.id
  const moneda = (sp.moneda || 'ars') as 'ars' | 'usd' | 'kg'
  const f = { q: sp.q || '', tipo: (sp.tipo || '') as 'in' | 'out' | '', categoria: sp.cat || '' }
  const camp = Number(sp.camp) || campaniaDe(hoy)
  const { movs, todos, cats, cheques, pres, precios } = await conUsuario(c.usuario.id, async tx => ({
    movs: tab === 'movimientos' ? await listarMovimientos(tx, est, f) : [],
    todos: await listarMovimientos(tx, est, {}),
    cats: await categorias(tx, est),
    cheques: await listarCheques(tx, est),
    pres: tab === 'presupuesto' ? await presupuestos(tx, est, camp) : new Map<string, number>(),
    precios: await listarPrecios(tx, est),
  }))
  const usdHoy = moneda === 'usd' && !precios.some(p => p.dolar) ? (await dolar())?.oficial ?? null : null
  // convierte un monto en pesos a la moneda elegida con el precio vigente en su fecha
  const conv = (monto: number, fecha: string) => {
    if (moneda === 'ars') return monto
    const p = moneda === 'usd' ? precioA(precios, fecha, 'dolar') ?? usdHoy : precioA(precios, fecha, 'terneroKg')
    return p ? monto / p : null
  }
  const fmt = (v: number) => (moneda === 'ars' ? formatoPlata(v) : moneda === 'usd' ? `US$ ${formatoNumero(v)}` : `${formatoNumero(v)} kg`)
  const sinPrecio = moneda !== 'ars' && !(moneda === 'usd' ? precios.some(p => p.dolar) || usdHoy : precios.some(p => p.terneroKg))
  const meses = Array.from({ length: 12 }, (_, i) => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); return d.toISOString().slice(0, 7) })
  const suma = (xs: typeof todos) => xs.reduce((s, m) => s + (conv(m.monto, m.fecha) ?? 0), 0)
  const ultimos12 = todos.filter(m => m.fecha >= meses[0] + '-01')
  const ing = suma(ultimos12.filter(m => m.tipo === 'in')), egr = suma(ultimos12.filter(m => m.tipo === 'out'))
  const enCamp = (y: number) => todos.filter(m => campaniaDe(m.fecha) === y)

  return <>
    <div className="ph"><div><h1>Finanzas</h1><p>Ingresos, egresos, campañas, presupuesto y cheques</p></div></div>
    <TabsUrl base="/finanzas" items={TABS} activa={tab} />
    {tab === 'resumen' && <>
      <div className="fila" style={{ marginBottom: 12 }}><span className="hint">Ver en:</span>{([['ars', 'Pesos'], ['usd', 'Dólares'], ['kg', 'Kilos de ternero']] as const).map(([k, l]) => <Link key={k} className="tablink" aria-current={moneda === k ? 'page' : undefined} href={`/finanzas?tab=resumen&moneda=${k}`} scroll={false}>{l}</Link>)}</div>
      {sinPrecio && <div className="banner">Para ver en {moneda === 'usd' ? 'dólares' : 'kilos de ternero'} cargá los precios en <Link href="/configuracion/precios">Configuración → Precios</Link>.</div>}
      <div className="kg"><Kpi label="Ingresos · 12 meses" value={fmt(ing)} icono="down" tono="t2" /><Kpi label="Egresos · 12 meses" value={fmt(egr)} icono="file" tono="t4" /><Kpi label="Resultado · 12 meses" value={fmt(ing - egr)} icono="dollar" />
        <Kpi label="Cheques a cobrar" value={formatoPlata(cheques.filter(x => x.estado === 'pendiente' && x.tipo === 'recibido').reduce((s, x) => s + x.monto, 0))} sub={`${formatoPlata(cheques.filter(x => x.estado === 'pendiente' && x.tipo === 'emitido').reduce((s, x) => s + x.monto, 0))} a pagar`} icono="cash" /></div>
      <section className="card"><div className="ch"><h2>Ingresos y egresos por mes</h2></div>
        <Barras titulo="Ingresos y egresos por mes" fmt={fmt} etiquetas={meses.map(m => `${MESES[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`)} series={[{ nombre: 'Ingresos', valores: meses.map(m => suma(todos.filter(x => x.tipo === 'in' && x.fecha.startsWith(m)))), color: 1 }, { nombre: 'Egresos', valores: meses.map(m => suma(todos.filter(x => x.tipo === 'out' && x.fecha.startsWith(m)))), color: 3 }]} /></section>
      <section className="card"><div className="ch"><h2>Egresos por categoría</h2><span>últimos 12 meses</span></div>
        <table className="stack"><tbody>{cats.filter(k => k.tipo === 'out').map(k => ({ k, v: suma(ultimos12.filter(m => m.tipo === 'out' && m.categoria === k.nombre)) })).filter(x => x.v).sort((a, b) => b.v - a.v).map(x => <tr key={x.k.id}><td>{x.k.nombre}</td><td className="n">{fmt(x.v)}</td><td className="n note">{egr ? `${Math.round((x.v / egr) * 100)} %` : ''}</td></tr>)}</tbody></table></section>
    </>}
    {tab === 'movimientos' && <section className="card">
      <form className="tools" method="get"><input type="hidden" name="tab" value="movimientos" />
        <input type="search" name="q" defaultValue={f.q} placeholder="Buscar concepto" aria-label="Buscar concepto" />
        <select name="tipo" defaultValue={f.tipo} aria-label="Tipo"><option value="">Ingresos y egresos</option><option value="in">Ingresos</option><option value="out">Egresos</option></select>
        <select name="cat" defaultValue={f.categoria} aria-label="Categoría"><option value="">Todas las categorías</option>{cats.map(x => <option key={x.id}>{x.nombre}</option>)}</select>
        <button>Filtrar</button></form>
      <TablaMovimientos movs={movs} /></section>}
    {tab === 'campanias' && (() => {
      const ys = Array.from({ length: 5 }, (_, i) => campaniaDe(hoy) - 4 + i)
      const filas = ys.map(y => { const ms = enCamp(y); const i = ms.filter(m => m.tipo === 'in').reduce((s, m) => s + m.monto, 0), o = ms.filter(m => m.tipo === 'out').reduce((s, m) => s + m.monto, 0); return { y, i, o } })
      return <>
        <section className="card"><div className="ch"><h2>Resultado por campaña</h2><span>julio a junio, en pesos</span></div>
          <Barras titulo="Ingresos y egresos por campaña" fmt={formatoPlata} etiquetas={ys.map(nombreCampania)} series={[{ nombre: 'Ingresos', valores: filas.map(x => x.i), color: 1 }, { nombre: 'Egresos', valores: filas.map(x => x.o), color: 3 }]} /></section>
        <section className="card"><div className="scroll"><table className="stack"><thead><tr><th>Categoría</th>{ys.map(y => <th key={y} className="n">{nombreCampania(y)}</th>)}</tr></thead><tbody>
          {cats.map(k => <tr key={k.id}><td>{k.nombre}</td>{ys.map(y => { const v = enCamp(y).filter(m => m.categoria === k.nombre).reduce((s, m) => s + m.monto, 0); return <td key={y} className="n">{v ? formatoPlata(v) : '—'}</td> })}</tr>)}
          <tr><td><b>Resultado</b></td>{filas.map(x => <td key={x.y} className="n"><b style={{ color: x.i - x.o >= 0 ? 'var(--in)' : 'var(--red)' }}>{formatoPlata(x.i - x.o)}</b></td>)}</tr>
        </tbody></table></div></section>
      </>
    })()}
    {tab === 'presupuesto' && (() => {
      const gastado = (nombre: string) => enCamp(camp).filter(m => m.tipo === 'out' && m.categoria === nombre).reduce((s, m) => s + m.monto, 0)
      const tot = cats.filter(k => k.tipo === 'out').reduce((s, k) => s + (pres.get(k.id) ?? 0), 0), totG = cats.filter(k => k.tipo === 'out').reduce((s, k) => s + gastado(k.nombre), 0)
      return <section className="card"><div className="ch"><h2>Presupuesto {nombreCampania(camp)}</h2><span className="fila"><Link href={`/finanzas?tab=presupuesto&camp=${camp - 1}`} scroll={false}>‹ {nombreCampania(camp - 1)}</Link><Link href={`/finanzas?tab=presupuesto&camp=${camp + 1}`} scroll={false}>{nombreCampania(camp + 1)} ›</Link></span></div>
        <div className="scroll"><table className="stack"><thead><tr><th>Categoría</th><th className="n">Presupuesto</th><th className="n">Gastado</th><th>Avance</th></tr></thead><tbody>
          {cats.filter(k => k.tipo === 'out').map(k => { const p = pres.get(k.id) ?? 0, g = gastado(k.nombre), pc = p ? (g / p) * 100 : 0
            return <tr key={k.id}><td>{k.nombre}</td><td className="n"><FormAccion accion={presupuestoAccion.bind(null, camp, k.id)} className="fila" limpiar={false}><input name="monto" defaultValue={p ? formatoNumero(p) : ''} inputMode="decimal" aria-label={`Presupuesto de ${k.nombre}`} style={{ width: 130, textAlign: 'right' }} /><button title="Guardar"><Icono n="check" /></button></FormAccion></td><td className="n">{formatoPlata(g)}</td>
              <td style={{ minWidth: 140 }}>{p ? <div className="prog"><i className={pc > 100 ? 'r' : pc > 85 ? 'o' : ''} style={{ width: `${Math.min(100, pc)}%` }} /></div> : null}<small className="note">{p ? `${Math.round(pc)} %` : 'sin presupuesto'}</small></td></tr> })}
          <tr><td><b>Total</b></td><td className="n"><b>{formatoPlata(tot)}</b></td><td className="n"><b>{formatoPlata(totG)}</b></td><td>{tot ? `${Math.round((totG / tot) * 100)} %` : ''}</td></tr>
        </tbody></table></div></section>
    })()}
    {tab === 'cheques' && <div className="g21">
      <section className="card"><div className="ch"><h2>Cheques</h2><span>{formatoPlata(cheques.filter(x => x.estado === 'pendiente' && x.tipo === 'recibido').reduce((s, x) => s + x.monto, 0))} a cobrar · {formatoPlata(cheques.filter(x => x.estado === 'pendiente' && x.tipo === 'emitido').reduce((s, x) => s + x.monto, 0))} a pagar</span></div>
        {cheques.length ? <div className="scroll"><table className="stack"><thead><tr><th>Vence</th><th>Tipo</th><th>Tercero</th><th>Banco · Nº</th><th className="n">Monto</th><th>Estado</th></tr></thead><tbody>
          {cheques.map(x => <tr key={x.id}><td style={{ color: x.estado === 'pendiente' && x.vencimiento < hoy ? 'var(--red)' : undefined }}>{formatoFecha(x.vencimiento)}</td><td>{x.tipo === 'recibido' ? 'A cobrar' : 'A pagar'}</td><td>{x.tercero ?? '—'}</td><td>{[x.banco, x.numero].filter(Boolean).join(' · ') || '—'}</td><td className="n">{formatoPlata(x.monto)}</td>
            <td><SelectAccion etiqueta={`Estado del cheque ${x.numero ?? ''}`} valor={x.estado} accion={estadoChequeAccion.bind(null, x.id)} opciones={ESTADOS} /></td></tr>)}
        </tbody></table></div> : <p className="hint">No hay cheques cargados.</p>}</section>
      <section className="card"><h2>Nuevo cheque</h2><FormAccion accion={chequeAccion}>
        <label>Tipo<select name="tipo"><option value="recibido">Recibido (a cobrar)</option><option value="emitido">Emitido (a pagar)</option></select></label>
        <label>Monto<input name="monto" inputMode="decimal" required /></label>
        <label>Fecha de cobro<input name="vencimiento" type="date" required /></label>
        <label>De / para<input name="tercero" /></label>
        <label>Banco<input name="banco" /></label>
        <label>Número<input name="numero" /></label>
        <label>Fecha de emisión<input name="emision" type="date" /></label>
        <p><button className="pri">Guardar cheque</button></p></FormAccion></section>
    </div>}
    {tab === 'contador' && <section className="card"><h2>Exportar para el contador</h2>
      <p className="hint">Un Excel con todos los movimientos del período, el total por categoría y los cheques.</p>
      <form className="form" method="get" action="/api/contador">
        <label>Desde<input name="desde" type="date" defaultValue={`${campaniaDe(hoy)}-07-01`} required /></label>
        <label>Hasta<input name="hasta" type="date" defaultValue={hoy} required /></label>
        <p><button className="pri"><Icono n="down" />Bajar Excel</button></p>
      </form></section>}
  </>
}
