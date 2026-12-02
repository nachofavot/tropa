'use client'
import { useMemo, useState } from 'react'

export interface Candidato { id: string; caravana: string; categoria: string; peso: number | null; potrero: string | null }

/** Lista para elegir qué animales entran al encierre: buscar, filtrar por categoría y marcar todos. */
export function ElegirAnimales({ candidatos }: { candidatos: Candidato[] }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [sel, setSel] = useState<Set<string>>(new Set())
  const cats = useMemo(() => [...new Set(candidatos.map(c => c.categoria))], [candidatos])
  const vis = candidatos.filter(c => (!cat || c.categoria === cat) && (!q || c.caravana.toLowerCase().includes(q.toLowerCase())))
  const todos = vis.length > 0 && vis.every(c => sel.has(c.id))
  const cambiar = (ids: string[], on: boolean) => setSel(s => { const n = new Set(s); ids.forEach(id => (on ? n.add(id) : n.delete(id))); return n })
  return <div className="elegir">
    {[...sel].map(id => <input key={id} type="hidden" name="animal" value={id} />)}
    <div className="fila">
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar caravana" aria-label="Buscar caravana" style={{ flex: 1, minWidth: 140 }} />
      <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Categoría"><option value="">Todas</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
    </div>
    <div className="scroll lista-el"><table className="stack"><thead><tr>
      <th style={{ width: 36 }}><input type="checkbox" checked={todos} onChange={e => cambiar(vis.map(c => c.id), e.target.checked)} aria-label="Elegir todos los que se ven" /></th>
      <th>Caravana</th><th>Categoría</th><th className="n">Último peso</th><th>Potrero</th></tr></thead><tbody>
      {vis.map(c => <tr key={c.id} onClick={() => cambiar([c.id], !sel.has(c.id))} style={{ cursor: 'pointer' }}>
        <td><input type="checkbox" checked={sel.has(c.id)} onChange={e => cambiar([c.id], e.target.checked)} onClick={e => e.stopPropagation()} aria-label={`Elegir ${c.caravana}`} /></td>
        <td><b>{c.caravana}</b></td><td>{c.categoria}</td><td className="n">{c.peso ? `${c.peso} kg` : '—'}</td><td>{c.potrero ?? '—'}</td></tr>)}
      {!vis.length && <tr><td colSpan={5} className="hint">No hay animales con ese filtro.</td></tr>}
    </tbody></table></div>
    <p className="note">{sel.size ? `${sel.size} ${sel.size === 1 ? 'elegido' : 'elegidos'}` : 'Tocá las filas para elegir'}</p>
  </div>
}
