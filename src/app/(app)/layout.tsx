import { redirect } from 'next/navigation'
import { Sidebar, type ItemNav } from '@/components/Sidebar'
import { FabCargar } from '@/components/FabCargar'
import { getContexto } from '@/lib/sesion'
import { CargaProvider } from '@/features/carga/CargaContext'
import { CargaDialog } from '@/features/carga/CargaDialog'
import type { Modulo } from '@/domain/config'
import { Imprimir } from '@/components/Imprimir'
import { NavProgreso } from '@/components/NavProgreso'
import { Suspense } from 'react'

const ITEMS: (ItemNav & { soloAdmin?: boolean; modulo?: Modulo })[] = [
  { href: '/inicio', label: 'Inicio', icono: 'home' },
  { href: '/potreros', label: 'Potreros', icono: 'map', modulo: 'potreros' },
  { href: '/ganaderia', label: 'Ganadería', icono: 'tag' },
  { href: '/reproduccion', label: 'Reproducción', icono: 'heart', modulo: 'reproduccion' },
  { href: '/sanidad', label: 'Sanidad', icono: 'syringe', modulo: 'sanidad' },
  { href: '/engorde', label: 'Engorde', icono: 'box', modulo: 'engorde' },
  { href: '/manga', label: 'Manga', icono: 'gauge', modulo: 'manga' },
  { href: '/finanzas', label: 'Finanzas', icono: 'dollar', soloAdmin: true },
  { href: '/maquinaria', label: 'Maquinaria', icono: 'tool', modulo: 'maquinaria' },
  { href: '/reportes', label: 'Reportes', icono: 'chart', soloAdmin: true, modulo: 'reportes' },
  { href: '/avisos', label: 'Avisos', icono: 'bell' },
  { href: '/configuracion', label: 'Configuración', icono: 'sliders', soloAdmin: true },
]

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const c = await getContexto()
  if (!c.usuario) redirect('/ingresar')
  if (!c.establecimiento) redirect('/bienvenida')
  const mod = c.establecimiento.config.modulos
  const items = ITEMS.filter(i => (!i.soloAdmin || c.rol === 'admin') && (!i.modulo || mod[i.modulo]))
  return (
    <CargaProvider><div className="app">
      <Sidebar items={items} pie={`Establecimiento ${c.establecimiento.nombre}`} />
      <div><main id="view">{children}</main></div>
      <FabCargar />
      <CargaDialog esAdmin={c.rol === 'admin'} />
      <div id="toast" role="status" />
      <Imprimir />
      <Suspense><NavProgreso /></Suspense>
    </div></CargaProvider>
  )
}
