import { Icono } from './Icono'
export function Kpi({ label, value, sub, tono, icono, sufijo }: { label: string; value: string; sub?: string; tono?: 't1' | 't2' | 't3' | 't4'; icono?: string; sufijo?: string }) {
  return (
    <div className={'k ' + (tono || '')}>
      <div className="kl">{label}{icono && <i><Icono n={icono} /></i>}</div>
      <b>{value}{sufijo && <small>{sufijo}</small>}</b>
      {sub && <div className="ks">{sub}</div>}
    </div>
  )
}
