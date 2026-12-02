import { NavLinks } from '@/components/NavLinks'
import { exigirContexto } from '@/lib/sesion'
import { redirect } from 'next/navigation'

const SECCIONES = [['establecimiento', 'Establecimiento'], ['potreros', 'Potreros'], ['usuarios', 'Usuarios'], ['precios', 'Precios y objetivos'], ['avisos', 'Avisos y módulos'], ['importar', 'Importar datos'], ['exportar', 'Exportar y respaldo'], ['actividad', 'Actividad']]

export default async function ConfigLayout({ children }: { children: React.ReactNode }) {
  const c = await exigirContexto()
  if (c.rol !== 'admin') redirect('/inicio')
  return (
    <>
      <div className="ph"><div><h1>Configuración</h1><p>Todos los datos del sistema se pueden editar desde acá</p></div></div>
      <NavLinks base="/configuracion" items={SECCIONES} />
      {children}
    </>
  )
}
