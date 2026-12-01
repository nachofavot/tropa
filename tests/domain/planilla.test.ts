import { describe, it, expect } from 'vitest'
import ExcelJS from 'exceljs'
import { generarPlantilla, HOJAS } from '@/features/importar/plantilla'
import { leerPlanilla, previsualizar } from '@/features/importar/planilla'
import { libroCon } from './libro'

const HOY = '2026-11-30'
const sinSistema = { animales: new Map<string, { id: string; estado: string }>() }

describe('plantilla', () => {
  it('tiene las 7 hojas con encabezados y 2 filas de ejemplo en cada hoja de datos', async () => {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await generarPlantilla())
    expect(wb.worksheets.map(w => w.name)).toEqual(['Instrucciones', 'Animales', 'Partos', 'Pesadas', 'Sanidad', 'Ventas', 'Bajas'])
    for (const h of Object.keys(HOJAS)) expect(wb.getWorksheet(h)!.rowCount).toBe(3)
    expect(wb.getWorksheet('Animales')!.getRow(1).values).toEqual([undefined, ...HOJAS.Animales])
  })
  it('las columnas de lista tienen validación', async () => {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await generarPlantilla())
    const v = wb.getWorksheet('Animales')!.getCell('B2').dataValidation
    expect(v.type).toBe('list')
  })
})

describe('leer y previsualizar', () => {
  it('cría antes que su madre en la planilla igual se vincula', async () => {
    const buf = await libroCon({ Animales: [
      ['0500', 'H', 'Angus', '10/09/2020', 'NO', '0177', 'Don Pedro', 33, 'nacido', 'activo', 'Potrero 1'],
      ['0177', 'H', 'Angus', '23/08/2015', 'NO', '', '', 37, 'nacido', 'activo', 'Potrero 1'],
    ] })
    const l = await leerPlanilla(buf)
    expect(l.errores).toEqual([])
    const p = previsualizar(l.filas, sinSistema, HOY)
    expect(p.errores).toEqual([])
    expect(p.nuevos.animales).toBe(2)
  })
  it('madre inexistente da error con hoja y fila', async () => {
    const buf = await libroCon({ Animales: [['0500', 'H', 'Angus', '10/09/2020', 'NO', '', '', 33, 'nacido', 'activo', ''], ['0501', 'H', 'Angus', '10/09/2021', 'NO', '0999', '', 33, 'nacido', 'activo', '']] })
    const p = previsualizar((await leerPlanilla(buf)).filas, sinSistema, HOY)
    expect(p.errores).toContainEqual({ hoja: 'Animales', fila: 3, mensaje: 'La madre 0999 no existe en la planilla ni en el sistema' })
  })
  it('fecha imposible da error', async () => {
    const l = await leerPlanilla(await libroCon({ Animales: [['0500', 'H', 'Angus', '31/02/2015', 'NO', '', '', 33, 'nacido', 'activo', '']] }))
    expect(l.errores).toContainEqual({ hoja: 'Animales', fila: 2, mensaje: 'Fecha inválida' })
  })
  it('caravana activa repetida da error con las dos filas', async () => {
    const r = (c: string) => [c, 'H', 'Angus', '10/09/2019', 'NO', '', '', 33, 'nacido', 'activo', '']
    const buf = await libroCon({ Animales: [r('0100'), r('0200'), r('0452'), r('0300'), r('0400'), r('0600'), r('0700'), r('0452')] })
    const p = previsualizar((await leerPlanilla(buf)).filas, sinSistema, HOY)
    expect(p.errores).toContainEqual({ hoja: 'Animales', fila: 9, mensaje: 'Caravana 0452 repetida entre animales activos (filas 4 y 9)' })
  })
  it('caravana activa que ya existe en el sistema con otro animal es error', async () => {
    const buf = await libroCon({ Animales: [['0452', 'H', 'Angus', '10/09/2019', 'NO', '', '', 33, 'nacido', 'activo', '']] })
    const sis = { animales: new Map([['0452', { id: 'x', estado: 'activo', clave: null as string | null }]]) }
    const p = previsualizar((await leerPlanilla(buf)).filas, sis, HOY)
    expect(p.errores).toContainEqual({ hoja: 'Animales', fila: 2, mensaje: 'La caravana 0452 ya está en el rodeo y no vino de esta planilla' })
  })
  it('evento antes del nacimiento es error', async () => {
    const buf = await libroCon({ Animales: [['0500', 'H', 'Angus', '10/09/2020', 'NO', '', '', 33, 'nacido', 'activo', '']], Pesadas: [['0500', '01/01/2020', 150]] })
    const p = previsualizar((await leerPlanilla(buf)).filas, sinSistema, HOY)
    expect(p.errores).toContainEqual({ hoja: 'Pesadas', fila: 2, mensaje: 'La fecha es anterior al nacimiento del animal' })
  })
})
