import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, sqlAdmin } from './helpers'
import { importarMovimientos, guardarMovimiento, borrarMovimiento, listarMovimientos, resumen } from '../../src/features/finanzas/datos'

let A: { admin: string; est: string }
const items = [{ fecha: '2026-11-05', tipo: 'out' as const, categoria: 'Alimento', monto: 1250000, concepto: 'Rollos' }, { fecha: '2026-11-20', tipo: 'in' as const, categoria: 'Otros ingresos', monto: 3000000, concepto: 'Venta vaca' }]

beforeAll(async () => { await baseLimpia(); A = await campoConAdmin() })
afterAll(async () => { await sqlAdmin.end() })

describe('finanzas', () => {
  it('importar el mismo CSV dos veces no duplica', async () => {
    expect(await como(A.admin, tx => importarMovimientos(tx, A.est, items, 'gastosbot'))).toEqual({ nuevos: 2, repetidos: 0 })
    expect(await como(A.admin, tx => importarMovimientos(tx, A.est, items, 'gastosbot'))).toEqual({ nuevos: 0, repetidos: 2 })
    expect(await como(A.admin, tx => listarMovimientos(tx, A.est, {}))).toHaveLength(2)
  })
  it('guardar, editar y borrar un movimiento', async () => {
    const id = await como(A.admin, tx => guardarMovimiento(tx, A.est, { fecha: '2026-11-25', tipo: 'out', categoria: 'Combustible', concepto: 'Gasoil', monto: 200000 }))
    await como(A.admin, tx => guardarMovimiento(tx, A.est, { id, fecha: '2026-11-25', tipo: 'out', categoria: 'Combustible', concepto: 'Gasoil 300 l', monto: 250000 }))
    let l = await como(A.admin, tx => listarMovimientos(tx, A.est, { q: 'gasoil' }))
    expect(l).toMatchObject([{ concepto: 'Gasoil 300 l', monto: 250000, categoria: 'Combustible' }])
    await como(A.admin, tx => borrarMovimiento(tx, A.est, id))
    l = await como(A.admin, tx => listarMovimientos(tx, A.est, { q: 'gasoil' }))
    expect(l).toHaveLength(0)
  })
  it('resumen de 12 meses', async () => {
    expect(await como(A.admin, tx => resumen(tx, A.est, '2026-11-30'))).toEqual({ ingresos: 3000000, egresos: 1250000, resultado: 1750000 })
  })
  it('rechaza montos negativos o sin concepto', async () => {
    await expect(como(A.admin, tx => guardarMovimiento(tx, A.est, { fecha: '2026-11-25', tipo: 'out', categoria: 'Combustible', concepto: '', monto: 10 }))).rejects.toThrow('Escribí el concepto')
  })
})
