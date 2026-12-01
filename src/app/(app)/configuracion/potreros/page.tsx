import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { listarPotreros } from '@/features/potreros/datos'
import { EditorPotreros } from '@/features/potreros/EditorPotreros'

export default async function Potreros() {
  const c = await exigirContexto(true)
  const ps = await conUsuario(c.usuario.id, tx => listarPotreros(tx, c.establecimiento.id))
  return <EditorPotreros potreros={ps.map(p => ({ id: p.id, nombre: p.nombre, uso: p.uso, recurso: p.recurso, hectareas: p.hectareas, orden: p.orden, animales: p.animales }))} />
}
