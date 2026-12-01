import { describe, it, expect } from 'vitest'
import { edadTexto, gananciaDiaria, validarFechaEvento } from '@/domain/fechas'
import type { AnimalBase } from '@/domain/tipos'

const a = (o: Partial<AnimalBase>): AnimalBase => ({ id: 'x', sexo: 'H', nacimiento: '2020-09-01', madreId: null, padreId: null, esToro: false, estado: 'activo', ...o })
const HOY = '2026-11-30'

describe('fechas', () => {
  it('edad en meses y en años', () => {
    expect(edadTexto('2026-03-30', HOY)).toBe('8 meses')
    expect(edadTexto('2015-08-23', HOY)).toBe('11 años')
  })
  it('ganancia diaria', () => expect(gananciaDiaria(185, '2026-03-05', 250, '2026-05-14')).toBeCloseTo(0.93, 2))
  it('no se aceptan fechas futuras', () => expect(validarFechaEvento('pesada', '2026-12-10', a({}), HOY)).toBe('La fecha no puede ser futura'))
  it('no antes del nacimiento', () => expect(validarFechaEvento('pesada', '2019-01-01', a({ nacimiento: '2020-01-01' }), HOY)).toBe('La fecha es anterior al nacimiento del animal'))
  it('no después de la venta', () => expect(validarFechaEvento('pesada', '2026-06-01', a({ estado: 'vendido', salida: '2026-05-14' }), HOY)).toBe('El animal ya no está en el rodeo en esa fecha'))
  it('madre de menos de 15 meses', () => expect(validarFechaEvento('nacimiento', '2026-09-01', a({ nacimiento: '2026-09-01' }), HOY, { madre: a({ nacimiento: '2026-01-10' }) })).toBe('La madre tendría menos de 15 meses'))
  it('una fecha válida devuelve null', () => expect(validarFechaEvento('pesada', '2026-06-01', a({}), HOY)).toBeNull())
})
