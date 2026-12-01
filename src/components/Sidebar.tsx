'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Icono } from './Icono'
import { Logo } from './Logo'
import { BotonTema } from './Tema'
import { salir } from '@/features/cuenta/acciones'

export type ItemNav = { href: string; label: string; icono: string }

export function Sidebar({ items, pie }: { items: ItemNav[]; pie: string }) {
  const ruta = usePathname()
  const [abierto, setAbierto] = useState(false)
  const activo = (h: string) => ruta === h || ruta.startsWith(h + '/') || (h === '/ganaderia' && ruta.startsWith('/animal/'))
  const actual = items.find(i => activo(i.href))
  return (
    <>
      <aside id="side" className={abierto ? 'open' : ''} aria-label="Menú principal">
        <Logo />
        <nav className="nav">
          {items.map(i => (
            <Link key={i.href} href={i.href} className={activo(i.href) ? 'on' : ''} onClick={() => setAbierto(false)}>
              <Icono n={i.icono} />{i.label}
            </Link>
          ))}
        </nav>
        <BotonTema />
        <form action={salir}><button className="salir" style={{ width: '100%' }}>Salir</button></form>
        <div className="side-foot">{pie}</div>
      </aside>
      <div className={'scrim' + (abierto ? ' open' : '')} onClick={() => setAbierto(false)} />
      <div className="mtop">
        <button aria-label="Abrir menú" onClick={() => setAbierto(true)}><Icono n="menu" /></button>
        <b>Tropa</b><span className="note">{actual ? '· ' + actual.label : ''}</span>
      </div>
    </>
  )
}
