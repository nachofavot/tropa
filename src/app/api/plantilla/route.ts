import { exigirContexto } from '@/lib/sesion'
import { generarPlantilla } from '@/features/importar/plantilla'

export async function GET() {
  await exigirContexto(true)
  const buf = await generarPlantilla()
  return new Response(buf, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="tropa-planilla-historial.xlsx"' } })
}
