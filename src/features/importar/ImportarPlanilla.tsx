'use client'
import { useRef, useState, useTransition } from 'react'
import { previsualizarPlanilla, importarPlanillaAccion } from './acciones'
import { useCarga } from '@/features/carga/CargaContext'
import { Icono } from '@/components/Icono'
import type { Previa } from './planilla'

export function ImportarPlanilla() {
  const [prev, setPrev] = useState<Previa | { error: string } | null>(null)
  const arch = useRef<File | null>(null)
  const [pend, start] = useTransition()
  const { avisar } = useCarga()
  const fd = () => { const f = new FormData(); if (arch.current) f.set('archivo', arch.current); return f }
  const leer = (f?: File) => { if (!f) return; arch.current = f; start(async () => setPrev(await previsualizarPlanilla(fd()))) }
  const importar = () => start(async () => { const r = await importarPlanillaAccion(fd()); avisar(r.ok ? r.mensaje : r.error); if (r.ok) { setPrev(null); arch.current = null } })
  const bloqueada = !!prev && 'errores' in prev && prev.errores.length > 0
  return <section className="card">
    <h2>Historial en planilla</h2>
    <p className="hint" style={{ margin: '-6px 0 12px' }}>Para pasar los registros en papel. Bajá la planilla modelo, completala en Excel (podés hacerlo de a poco) y subila. Antes de importar te mostramos qué se va a cargar y qué hay que corregir.</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <a className="btn" href="/api/plantilla" download><Icono n="down" />Bajar planilla modelo</a>
      <label className="btn"><Icono n="file" />Subir planilla completa<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={e => { leer(e.target.files?.[0]); e.target.value = '' }} aria-label="Planilla completa" /></label>
    </div>
    {pend && <p className="hint">Revisando la planilla…</p>}
    {prev && 'error' in prev && <p className="warn" role="alert">{prev.error}</p>}
    {prev && 'nuevos' in prev && <>
      <p style={{ margin: '12px 0 6px' }}><b>{prev.nuevos.animales} animales nuevos</b> y <b>{prev.nuevos.eventos} eventos</b>{prev.actualizados ? ` · ${prev.actualizados} ya estaban cargados` : ''}</p>
      {prev.errores.length > 0 && <>
        <p className="warn" role="alert">Hay {prev.errores.length} {prev.errores.length === 1 ? 'error' : 'errores'} para corregir antes de importar:</p>
        <div className="scroll"><table className="stack"><thead><tr><th>Hoja</th><th className="n">Fila</th><th>Qué pasa</th></tr></thead>
          <tbody>{prev.errores.slice(0, 50).map((x, i) => <tr key={i}><td>{x.hoja}</td><td className="n">{x.fila}</td><td>{x.mensaje}</td></tr>)}</tbody></table></div>
        {prev.errores.length > 50 && <p className="note">y {prev.errores.length - 50} más</p>}
      </>}
      {prev.avisos.length > 0 && <>
        <p className="hint">Para revisar (no impide importar):</p>
        <ul className="note">{prev.avisos.slice(0, 20).map((x, i) => <li key={i}>{x.hoja}, fila {x.fila}: {x.mensaje}</li>)}</ul>
      </>}
      <p><button className="pri" onClick={importar} disabled={pend || bloqueada}>Importar</button></p>
    </>}
  </section>
}
