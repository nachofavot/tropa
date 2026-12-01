import { exigirContexto } from '@/lib/sesion'
import { FormEstablecimiento } from '@/features/config/Formularios'

export default async function Establecimiento() {
  const c = await exigirContexto(true)
  return <FormEstablecimiento e={c.establecimiento} />
}
