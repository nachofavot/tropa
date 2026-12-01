import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import ExcelJS from 'exceljs'
import { baseLimpia, como, campoConAdmin, sqlAdmin } from './helpers'
import { sembrarRodeo } from './semillas'
import { leerPlanilla, previsualizar } from '../../src/features/importar/planilla'
import { importarPlanilla } from '../../src/features/importar/importador'
import { exportarTodo } from '../../src/features/exportar/excel'
import { libroCon } from '../domain/libro'

const HOY = '2026-11-30'
const sinSistema = { animales: new Map() }
const conteos = (est: string, u: string) => como(u, tx => tx`select
  (select count(*)::int from animales where establecimiento_id = ${est}) a,
  (select count(*)::int from eventos where establecimiento_id = ${est}) e,
  (select count(*)::int from animales where establecimiento_id = ${est} and madre_id is not null) m`)

beforeAll(async () => { await baseLimpia() })
afterAll(async () => { await sqlAdmin.end() })

describe('exportar', () => {
  it('exportar e importar en un campo vacío deja los mismos conteos', async () => {
    const A = await campoConAdmin(), B = await campoConAdmin()
    const origen = await leerPlanilla(await libroCon({
      Animales: [
        ['0318', 'M', 'Angus', '05/09/2018', 'NO', '0177', 'Don Pedro', 31, 'nacido', 'vendido', ''],
        ['0400', 'H', 'Angus', '10/09/2020', 'NO', '0177', '0090', 33, 'nacido', 'activo', 'Potrero 1'],
        ['0177', 'H', 'Angus negro', '23/08/2015', 'NO', '0105', '0090', 37, 'nacido', 'activo', 'Potrero 1'],
        ['0090', 'M', 'Angus', '01/09/2012', 'SI', '', '', null, 'comprado', 'activo', 'Potrero 6'],
        ['0105', 'H', 'Angus', '01/09/2010', 'SI', '', '', null, 'comprado', 'baja', ''],
      ],
      Partos: [['0177', '01/09/2017', '']],
      Pesadas: [['0400', '05/03/2021', 182], ['0400', '05/09/2021', 240]],
      Sanidad: [['Vaca', '16/10/2026', 'Aftosa', 'vacuna'], ['0400', '01/02/2021', 'Ivermectina', 'antiparasitario']],
      Ventas: [['0318', '14/05/2019', 211, 80, 'Feria', '']],
      Bajas: [['0105', '01/06/2019', 'Muerte por enfermedad']],
    }))
    await como(A.admin, tx => importarPlanilla(tx, A.est, origen.filas, HOY))
    const buf = await como(A.admin, tx => exportarTodo(tx, A.est))
    const l = await leerPlanilla(buf)
    expect(l.errores).toEqual([])
    expect(previsualizar(l.filas, sinSistema, HOY).errores).toEqual([])
    await como(B.admin, tx => importarPlanilla(tx, B.est, l.filas, HOY))
    expect(await conteos(B.est, B.admin)).toEqual(await conteos(A.est, A.admin))
  })
  it('un rodeo cargado a mano se exporta sin errores y con Potreros y Movimientos', async () => {
    const A = await campoConAdmin()
    await como(A.admin, tx => sembrarRodeo(tx, A.est))
    await como(A.admin, async tx => { const [c] = await tx`select id from categorias_fin where establecimiento_id = ${A.est} and nombre = 'Alimento'`; await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto) values (${A.est}, '2026-11-05', 'out', ${c.id}, 'Rollos', 1250000)` })
    const buf = await como(A.admin, tx => exportarTodo(tx, A.est))
    const l = await leerPlanilla(buf)
    expect(l.errores).toEqual([])
    expect(previsualizar(l.filas, sinSistema, HOY).errores).toEqual([])
    expect(l.filas.animales).toHaveLength(14)
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf)
    expect(wb.getWorksheet('Potreros')!.getRow(2).getCell(1).value).toBe('Potrero 1')
    expect(wb.getWorksheet('Movimientos')!.getRow(2).values).toContain('Rollos')
  })
})
