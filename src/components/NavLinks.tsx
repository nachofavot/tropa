'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
export function NavLinks({ base, items }: { base: string; items: string[][] }) {
  const ruta = usePathname()
  return <nav className="tabs" aria-label="Secciones">{items.map(([k, l]) => { const h = `${base}/${k}`; return <Link key={k} href={h} className="tablink" aria-current={ruta === h ? 'page' : undefined}>{l}</Link> })}</nav>
}
