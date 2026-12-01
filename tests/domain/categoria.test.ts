import { describe, it, expect } from 'vitest'
import { categoriaEn } from '@/domain/categoria'
import type { AnimalBase } from '@/domain/tipos'

const a = (o: Partial<AnimalBase>): AnimalBase => ({ id: 'x', sexo: 'H', nacimiento: '2016-09-01', madreId: null, padreId: null, esToro: false, estado: 'activo', ...o })

describe('categoriaEn', () => {
  it('toro', () => expect(categoriaEn(a({ sexo: 'M', esToro: true }), [], '2026-11-30')).toBe('Toro'))
  it('macho no toro es ternero', () => expect(categoriaEn(a({ sexo: 'M', madreId: 'm' }), [], '2026-11-30')).toBe('Ternero'))
  it('hembra con parto anterior es vaca', () => expect(categoriaEn(a({ madreId: 'm' }), ['2018-09-01'], '2026-11-30')).toBe('Vaca'))
  it('antes de su primer parto era vaquillona', () => expect(categoriaEn(a({ madreId: 'm' }), ['2018-09-01'], '2018-02-01')).toBe('Vaquillona'))
  it('hembra de menos de un año es ternera', () => expect(categoriaEn(a({ nacimiento: '2026-08-20', madreId: 'm' }), [], '2026-11-30')).toBe('Ternera'))
  it('comprada sin madre registrada y de más de 900 días es vaca', () => expect(categoriaEn(a({ nacimiento: '2010-09-01' }), [], '2013-07-01')).toBe('Vaca'))
})
