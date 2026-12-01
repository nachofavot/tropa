import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { listarMiembros } from '@/features/config/datos'
import { Usuarios } from '@/features/config/Formularios'

export default async function UsuariosPagina() {
  const c = await exigirContexto(true)
  const ms = await conUsuario(c.usuario.id, tx => listarMiembros(tx, c.establecimiento.id))
  return <Usuarios miembros={ms} yo={c.usuario.id} />
}
