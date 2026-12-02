'use client'
import { useMemo, useRef, useState, useTransition } from 'react'
import { pasoManga, deshacerManga, type AccionManga } from './acciones'
import { Icono } from '@/components/Icono'

export interface FichaManga { id: string; caravana: string; categoria: string; peso: number | null; pesoFecha: string | null; potrero: string | null; prenada: boolean | null }
interface Log { id: string; caravana: string; texto: string; eventoId: string; animalId: string; potreroAnterior: string | null; mover: boolean; deshecho?: boolean }

const ACCIONES: [AccionManga, string, string][] = [['pesar', 'Pesar', 'scale'], ['vacunar', 'Vacunar', 'syringe'], ['tactar', 'Tactar', 'heart'], ['destetar', 'Destetar', 'leaf'], ['mover', 'Mover', 'map'], ['observar', 'Observar', 'file']]

/** Modo manga: caravana tras caravana, con el teclado y sin soltar el bastón. */
export function Manga({ animales, potreros }: { animales: FichaManga[]; potreros: { id: string; nombre: string }[] }) {
  const [accion, setAccion] = useState<AccionManga>('pesar')
  const [car, setCar] = useState(''), [kg, setKg] = useState(''), [producto, setProducto] = useState(''), [tipoSan, setTipoSan] = useState<'vacuna' | 'tratamiento' | 'antiparasitario'>('vacuna')
  const [prenada, setPrenada] = useState(true), [cc, setCc] = useState(''), [potrero, setPotrero] = useState(potreros[0]?.id ?? ''), [texto, setTexto] = useState('')
  const [log, setLog] = useState<Log[]>([]), [error, setError] = useState('')
  const [pend, start] = useTransition()
  const refCar = useRef<HTMLInputElement>(null)
  const porCar = useMemo(() => new Map(animales.map(a => [a.caravana.toLowerCase(), a])), [animales])
  const buscar = (c: string) => porCar.get(c.trim().toLowerCase()) ?? porCar.get(c.trim().padStart(4, '0').toLowerCase())
  const a = car ? buscar(car) : undefined
  const hechos = new Set(log.filter(l => !l.deshecho).map(l => l.animalId))

  const guardar = (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!a) { setError('No hay un animal activo con esa caravana'); return }
    start(async () => {
      const r = await pasoManga({ animalId: a.id, accion, kg: Number(kg.replace(',', '.')) || undefined, producto, tipoSanidad: tipoSan, prenada, cc: Number(cc.replace(',', '.')) || undefined, potreroId: potrero, texto })
      if (!r.ok) { setError(r.error); return }
      const detalle = accion === 'pesar' || accion === 'destetar' ? `${kg} kg` : accion === 'vacunar' ? producto : accion === 'tactar' ? (prenada ? 'preñada' : 'vacía') + (cc ? ` · CC ${cc}` : '') : accion === 'mover' ? potreros.find(p => p.id === potrero)?.nombre ?? '' : texto
      setLog(l => [{ id: r.eventoId, caravana: a.caravana, texto: `${ACCIONES.find(x => x[0] === accion)![1]} · ${detalle}`, eventoId: r.eventoId, animalId: a.id, potreroAnterior: r.potreroAnterior, mover: accion === 'mover' }, ...l])
      setCar(''); setKg(''); setCc(''); setTexto(''); refCar.current?.focus()
    })
  }
  const deshacer = (l: Log) => start(async () => { await deshacerManga(l.eventoId, l.animalId, l.potreroAnterior, l.mover); setLog(xs => xs.map(x => (x.id === l.id ? { ...x, deshecho: true } : x))) })

  return <div className="g21">
    <section className="card manga">
      <div className="pills" role="radiogroup" aria-label="Qué hacés en la manga">{ACCIONES.map(([k, t, ic]) => <button key={k} type="button" role="radio" aria-checked={accion === k} className={accion === k ? 'on' : ''} onClick={() => { setAccion(k); refCar.current?.focus() }}><Icono n={ic} />{t}</button>)}</div>
      {accion === 'vacunar' && <div className="fila" style={{ marginTop: 12 }}><label>Producto<input value={producto} onChange={e => setProducto(e.target.value)} placeholder="Ej: Aftosa" /></label><label>Tipo<select value={tipoSan} onChange={e => setTipoSan(e.target.value as typeof tipoSan)}><option value="vacuna">Vacuna</option><option value="antiparasitario">Antiparasitario</option><option value="tratamiento">Tratamiento</option></select></label></div>}
      {accion === 'mover' && <label style={{ marginTop: 12 }}>Mover a<select value={potrero} onChange={e => setPotrero(e.target.value)}>{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>}
      <form onSubmit={guardar} className="form" style={{ marginTop: 14 }}>
        <label>Caravana<input ref={refCar} className="grande" value={car} onChange={e => setCar(e.target.value)} autoFocus autoComplete="off" inputMode="numeric" list="caravanas-manga" aria-describedby="ficha-manga" /></label>
        <datalist id="caravanas-manga">{animales.map(x => <option key={x.id} value={x.caravana} />)}</datalist>
        <div id="ficha-manga" className="ficha-manga">{a ? <><b>{a.caravana}</b> · {a.categoria}{a.potrero ? ` · ${a.potrero}` : ''}{a.peso ? ` · último peso ${a.peso} kg` : ''}{a.prenada != null ? ` · ${a.prenada ? 'preñada' : 'vacía'}` : ''}{hechos.has(a.id) ? <span className="st o"> ya pasó hoy</span> : null}</> : car ? <span className="warn">No hay un animal activo con esa caravana</span> : <span className="hint">Escribí la caravana y Enter</span>}</div>
        {(accion === 'pesar' || accion === 'destetar') && <label>Peso (kg)<input className="grande" value={kg} onChange={e => setKg(e.target.value)} inputMode="decimal" required={accion === 'pesar'} /></label>}
        {accion === 'tactar' && <div className="fila"><label className="chk1"><input type="radio" name="pr" checked={prenada} onChange={() => setPrenada(true)} />Preñada</label><label className="chk1"><input type="radio" name="pr" checked={!prenada} onChange={() => setPrenada(false)} />Vacía</label><label>Condición corporal (1 a 5)<input value={cc} onChange={e => setCc(e.target.value)} inputMode="decimal" /></label></div>}
        {accion === 'observar' && <label>Observación<input value={texto} onChange={e => setTexto(e.target.value)} required /></label>}
        {error && <p className="warn" role="alert">{error}</p>}
        <p><button className="pri grande" disabled={pend || !a}>Guardar y siguiente</button></p>
      </form>
    </section>
    <section className="card"><div className="ch"><h2>Pasaron hoy</h2><span>{log.filter(l => !l.deshecho).length} animales</span></div>
      {log.length ? <ul className="trab">{log.map(l => <li key={l.id} style={{ opacity: l.deshecho ? 0.45 : 1 }}><span><b>{l.caravana}</b> · {l.texto}</span>{!l.deshecho && <button type="button" onClick={() => deshacer(l)} disabled={pend}><Icono n="undo" />Deshacer</button>}</li>)}</ul> : <p className="hint">Acá vas viendo cada animal que pasa, con la opción de deshacer.</p>}
    </section>
  </div>
}
