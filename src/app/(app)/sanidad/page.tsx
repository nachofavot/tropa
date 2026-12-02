import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarTrabajos, listarInsumos, animalesDe, PLAN_ANUAL } from '@/features/sanidad/datos'
import { guardarTrabajoAccion, completarTrabajoAccion, borrarTrabajoAccion, agregarPlanAccion, crearInsumoAccion, moverInsumoAccion } from '@/features/sanidad/acciones'
import { listarPotreros } from '@/features/potreros/datos'
import { campaniaDe, nombreCampania } from '@/domain/rodeo'
import { CATEGORIAS } from '@/domain/tipos'
import { TabsUrl } from '@/components/TabsUrl'
import { Kpi } from '@/components/Kpi'
import { Barras } from '@/components/Graficos'
import { BotonAccion, FormAccion } from '@/components/Accion'
import { formatoFecha, formatoNumero, formatoPlata } from '@/lib/formato'

const TABS: [string, string][] = [['calendario', 'Calendario de trabajos'], ['plan', 'Plan anual'], ['insumos', 'Insumos y stock'], ['mortandad', 'Mortandad y costos']]
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const TIPOS: [string, string][] = [['vacuna', 'Vacuna'], ['antiparasitario', 'Antiparasitario'], ['tratamiento', 'Tratamiento'], ['tacto', 'Tacto'], ['destete', 'Destete'], ['servicio', 'Servicio'], ['pesada', 'Pesada'], ['otro', 'Otro']]
const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))

