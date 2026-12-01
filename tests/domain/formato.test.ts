import { describe, it, expect } from 'vitest'
import { formatoFecha, formatoPlata, formatoKg } from '@/lib/formato'

describe('formato es-AR', () => {
  it('fecha corta y larga', () => {
    expect(formatoFecha('2026-03-05')).toBe('05/03/26')
    expect(formatoFecha('2026-03-05', true)).toBe('05/03/2026')
  })
  it('plata con símbolo separado por espacio de no corte', () => {
    expect(formatoPlata(1234567)).toBe('$ 1.234.567')
  })
  it('kilos redondeados', () => {
    expect(formatoKg(185.4)).toBe('185 kg')
  })
})
