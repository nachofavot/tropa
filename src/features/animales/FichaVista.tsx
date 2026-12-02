'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import type { Ficha, FilaAnimal, EventoFicha } from './consultas'
import { formatoFecha, formatoKg, formatoNumero } from '@/lib/formato'
import { edadTexto, gananciaDiaria } from '@/domain/fechas'
import { Tabs } from '@/components/Tabs'
import { Icono } from '@/components/Icono'
import { EstadoPill } from './TablaAnimales'
import { borrarEvento } from './acciones'
import { useCarga } from '@/features/carga/CargaContext'
import { textoEvento, GRUPO_EVENTO, COLOR_GRUPO } from './eventos'

const Ref = ({ a }: { a?: FilaAnimal }) => a ? <Link className="tag" href={`/animal/${a.id}`}>{a.caravana ?? 'Sin caravana'}</Link> : <span className="note">Sin registro</span>
const nombre = (a?: FilaAnimal) => a ? <><Ref a={a} />{a.apodo ? ` ${a.apodo}` : ''}</> : <span className="note">Sin registro</span>

export function FichaVista({ f, hoy }: { f: Ficha; hoy: string }) {
  const a = f.animal
  const tabs = ['Resumen', ...(f.crias.length ? ['Crías'] : []), 'Árbol genealógico', 'Historial']
  const [tab, setTab] = useState('Resumen')
  const { abrir } = useCarga()
  const partos = f.eventos.filter(e => e.tipo === 'parto').map(e => e.fecha).sort()
  const intervalo = partos.length > 1 ? (Date.parse(partos[partos.length - 1]) - Date.parse(partos[0])) / 864e5 / (partos.length - 1) / 30.44 : null
  const hechos: [string, React.ReactNode][] = [
    ['Categoría', a.categoria], ['Sexo', a.sexo === 'M' ? 'Macho' : 'Hembra'], ['Raza', a.raza ?? '—'],
    ['Nacimiento', `${formatoFecha(a.nacimiento)}${a.nacimientoAprox ? ' (aprox.)' : ''}${a.estado === 'activo' ? ' · ' + edadTexto(a.nacimiento, hoy) : ''}`],
    ['Peso al nacer', a.pesoNacer != null ? formatoKg(a.pesoNacer) : '—'], ['Último peso', a.ultimoPeso != null ? `${formatoKg(a.ultimoPeso)} (${formatoFecha(a.ultimoPesoFecha!)})` : '—'],
    ['Potrero', a.potrero ?? '—'], ['Madre', nombre(f.ancestros.madre)], ['Padre', f.ancestros.padre ? nombre(f.ancestros.padre) : (a.padreTexto ?? <span className="note">Sin registro</span>)],
  ]
  return (
    <>
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="fh">
          <span className="avatar"><Icono n="tag" /></span>
          <div style={{ flex: '1 1 320px' }}>
            <div className="ch" style={{ marginBottom: 12 }}>
              <div><h1>{a.categoria} {a.caravana ?? 'sin caravana'}{a.apodo ? ` ${a.apodo}` : ''}</h1><div style={{ marginTop: 6 }}><EstadoPill a={a} />{a.provisoria && <span className="st o" style={{ marginLeft: 6 }}>Caravana provisoria</span>}</div></div>
              {a.estado === 'activo' && <div className="pa">
                <button onClick={() => abrir('caravana', [a.id])}>{a.provisoria ? 'Poner caravana' : 'Cambiar caravana'}</button>
                <button className="pri" onClick={() => abrir('menu', [a.id])}><Icono n="plus" />Cargar algo</button>
              </div>}
            </div>
            <div className="facts">{hechos.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
          </div>
        </div>
      </section>
      <Tabs items={tabs} active={tab} onChange={setTab} />
      <div className="fade">
        {tab === 'Resumen' && (
          <div className="kg">
            {a.sexo === 'H' && !a.esToro && <div className="k"><div className="kl">Partos</div><b>{partos.length}</b><div className="ks">{partos.length ? `desde ${partos[0].slice(0, 4)}` : 'todavía no parió'}</div></div>}
            {intervalo && <div className="k"><div className="kl">Intervalo entre partos</div><b>{formatoNumero(intervalo, 1)}<small>meses</small></b></div>}
            <div className="k"><div className="kl">Crías registradas</div><b>{f.crias.length}</b><div className="ks">{f.crias.filter(c => c.estado === 'activo' && c.sexo === 'H').length} hijas en el rodeo · {f.nietos} nietos</div></div>
            <div className="k"><div className="kl">Registros en el historial</div><b>{f.eventos.length}</b></div>
          </div>
        )}
        {tab === 'Crías' && <Crias crias={f.crias} hoy={hoy} />}
        {tab === 'Árbol genealógico' && <Arbol f={f} />}
        {tab === 'Historial' && <Historial eventos={f.eventos} animalId={a.id} />}
      </div>
    </>
  )
}

function Crias({ crias, hoy }: { crias: FilaAnimal[]; hoy: string }) {
  return <section className="card"><div className="scroll"><table className="stack">
    <thead><tr><th>Año</th><th>Caravana</th><th>Sexo</th><th>Categoría</th><th className="n">Último peso</th><th>Estado</th></tr></thead>
    <tbody>{crias.map(c => <tr key={c.id}><td>{c.nacimiento.slice(0, 4)}</td><td><Ref a={c} /></td><td>{c.sexo === 'M' ? 'Macho' : 'Hembra'}</td><td>{c.categoria}</td>
      <td className="n">{c.ultimoPeso != null ? formatoKg(c.ultimoPeso) : '—'}</td><td><EstadoPill a={c} />{c.estado === 'activo' ? <span className="hint"> {edadTexto(c.nacimiento, hoy)}</span> : null}</td></tr>)}</tbody>
  </table></div></section>
}

function Arbol({ f }: { f: Ficha }) {
  const A = f.ancestros
  const nodo = (l: string, a?: FilaAnimal) => <div><span className="lbl">{l}</span><span className="node">{nombre(a)}</span></div>
  return <div className="g2">
    <section className="card"><h2>Ancestros</h2><div className="anc">
      <div className="row">{nodo('Abuela materna', A.abuelaMaterna)}{nodo('Abuelo materno', A.abueloMaterno)}{nodo('Abuela paterna', A.abuelaPaterna)}{nodo('Abuelo paterno', A.abueloPaterno)}</div>
      <div className="row">{nodo('Madre', A.madre)}{nodo('Padre', A.padre)}</div>
      <div><span className="lbl">Este animal</span><span className="node me"><b>{f.animal.caravana}</b> <EstadoPill a={f.animal} /></span></div>
    </div></section>
    <section className="card"><h2>Descendencia</h2>{f.crias.length ? <ul className="tree">{f.crias.map(c => <li key={c.id}><span className="node"><Ref a={c} /> {c.sexo === 'M' ? 'Macho' : 'Hembra'} {c.nacimiento.slice(0, 4)} <EstadoPill a={c} /></span></li>)}</ul> : <p className="hint">Sin descendencia registrada.</p>}
      {f.nietos > 0 && <p className="hint">Y {f.nietos} nietos: abrí cada cría para ver los suyos.</p>}</section>
  </div>
}

function Historial({ eventos, animalId }: { eventos: EventoFicha[]; animalId: string }) {
  const [g, setG] = useState('')
  const [pend, start] = useTransition()
  const { avisar } = useCarga()
  const grupos = [...new Set(eventos.map(e => GRUPO_EVENTO[e.tipo] || 'Otros'))]
  const borrar = (e: EventoFicha) => { if (!confirm(`¿Borrar el registro "${textoEvento(e).titulo}" del ${formatoFecha(e.fecha)}?`)) return; start(async () => { const r = await borrarEvento(e.id, animalId); avisar(r.mensaje) }) }
  let prev: { fecha: string; kg: number } | null = null
  const conGanancia = [...eventos].reverse().map(e => { const kg = Number(e.datos?.kg); let gdp: number | null = null; if (['pesada', 'destete'].includes(e.tipo) && kg && prev) gdp = gananciaDiaria(prev.kg, prev.fecha, kg, e.fecha); if (kg && ['pesada', 'destete', 'nacimiento', 'compra'].includes(e.tipo)) prev = { fecha: e.fecha, kg }; return { e, gdp } }).reverse()
  return <section className="card">
    <div className="pills" style={{ marginBottom: 10 }}><button className={g ? '' : 'on'} onClick={() => setG('')}>Todo</button>{grupos.map(x => <button key={x} className={g === x ? 'on' : ''} onClick={() => setG(x)}>{x}</button>)}</div>
    {eventos.length === 0 ? <p className="hint">Sin registros todavía.</p> : <ul className="tl" aria-busy={pend}>
      {conGanancia.filter(({ e }) => !g || (GRUPO_EVENTO[e.tipo] || 'Otros') === g).map(({ e, gdp }) => {
        const t = textoEvento(e)
        return <li key={e.id}><time>{formatoFecha(e.fecha)}</time><div className="tlr"><span><span className="dot" style={{ background: COLOR_GRUPO[GRUPO_EVENTO[e.tipo] || 'Otros'] }} /><b>{t.titulo}</b>{t.detalle}{gdp != null ? ` · ${formatoNumero(gdp, 2)} kg/día` : ''}{e.usuario ? <span className="hint"> · {e.usuario}</span> : null}</span>
          <button className="x" aria-label="Borrar este registro" title="Borrar" onClick={() => borrar(e)}>×</button></div></li>
      })}
    </ul>}
  </section>
}
