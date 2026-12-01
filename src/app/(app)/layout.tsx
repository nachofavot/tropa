import { Sidebar, type ItemNav } from '@/components/Sidebar'
import { FabCargar } from '@/components/FabCargar'

const ITEMS: ItemNav[] = [
  { href: '/ganaderia', label: 'Ganadería', icono: 'tag' },
  { href: '/finanzas', label: 'Finanzas', icono: 'dollar' },
  { href: '/configuracion', label: 'Configuración', icono: 'sliders' },
]

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <Sidebar items={ITEMS} pie="Tropa" />
      <div><main id="view">{children}</main></div>
      <FabCargar />
      <div id="toast" role="status" />
    </div>
  )
}