export default async function Sanidad({ searchParams }: { searchParams: Promise<{ tab?: string; mes?: string; dia?: string }> }) {
  const sp = await searchParams, tab = sp.tab || 'calendario'
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id, admin = c.rol === 'admin'
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || '') ? sp.mes! : hoy.slice(0, 7)
  const [y, m] = mes.split('-').map(Number)
  const primero = new Date(Date.UTC(y, m - 1, 1)), desde = new Date(primero); desde.setUTCDate(1 - ((primero.getUTCDay() + 6) % 7))
  const dias = Array.from({ length: 42 }, (_, i) => { const d = new Date(desde); d.setUTCDate(desde.getUTCDate() + i); return d.toISOString().slice(0, 10) })
  const { r, trabajos, potreros, insumos, bajas, costos } = await conUsuario(c.usuario.id, async tx => ({
    r: await cargarRodeo(tx, est, hoy),
    trabajos: await listarTrabajos(tx, est, dias[0], dias[41]),
    potreros: await listarPotreros(tx, est),
    insumos: await listarInsumos(tx, est),
    bajas: await tx`select a.id, e.fecha, e.datos->>'causa' causa from eventos e join animales a on a.id = e.animal_id where e.establecimiento_id = ${est} and e.tipo = 'baja' and e.borrado_en is null order by e.fecha`,
    costos: admin ? await tx`select m.fecha, m.monto::float monto from movimientos_financieros m join categorias_fin k on k.id = m.categoria_id where m.establecimiento_id = ${est} and m.borrado_en is null and m.tipo = 'out' and k.nombre = 'Sanidad'` : [],
  }))
  const mesAnt = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), mesSig = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
  const dia = sp.dia && dias.includes(sp.dia) ? sp.dia : null
  return <>
    <div className="ph"><div><h1>Sanidad</h1><p>Calendario de trabajos, plan sanitario, insumos y mortandad</p></div></div>
    <TabsUrl base="/sanidad" items={TABS} activa={tab} />
    {tab === 'calendario' && <div className="g21">
      <section className="card"><div className="ch"><h2>{MESES[m - 1]} {y}</h2><span className="fila"><Link href={`/sanidad?tab=calendario&mes=${mesAnt}`} scroll={false}>‹ Anterior</Link><Link href={`/sanidad?tab=calendario&mes=${hoy.slice(0, 7)}`} scroll={false}>Hoy</Link><Link href={`/sanidad?tab=calendario&mes=${mesSig}`} scroll={false}>Siguiente ›</Link></span></div>
        <div className="cal">{['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => <div key={d} className="dh">{d}</div>)}
          {dias.map(d => { const ts = trabajos.filter(t => t.fecha === d); return <Link key={d} href={`/sanidad?tab=calendario&mes=${mes}&dia=${d}`} scroll={false} className={`dia${d.slice(0, 7) !== mes ? ' x' : ''}${d === hoy ? ' today' : ''}${d === dia ? ' on' : ''}`}>
            <span className="d">{Number(d.slice(8))}</span>{ts.slice(0, 3).map(t => <span key={t.id} className={`e k-${t.tipo}${t.hecho ? ' hecho' : ''}`} title={t.titulo}>{t.titulo}</span>)}{ts.length > 3 && <small>+{ts.length - 3}</small>}</Link> })}
        </div>
      </section>
      <div>
        <section className="card"><div className="ch"><h2>{dia ? formatoFecha(dia) : 'Trabajos del mes'}</h2></div>
          {(() => { const lista = trabajos.filter(t => (dia ? t.fecha === dia : t.fecha.startsWith(mes))); return lista.length ? <ul className="trab">{lista.map(t => { const n = animalesDe(r, t.seleccion, t.fecha).length
            return <li key={t.id}><span><b style={{ textDecoration: t.hecho ? 'line-through' : undefined }}>{t.titulo}</b><br /><small className="note">{formatoFecha(t.fecha)} · {t.seleccion.categoria || 'todo el rodeo'}{t.seleccion.potreroId ? ' · ' + (potreros.find(p => p.id === t.seleccion.potreroId)?.nombre ?? '') : ''} · {n} animales{t.seleccion.producto ? ` · ${t.seleccion.producto}` : ''}</small></span>
              <span className="fila">{!t.hecho && <BotonAccion className="pri" accion={completarTrabajoAccion.bind(null, t.id)} confirmar={t.seleccion.producto ? `Se carga ${t.seleccion.producto} a ${n} animales. ¿Seguimos?` : undefined}>Hecho</BotonAccion>}<BotonAccion accion={borrarTrabajoAccion.bind(null, t.id)} confirmar="¿Borrar este trabajo?">Borrar</BotonAccion></span></li> })}</ul> : <p className="hint">Nada agendado.</p> })()}
        </section>
        <section className="card"><h2>Agendar trabajo</h2>
          <FormAccion accion={guardarTrabajoAccion}>
            <label>Fecha<input name="fecha" type="date" defaultValue={dia ?? hoy} required /></label>
            <label>Qué hay que hacer<input name="titulo" required placeholder="Ej: Vacuna aftosa a todo el rodeo" /></label>
            <label>Tipo<select name="tipo">{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
            <label>Categoría<select name="categoria"><option value="">Todo el rodeo</option>{CATEGORIAS.map(k => <option key={k}>{k}</option>)}</select></label>
            <label>Potrero<select name="potrero"><option value="">Todos</option>{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
            <label>Producto (vacunas y antiparasitarios)<input name="producto" placeholder="Al marcarlo hecho se carga a cada animal" /></label>
            {insumos.length > 0 && <label>Descontar del stock<select name="insumo"><option value="">No descontar</option>{insumos.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></label>}
            <label>Dosis por animal<input name="dosis" type="number" step="0.1" placeholder="1" /></label>
            <p><button className="pri">Agendar</button></p>
          </FormAccion>
        </section>
      </div>
    </div>}
    {tab === 'plan' && <section className="card"><div className="ch"><h2>Plan sanitario anual</h2>{admin && <span className="fila">{[Number(hoy.slice(0, 4)), Number(hoy.slice(0, 4)) + 1].map(a => <BotonAccion key={a} accion={agregarPlanAccion.bind(null, a)}>Agendar plan {a}</BotonAccion>)}</span>}</div>
      <p className="hint">Base para cría en la zona pampeana: ajustalo con tu veterinario. Al agendarlo quedan los trabajos en el calendario (solo los que todavía no pasaron).</p>
      <table className="stack"><thead><tr><th>Mes</th><th>Trabajo</th><th>A quiénes</th></tr></thead><tbody>{PLAN_ANUAL.map(p => <tr key={p.titulo}><td>{MESES[p.mes - 1]}</td><td>{p.titulo}</td><td>{p.categoria || 'Todo el rodeo'}</td></tr>)}</tbody></table>
    </section>}
    {tab === 'insumos' && <div className="g21">
      <section className="card"><div className="ch"><h2>Stock de insumos</h2></div>
        {insumos.length ? <div className="scroll"><table className="stack"><thead><tr><th>Insumo</th><th>Tipo</th><th className="n">Stock</th><th className="n">Mínimo</th>{admin && <th className="n">Último costo</th>}</tr></thead><tbody>
          {insumos.map(i => <tr key={i.id}><td>{i.nombre}</td><td>{i.tipo}</td><td className="n"><b style={{ color: i.stock <= i.stockMinimo && i.stockMinimo > 0 ? 'var(--red)' : undefined }}>{formatoNumero(i.stock, 1)} {i.unidad}</b></td><td className="n">{formatoNumero(i.stockMinimo)}</td>{admin && <td className="n">{i.ultimoCosto ? `${formatoPlata(i.ultimoCosto)} / ${i.unidad}` : '—'}</td>}</tr>)}
        </tbody></table></div> : <p className="hint">Todavía no hay insumos. {admin ? 'Sumá el primero acá al lado.' : 'Los agrega un administrador.'}</p>}
      </section>
      <div>
        {insumos.length > 0 && <section className="card"><h2>Compra o uso</h2><FormAccion accion={moverInsumoAccion}>
          <label>Insumo<select name="insumo">{insumos.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></label>
          <label>Movimiento<select name="sentido"><option value="compra">Compra (suma)</option><option value="uso">Uso (resta)</option></select></label>
          <label>Cantidad<input name="cantidad" inputMode="decimal" required /></label>
          <label>Fecha<input name="fecha" type="date" defaultValue={hoy} /></label>
          {admin && <label>Costo total de la compra<input name="costo" inputMode="decimal" placeholder="Opcional" /></label>}
          <p><button className="pri">Guardar</button></p></FormAccion></section>}
        {admin && <section className="card"><h2>Nuevo insumo</h2><FormAccion accion={crearInsumoAccion}>
          <label>Nombre<input name="nombre" required placeholder="Ej: Ivermectina 1 %" /></label>
          <label>Unidad<input name="unidad" placeholder="dosis, ml, kg…" /></label>
          <label>Tipo<select name="tipo"><option value="sanitario">Sanitario</option><option value="alimento">Alimento</option><option value="otro">Otro</option></select></label>
          <label>Avisar con menos de<input name="minimo" type="number" min="0" /></label>
          <p><button className="pri">Agregar</button></p></FormAccion></section>}
      </div>
    </div>}
    {tab === 'mortandad' && (() => {
      const anios = Array.from({ length: 6 }, (_, i) => Number(hoy.slice(0, 4)) - 5 + i)
      const causas = [...new Set(bajas.map(b => String(b.causa || 'Sin causa')))]
      const porCausa = causas.map(k => ({ k, n: bajas.filter(b => (b.causa || 'Sin causa') === k).length })).sort((a, b) => b.n - a.n)
      const camp = Array.from({ length: 5 }, (_, i) => campaniaDe(hoy) - 4 + i)
      const costo = (cy: number) => costos.filter(x => campaniaDe(iso(x.fecha)) === cy).reduce((s, x) => s + x.monto, 0)
      return <>
        <div className="kg"><Kpi label="Bajas este año" value={String(bajas.filter(b => iso(b.fecha).startsWith(hoy.slice(0, 4))).length)} icono="alert" />
          <Kpi label="Causa más común" value={porCausa[0]?.k ?? '—'} sub={porCausa[0] ? `${porCausa[0].n} casos en total` : undefined} icono="syringe" />
          {admin && <Kpi label={`Gasto sanitario ${nombreCampania(campaniaDe(hoy))}`} value={formatoPlata(costo(campaniaDe(hoy)))} sub={r.animales.length ? `${formatoPlata(costo(campaniaDe(hoy)) / Math.max(1, r.animales.filter(a => a.estado === 'activo').length))} por cabeza` : undefined} icono="dollar" />}</div>
        <div className="g2">
          <section className="card"><div className="ch"><h2>Bajas por año</h2></div><Barras titulo="Bajas por año" etiquetas={anios.map(String)} series={[{ nombre: 'Bajas', valores: anios.map(a => bajas.filter(b => iso(b.fecha).startsWith(String(a))).length) }]} /></section>
          <section className="card"><div className="ch"><h2>Por causa</h2></div>{porCausa.length ? <table className="stack"><tbody>{porCausa.map(x => <tr key={x.k}><td>{x.k}</td><td className="n">{x.n}</td></tr>)}</tbody></table> : <p className="hint">No hay bajas cargadas.</p>}</section>
        </div>
        {admin && <section className="card"><div className="ch"><h2>Gasto sanitario por campaña</h2><span>de Finanzas, categoría Sanidad</span></div><Barras titulo="Gasto sanitario por campaña" fmt={formatoPlata} etiquetas={camp.map(nombreCampania)} series={[{ nombre: 'Sanidad', valores: camp.map(costo) }]} /></section>}
      </>
    })()}
  </>
}
