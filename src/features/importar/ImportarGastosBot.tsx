'use client'
import { useState, useTransition } from 'react'
import { previsualizarGastosBot, importarGastosBot } from '@/features/finanzas/acciones'
import { formatoFecha, formatoPlata } from '@/lib/formato'
import { useCarga } from '@/features/carga/CargaContext'
import { Icono } from '@/components/Icono'
import type { MovimientoNuevo } from './gastosbot'

export function ImportarGastosBot() {
  const [texto, setTexto] = useState('')
  const [prev, setPrev] = useState<{ items: MovimientoNuevo[] } | { error: string } | null>(null)
  const [pend, start] = useTransition()
  const { avisar } = useCarga()
  const leer = (f?: File) => { if (!f) return; f.text().then(t => { setTexto(t); start(async () => setPrev(await previsualizarGastosBot(t))) }) }
  const importar = () => start(async () => { const r = await importarGastosBot(texto); avisar(r.ok ? r.mensaje : r.error); if (r.ok) { setPrev(null); setTexto('') } })
  return <section className="card">
    <h2>Gastos de GastosBot</h2>
    <p className="hint" style={{ margin: '-6px 0 12px' }}>Exportá el CSV desde el bot y subilo acá. Reconoce columnas como fecha, tipo, categoría, monto y descripción. Si lo subís dos veces, no se duplica nada.</p>
    <label className="btn" style={{ width: 'max-content' }}><Icono n="down" />Elegir archivo CSV<input type="file" accept=".csv,text/csv" hidden onChange={e => leer(e.target.files?.[0])} aria-label="Archivo CSV de GastosBot" /></label>
    {pend && <p className="hint">Leyendo…</p>}
    {prev && 'error' in prev && <p className="warn" role="alert">{prev.error}</p>}
    {prev && 'items' in prev && <>
      <p style={{ margin: '12px 0 6px' }}><b>{prev.items.length} movimientos</b> listos para importar · {prev.items.filter(x => x.tipo === 'in').length} ingresos y {prev.items.filter(x => x.tipo === 'out').length} egresos</p>
      <div className="scroll"><table className="stack"><thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th className="n">Monto</th></tr></thead>
        <tbody>{prev.items.slice(0, 8).map((x, i) => <tr key={i}><td>{formatoFecha(x.fecha)}</td><td>{x.concepto}</td><td>{x.categoria}</td><td className="n">{x.tipo === 'in' ? '+' : '−'} {formatoPlata(x.monto)}</td></tr>)}</tbody></table></div>
      {prev.items.length > 8 && <p className="note">y {prev.items.length - 8} más</p>}
      <p><button className="pri" onClick={importar} disabled={pend || !prev.items.length}>Importar {prev.items.length} movimientos</button></p>
    </>}
  </section>
}
