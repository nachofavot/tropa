import ExcelJS from 'exceljs'

export const HOJAS = {
  Animales: ['caravana', 'sexo', 'raza', 'nacimiento', 'nacimiento_aproximado', 'madre_caravana', 'padre_caravana_o_nombre', 'peso_nacer', 'origen', 'estado', 'potrero'],
  Partos: ['madre_caravana', 'fecha', 'cria_caravana'],
  Pesadas: ['caravana', 'fecha', 'kg'],
  Sanidad: ['caravana_o_categoria', 'fecha', 'producto', 'tipo'],
  Ventas: ['caravana', 'fecha', 'kg', 'precio_kg', 'comprador', 'dte'],
  Bajas: ['caravana', 'fecha', 'causa'],
} as const
export type Hoja = keyof typeof HOJAS

const EJEMPLOS: Record<Hoja, (string | number)[][]> = {
  Animales: [['0177', 'H', 'Angus negro', '23/08/2015', 'NO', '0105', 'Don Pedro', 37, 'nacido', 'activo', 'Potrero 1'], ['0090', 'M', 'Angus negro', '01/09/2012', 'SI', '', '', '', 'comprado', 'activo', 'Potrero 6']],
  Partos: [['0177', '05/09/2018', '0318'], ['0177', '28/08/2019', '0351']],
  Pesadas: [['0318', '05/03/2019', 195], ['0318', '14/05/2019', 211]],
  Sanidad: [['0177', '16/10/2018', 'Aftosa', 'vacuna'], ['Ternera', '15/01/2019', 'Brucelosis', 'vacuna']],
  Ventas: [['0318', '14/05/2019', 211, 80, 'Feria', ''], ['0351', '22/05/2025', 472, 2664, 'Frigorífico', '2025-01234']],
  Bajas: [['0105', '01/06/2019', 'Muerte por enfermedad'], ['0204', '12/11/2020', 'Robo']],
}
const LISTAS: Partial<Record<Hoja, Record<string, string[]>>> = {
  Animales: { sexo: ['H', 'M'], nacimiento_aproximado: ['SI', 'NO'], origen: ['nacido', 'comprado'], estado: ['activo', 'vendido', 'baja'] },
  Sanidad: { tipo: ['vacuna', 'tratamiento', 'antiparasitario'] },
  Bajas: { causa: ['Muerte por enfermedad', 'Muerte por accidente', 'Muerte en el parto', 'Muerte sin causa conocida', 'Robo', 'Extravío'] },
}
const INSTRUCCIONES = [
  'Planilla para cargar el historial del campo en Tropa',
  '',
  '1. Una fila por animal en la hoja Animales. La caravana identifica a cada animal y no se puede repetir.',
  '2. Fechas como DD/MM/AAAA (por ejemplo 23/08/2015). Si no sabés el día exacto, poné una fecha aproximada y SI en nacimiento_aproximado.',
  '3. madre_caravana: la caravana de la madre. Puede estar más arriba o más abajo en la planilla, o ya estar cargada en el sistema.',
  '4. padre_caravana_o_nombre: la caravana del toro si está en la planilla, o su nombre si no (por ejemplo "Don Pedro").',
  '5. Partos: opcional. Cada cría con madre ya genera el parto solo. Usala para partos de crías que no estén en la hoja Animales.',
  '6. Sanidad: en caravana_o_categoria podés poner una caravana o una categoría (Vaca, Vaquillona, Ternera, Ternero, Toro) y se aplica a todos los de esa categoría en esa fecha.',
  '7. Ventas y Bajas: el animal tiene que estar en la hoja Animales o en el sistema.',
  '8. Borrá las filas de ejemplo antes de importar. Podés importar la misma planilla varias veces: lo que ya está no se duplica.',
]

export async function generarPlantilla(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Tropa'
  const ins = wb.addWorksheet('Instrucciones')
  ins.getColumn(1).width = 120
  INSTRUCCIONES.forEach((t, i) => { const c = ins.getCell(`A${i + 1}`); c.value = t; if (i === 0) c.font = { bold: true, size: 14 } })
  for (const [h, cols] of Object.entries(HOJAS) as [Hoja, readonly string[]][]) {
    const ws = wb.addWorksheet(h, { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.addRow([...cols])
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3D5A2E' } }
    cols.forEach((c, i) => { ws.getColumn(i + 1).width = Math.max(14, c.length + 4) })
    EJEMPLOS[h].forEach(f => ws.addRow(f))
    for (const [col, vals] of Object.entries(LISTAS[h] || {})) {
      const letra = String.fromCharCode(65 + cols.indexOf(col))
      ;(ws as unknown as { dataValidations: { add(r: string, v: ExcelJS.DataValidation): void } }).dataValidations.add(`${letra}2:${letra}3000`, { type: 'list', allowBlank: true, formulae: [`"${vals.join(',')}"`], showErrorMessage: true, errorTitle: 'Valor no válido', error: `Elegí: ${vals.join(', ')}` })
    }
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
