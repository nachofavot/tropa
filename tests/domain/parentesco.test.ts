import { describe, it, expect } from 'vitest'
import { parentesco, ancestros } from '@/domain/parentesco'
import type { AnimalBase } from '@/domain/tipos'

const mk = (id: string, madreId: string | null, padreId: string | null, sexo: 'H' | 'M' = 'H', esToro = false): AnimalBase =>
  ({ id, sexo, nacimiento: '2020-01-01', madreId, padreId, esToro, estado: 'activo' })
const R: Record<string, AnimalBase> = {
  bravo: mk('bravo', null, null, 'M', true),
  patron: mk('patron', null, null, 'M', true),
  vaca1: mk('vaca1', null, null), vaca2: mk('vaca2', null, null), abuela: mk('abuela', null, null),
  lucero: mk('lucero', 'vaca1', 'bravo', 'M', true),
  hijaDeLucero: mk('hijaDeLucero', 'vaca2', 'lucero'),
  hijaDeBravo: mk('hijaDeBravo', 'vaca2', 'bravo'),
  hermanaMaterna: mk('hermanaMaterna', 'vaca1', null),
  nieta: mk('nieta', 'hijaDeBravo', null),
  sinRelacion: mk('sinRelacion', 'abuela', null),
}
const get = (id: string) => R[id]

describe('parentesco', () => {
  it('el toro es su padre', () => expect(parentesco(R.hijaDeLucero, R.lucero, get)).toBe('el toro es su padre'))
  it('el toro es su abuelo', () => expect(parentesco(R.nieta, R.bravo, get)).toBe('el toro es su abuelo'))
  it('es la madre del toro', () => expect(parentesco(R.vaca1, R.lucero, get)).toBe('es la madre del toro'))
  it('medio hermanos por madre', () => expect(parentesco(R.hermanaMaterna, R.lucero, get)).toBe('son medio hermanos por madre'))
  it('medio hermanos por padre', () => expect(parentesco(R.hijaDeBravo, R.lucero, get)).toBe('son medio hermanos por padre'))
  it('sin relación', () => expect(parentesco(R.sinRelacion, R.patron, get)).toBeNull())
  it('ancestros a 2 niveles con su generación', () => {
    const m = ancestros('nieta', get)
    expect(m.get('nieta')).toBe(0); expect(m.get('hijaDeBravo')).toBe(1); expect(m.get('bravo')).toBe(2); expect(m.has('patron')).toBe(false)
  })
})
