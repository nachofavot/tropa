'use client'
import { crearCatalogo } from '@/features/catalogo/acciones'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { FilaAnimal } from './consultas'
import { formatoFecha, formatoKg } from '@/lib/formato'
import { edadTexto } from '@/domain/fechas'
import { Icono } from '@/components/Icono'
import { useCarga } from '@/features/carga/CargaContext'

export const EstadoPill = ({ a }: { a: Pick<FilaAnimal, 'estado' | 'salida'> }) =>
  a.estado === 'activo' ? <span className="st">En el rodeo</span>
    : a.estado === 'vendido' ? <span className="st v">Vendido {a.salida?.slice(0, 4)}</span>
    : <span className="st m">Baja {a.salida?.slice(0, 4)}</span>

export function TablaAnimales({ filas, hoy, esAdmin = false }: { filas: FilaAnimal[]; hoy: string; esAdmin?: boolean }) {
  const router = useRouter()
  const { abrir, avisar } = useCarga()
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [lim, setLim] = useState(80)
  const activos = filas.filter(a => a.estado === 'activo')
  const toggle = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const todos = activos.length > 0 && activos.every(a => sel.has(a.id))
  const ids = [...sel]
  return (
    <>
      {sel.size > 0 && (
        <div className="bulk">
          <b>{sel.size} marcados</b>
          <button onClick={() => abrir('potrero', ids)}><Icono n="map" />Mover</button>
          <button onClick={() => abrir('sanidad', ids)}><Icono n="shield" />Vacunar o tratar</button>
          <button onClick={() => abrir('venta', ids)}><Icono n="dollar" />Vender</button>
          {esAdmin && <button onClick={async () => { const t = prompt('Título del catálogo (lo ve el comprador)', 'Hacienda en venta'); if (t == null) return; const r = await crearCatalogo(ids, t, null); if (r.ok) { const url = `${location.origin}/catalogo/${r.token}`; try { await navigator.clipboard.writeText(url) } catch { /* sin portapapeles */ } avisar('Catálogo creado: el enlace quedó copiado') } else avisar(r.error) }}><Icono n="link" />Armar catálogo</button>}
          <button onClick={() => setSel(new Set())}>Desmarcar</button>
        </div>
      )}
      <p className="note">{filas.length} animales · marcá varios para moverlos, vacunarlos o venderlos juntos</p>
      <div className="scroll"><table className="stack">
        <thead><tr>
          <th><input type="checkbox" aria-label="Marcar todos" checked={todos} onChange={() => setSel(todos ? new Set() : new Set(activos.map(a => a.id)))} style={{ minHeight: 0, width: 18, height: 18 }} /></th>
          <th>Caravana</th><th>Categoría</th><th>Raza</th><th>Nacimiento</th><th className="n">Último peso</th><th>Madre</th><th>Padre</th><th>Potrero</th><th>Estado</th>
        </tr></thead>
        <tbody>
          {filas.slice(0, lim).map(a => (
            <tr key={a.id} className="click" data-caravana={a.caravana ?? ''} onClick={e => { if (!(e.target as HTMLElement).closest('a,input,button')) router.push(`/animal/${a.id}`) }}>
              <td>{a.estado === 'activo' && <input type="checkbox" aria-label={`Marcar ${a.caravana ?? 'animal'}`} checked={sel.has(a.id)} onChange={() => toggle(a.id)} style={{ minHeight: 0, width: 18, height: 18 }} />}</td>
              <td><Link className="tag" href={`/animal/${a.id}`}>{a.caravana ?? 'Sin caravana'}</Link>{a.apodo ? ` ${a.apodo}` : ''}{a.provisoria && <span className="st o"> provisoria</span>}</td>
              <td>{a.categoria}</td>
              <td>{a.raza ?? '—'}</td>
              <td>{formatoFecha(a.nacimiento)}{a.estado === 'activo' ? ` · ${edadTexto(a.nacimiento, hoy)}` : ''}</td>
              <td className="n">{a.ultimoPeso != null ? formatoKg(a.ultimoPeso) : '—'}</td>
              <td>{a.madreId ? <Link href={`/animal/${a.madreId}`}>{a.madreCaravana}</Link> : '—'}</td>
              <td>{a.padreId ? <Link href={`/animal/${a.padreId}`}>{a.padreNombre}</Link> : a.padreNombre ?? '—'}</td>
              <td>{a.potrero ?? '—'}</td>
              <td><EstadoPill a={a} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {filas.length > lim && <p><button onClick={() => setLim(l => l + 80)}>Ver más ({filas.length - lim})</button></p>}
      {filas.length === 0 && <p className="hint">No hay animales con esos filtros. Cargá uno con el botón Cargar o importá tu planilla en Configuración.</p>}
    </>
  )
}
