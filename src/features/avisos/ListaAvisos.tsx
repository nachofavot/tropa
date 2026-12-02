import Link from 'next/link'
import { Icono } from '@/components/Icono'
import type { Aviso } from './calcular'

export function ListaAvisos({ avisos, vacio = 'Todo en orden: no hay nada pendiente.' }: { avisos: Aviso[]; vacio?: string }) {
  if (!avisos.length) return <p className="hint">{vacio}</p>
  return <ul className="avisos">{avisos.map((a, i) => <li key={i}>
    <Link href={a.href}><span className={`dbox dc-${a.nivel}`}><Icono n={a.icono} /></span><span><b>{a.titulo}</b><small>{a.detalle}</small></span></Link>
  </li>)}</ul>
}
