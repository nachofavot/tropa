'use client'
import { useState } from 'react'
import type { Movimiento } from './datos'
import { formatoFecha, formatoPlata } from '@/lib/formato'
import { useCarga } from '@/features/carga/CargaContext'
import { FormMovimiento, type MovEditable } from './FormMovimiento'
import { Icono } from '@/components/Icono'

export function TablaMovimientos({ movs }: { movs: Movimiento[] }) {
  const { abrir } = useCarga()
  const [edit, setEdit] = useState<MovEditable | null>(null)
  const [lim, setLim] = useState(60)
  return <>
    <p><button className="pri" onClick={() => abrir('movimiento')}><Icono n="plus" />Nuevo movimiento</button></p>
    <div className="scroll"><table className="stack">
      <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th className="n">Monto</th><th></th></tr></thead>
      <tbody>{movs.slice(0, lim).map(m => <tr key={m.id}>
        <td>{formatoFecha(m.fecha)}</td><td>{m.concepto}{m.origen !== 'manual' && <span className="st b" style={{ marginLeft: 6 }}>{m.origen === 'gastosbot' ? 'GastosBot' : 'Planilla'}</span>}</td><td>{m.categoria}</td>
        <td className="n" style={{ fontWeight: 600, color: m.tipo === 'in' ? 'var(--in)' : 'var(--outi)' }}>{m.tipo === 'in' ? '+' : '−'} {formatoPlata(m.monto)}</td>
        <td className="n">{!m.operacionId && <button onClick={() => setEdit(m)} style={{ minHeight: 32, padding: '3px 10px' }}>Editar</button>}</td>
      </tr>)}</tbody>
    </table></div>
    {movs.length > lim && <p><button onClick={() => setLim(l => l + 60)}>Ver más ({movs.length - lim})</button></p>}
    {!movs.length && <p className="hint">Todavía no hay movimientos. Cargá uno o importá los de GastosBot en Configuración › Importar datos.</p>}
    {edit && <dialog open className="modal" aria-label="Editar movimiento"><FormMovimiento inicial={edit} cerrar={() => setEdit(null)} /></dialog>}
  </>
}
