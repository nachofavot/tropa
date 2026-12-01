import { conUsuario } from '@/lib/db'
import { adminParaRuta } from '@/lib/rutas'
import { hoyAR } from '@/lib/hoy'
import { exportarTodo } from '@/features/exportar/excel'

export async function GET() {
  const c = await adminParaRuta()
  if (c instanceof Response) return c
  const buf = await conUsuario(c.usuario.id, tx => exportarTodo(tx, c.establecimiento.id))
  return new Response(buf, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="tropa-${hoyAR()}.xlsx"` } })
}
