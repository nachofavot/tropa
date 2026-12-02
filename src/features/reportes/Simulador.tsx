'use client'
import { useState } from 'react'
import { simular, type SupuestosSim } from '@/domain/rodeo'
import { formatoNumero, formatoPlata } from '@/lib/formato'

const CAMPOS: [keyof SupuestosSim, string, number, number, number, string][] = [
  ['retencion', 'Terneras que retenés', 0, 80, 5, '%'], ['prenez', 'Preñez esperada', 60, 98, 1, '%'], ['descarte', 'Descarte anual de vacas', 0, 30, 1, '%'],
  ['pesoVenta', 'Peso de venta del ternero', 150, 400, 5, 'kg'], ['pesoVaca', 'Peso de la vaca de descarte', 350, 550, 10, 'kg'],
]

/** Simulador a 5 años: se recalcula al mover cada supuesto. */
export function Simulador({ vacas, vaquillonas, terneras, inicial, desde }: { vacas: number; vaquillonas: number; terneras: number; inicial: SupuestosSim; desde: number }) {
  const [o, setO] = useState(inicial)
  const filas = simular(vacas, vaquillonas, terneras, o, desde)
  const max = Math.max(1, ...filas.map(f => Math.abs(f.resultado)))
  return <div className="g21">
    <section className="card"><h2>Supuestos</h2><div className="sim">
      {CAMPOS.map(([k, l, mn, mx, st, u]) => <label key={k}><span>{l}<b>{formatoNumero(o[k])} {u}</b></span><input type="range" min={mn} max={mx} step={st} value={o[k]} onChange={e => setO({ ...o, [k]: Number(e.target.value) })} /></label>)}
      <label><span>Precio del kilo de ternero</span><input inputMode="decimal" value={o.precioKg || ''} onChange={e => setO({ ...o, precioKg: Number(e.target.value.replace(/\./g, '').replace(',', '.')) || 0 })} /></label>
      <label><span>Costo por vaca por año</span><input inputMode="decimal" value={o.costoVaca || ''} onChange={e => setO({ ...o, costoVaca: Number(e.target.value.replace(/\./g, '').replace(',', '.')) || 0 })} /></label>
    </div></section>
    <section className="card"><div className="ch"><h2>Resultado por año</h2><span>en pesos de hoy</span></div>
      <div className="barras-h">{filas.map(f => <div key={f.anio}><span>{f.anio}</span><i style={{ width: `${(Math.abs(f.resultado) / max) * 100}%`, background: f.resultado >= 0 ? 'var(--c1)' : 'var(--red)' }} /><b>{formatoPlata(f.resultado)}</b></div>)}</div>
      <p>En {filas[4].anio} tendrías <b>{filas[4].vacas} vacas</b> (hoy {vacas}) y venderías <b>{filas[4].vendidos} terneros</b>.</p>
      <div className="scroll"><table className="stack"><thead><tr><th>Año</th><th className="n">Vacas</th><th className="n">Terneros</th><th className="n">Retenidas</th><th className="n">Vendidos</th><th className="n">Descarte</th><th className="n">Ingresos</th><th className="n">Costos</th></tr></thead><tbody>
        {filas.map(f => <tr key={f.anio}><td>{f.anio}</td><td className="n">{f.vacas}</td><td className="n">{f.terneros}</td><td className="n">{f.retenidas}</td><td className="n">{f.vendidos}</td><td className="n">{f.descarte}</td><td className="n">{formatoPlata(f.ingresos)}</td><td className="n">{formatoPlata(f.costos)}</td></tr>)}
      </tbody></table></div>
      <p className="note">Modelo simplificado: las terneras retenidas entran como vacas a los dos años. Sirve para comparar estrategias, no como pronóstico exacto.</p>
    </section>
  </div>
}
