import { describe, it, expect } from 'vitest'
import { interpretar } from '../../src/domain/escrita'

describe('carga escrita', () => {
  it('entiende las frases de todos los días', () => {
    expect(interpretar(`Parió la 177 un macho de 35 kilos
pesé la 318 con 210 kg
Vacuné las terneras contra aftosa
moví los terneros al Potrero 3
murió la 205 de neumonía
gasté 45.000 en gasoil
cualquier cosa`)).toEqual([
      { tipo: 'nacimiento', madre: '0177', sexo: 'M', kg: 35 },
      { tipo: 'pesada', caravana: '0318', kg: 210 },
      { tipo: 'vacuna', quienes: { categoria: 'Ternera' }, producto: 'Aftosa' },
      { tipo: 'mover', quienes: { categoria: 'Ternero' }, potrero: 'potrero 3' },
      { tipo: 'muerte', caravana: '0205', detalle: 'neumonia' },
      { tipo: 'gasto', monto: 45000, concepto: 'Gasoil', categoria: 'Combustible' },
      { tipo: 'nada', texto: 'cualquier cosa' },
    ])
  })
  it('hembra y peso opcional', () => {
    expect(interpretar('parió la 0421 una hembra')).toEqual([{ tipo: 'nacimiento', madre: '0421', sexo: 'H', kg: null }])
  })
})
