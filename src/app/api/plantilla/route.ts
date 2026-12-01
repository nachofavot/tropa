import { adminParaRuta } from '@/lib/rutas'
import { generarPlantilla } from '@/features/importar/plantilla'

export async function GET() {
  const c = await adminParaRuta()
  if (c instanceof Response) return c
  const buf = await generarPlantilla()
  return new Response(buf, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="tropa-planilla-historial.xlsx"' } })
}
