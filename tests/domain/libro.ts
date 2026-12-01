import ExcelJS from 'exceljs'
import { generarPlantilla, HOJAS } from '../../src/features/importar/plantilla'

/** Arma un libro desde la plantilla real, reemplazando los ejemplos de todas las hojas por estas filas. */
export async function libroCon(hojas: Record<string, (string | number | Date | null)[][]>): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await generarPlantilla())
  for (const nombre of Object.keys(HOJAS)) {
    const filas = hojas[nombre] ?? []
    const ws = wb.getWorksheet(nombre)!
    // spliceRows de exceljs no borra en libros cargados: se pisan las filas y se vacían las sobrantes
    const n = ws.rowCount
    filas.forEach((f, i) => { ws.getRow(i + 2).values = f })
    for (let r = filas.length + 2; r <= n; r++) ws.getRow(r).values = []
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
