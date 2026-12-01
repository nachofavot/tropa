'use client'
import { useState, useTransition } from 'react'
import { guardarPotreroAccion, borrarPotreroAccion } from './acciones'
import { USOS } from './usos'
import { useCarga } from '@/features/carga/CargaContext'
import { Icono } from '@/components/Icono'

type P = { id?: string; nombre: string; uso: string; recurso: string | null; hectareas: number; orden: number; animales: number }

export function EditorPotreros({ potreros }: { potreros: P[] }) {
  const [nuevo, setNuevo] = useState<P | null>(null)
  const [pend, start] = useTransition()
  const { avisar } = useCarga()
  const fila = (p: P, i: number) => <FilaPotrero key={p.id ?? 'nuevo'} p={p} onGuardar={q => start(async () => { const r = await guardarPotreroAccion({ ...q, orden: q.orden ?? i }); avisar(r.ok ? r.mensaje : r.error); if (r.ok && !p.id) setNuevo(null) })}
    onBorrar={p.id ? () => { if (confirm(`¿Eliminar ${p.nombre}?`)) start(async () => { const r = await borrarPotreroAccion(p.id!); avisar(r.ok ? r.mensaje : r.error) }) } : () => setNuevo(null)} />
  const total = potreros.reduce((s, p) => s + p.hectareas, 0)
  return <section className="card" aria-busy={pend}>
    <div className="ch"><h2>Potreros</h2><button onClick={() => setNuevo({ nombre: `Potrero ${potreros.length + 1}`, uso: 'Descanso', recurso: 'Campo natural', hectareas: 10, orden: potreros.length, animales: 0 })}><Icono n="plus" />Agregar potrero</button></div>
    <div className="scroll"><table className="stack"><thead><tr><th>Nombre</th><th>Uso</th><th>Recurso forrajero</th><th className="n">Hectáreas</th><th className="n">Animales</th><th></th></tr></thead>
      <tbody>{potreros.map(fila)}{nuevo && fila(nuevo, potreros.length)}</tbody></table></div>
    <p className="hint">Total: {total} ha · {potreros.length} potreros</p>
    {potreros.length === 0 && !nuevo && <p className="hint">Todavía no hay potreros. Agregá al menos uno para ubicar a los animales.</p>}
  </section>
}

function FilaPotrero({ p, onGuardar, onBorrar }: { p: P; onGuardar: (p: P) => void; onBorrar: () => void }) {
  const [v, setV] = useState(p)
  const cambio = JSON.stringify(v) !== JSON.stringify(p) || !p.id
  return <tr>
    <td><input aria-label="Nombre" value={v.nombre} onChange={e => setV({ ...v, nombre: e.target.value })} /></td>
    <td><select aria-label="Uso" value={v.uso} onChange={e => setV({ ...v, uso: e.target.value })}>{USOS.map(u => <option key={u}>{u}</option>)}</select></td>
    <td><input aria-label="Recurso" value={v.recurso ?? ''} onChange={e => setV({ ...v, recurso: e.target.value })} /></td>
    <td className="n"><input aria-label="Hectáreas" type="number" min={0} step="0.5" value={v.hectareas} onChange={e => setV({ ...v, hectareas: +e.target.value })} style={{ maxWidth: 110 }} /></td>
    <td className="n">{p.animales}</td>
    <td className="n"><div className="pa" style={{ justifyContent: 'flex-end' }}>{cambio && <button className="pri" onClick={() => onGuardar(v)}>Guardar</button>}<button onClick={onBorrar}>{p.id ? 'Eliminar' : 'Cancelar'}</button></div></td>
  </tr>
}
