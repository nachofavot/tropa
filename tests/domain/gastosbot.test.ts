import { describe, it, expect } from 'vitest'
import { parseGastosBot, claveMovimiento } from '@/features/importar/gastosbot'

const cats = ['Alimento', 'Sanidad', 'Combustible', 'Otros', 'Venta de hacienda', 'Otros ingresos']

describe('parseGastosBot', () => {
  it('lee punto y coma, fecha DD/MM/AAAA y montos con formato argentino', () => {
    const r = parseGastosBot('fecha;tipo;categoria;monto;descripcion\n05/11/2026;egreso;Alimento;"1.250.000,00";Rollos', cats)
    expect(r).toEqual({ items: [{ fecha: '2026-11-05', tipo: 'out', categoria: 'Alimento', monto: 1250000, concepto: 'Rollos' }] })
  })
  it('lee coma, fecha AAAA-MM-DD, encabezados en inglés e ingresos', () => {
    const r = parseGastosBot('date,type,category,amount,description\n2026-11-20,income,Venta,3000000,Venta vaca\n2026-11-21,expense,Combustible,180000.5,Gasoil', cats)
    expect(r).toEqual({ items: [
      { fecha: '2026-11-20', tipo: 'in', categoria: 'Otros ingresos', monto: 3000000, concepto: 'Venta vaca' },
      { fecha: '2026-11-21', tipo: 'out', categoria: 'Combustible', monto: 180000.5, concepto: 'Gasoil' },
    ] })
  })
  it('categoría desconocida de gasto va a Otros, sin distinguir mayúsculas', () => {
    const r = parseGastosBot('fecha;monto;categoria;concepto\n01/10/2026;5000;alimento;x\n02/10/2026;7000;Fletes;y', cats)
    expect(r).toMatchObject({ items: [{ categoria: 'Alimento' }, { categoria: 'Otros' }] })
  })
  it('sin columnas de fecha y monto da error', () => expect(parseGastosBot('a,b\n1,2', cats)).toEqual({ error: 'No encontré las columnas de fecha y monto.' }))
  it('salta filas sin fecha válida o sin monto', () => {
    const r = parseGastosBot('fecha;monto\n31/02/2026;100\n01/03/2026;\n02/03/2026;50', cats)
    expect(r).toMatchObject({ items: [{ fecha: '2026-03-02', monto: 50 }] })
  })
  it('la clave es estable para la misma fila', () => {
    const m = { fecha: '2026-11-05', tipo: 'out' as const, categoria: 'Alimento', monto: 1250000, concepto: 'Rollos' }
    expect(claveMovimiento(m)).toBe(claveMovimiento({ ...m }))
    expect(claveMovimiento(m)).not.toBe(claveMovimiento({ ...m, monto: 1 }))
  })
})
