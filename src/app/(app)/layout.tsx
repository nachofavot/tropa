import { redirect } from 'next/navigation'
import { Sidebar, type ItemNav } from '@/components/Sidebar'
import { FabCargar } from '@/components/FabCargar'
import { getContexto } from '@/lib/sesion'
import { CargaProvider } from '@/features/carga/CargaContext'
import { CargaDialog } from '@/features/carga/CargaDialog'

const ITEMS: (ItemNav & { soloAdmin?: boolean })[] = [
  { href: '/ganaderia', label: 'Ganadería', icono: 'tag' },
  { href: '/finanzas', label: 'Finanzas', icono: 'dollar', soloAdmin: true },
  { href: '/configuracion', label: 'Configuración', icono: 'sliders', soloAdmin: true },
]

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const c = await getContexto()
  if (!c.usuario) redirect('/ingresar')
  if (!c.establecimiento) redirect('/bienvenida')
  const items = ITEMS.filter(i => !i.soloAdmin || c.rol === 'admin')
  return (
    <CargaProvider><div className="app">
      <Sidebar items={items} pie={`Establecimiento ${c.establecimiento.nombre}`} />
      <div><main id="view">{children}</main></div>
      <FabCargar />
      <CargaDialog esAdmin={c.rol === 'admin'} />
      <div id="toast" role="status" />
    </div></CargaProvider>
  )
}
