import { describe, it, expect } from 'vitest'
import { armarRodeo, stockEn, indiceDestete, paricion, descarte, reposicion, armarServicio, indicadores, simular, proyeccionEncierre, evolucionStock, statsVaca, gdp, campaniaDe, ith, type AnimalFila, type EventoR } from '../../src/domain/rodeo'

const HOY = '2026-11-30'
let n = 0
const an = (id: string, p: Partial<AnimalFila>): AnimalFila => ({ id, caravana: id, apodo: null, sexo: 'H', raza: null, nacimiento: '2015-09-01', nacimientoAprox: false, madreId: null, padreId: null, padreTexto: null, esToro: false, estado: 'activo', potreroId: null, pesoNacer: 33, origen: 'nacido', reposicion: false, ...p })
const ev = (animalId: string, tipo: EventoR['tipo'], fecha: string, datos: Record<string, unknown> = {}): EventoR => ({ id: String(++n), animalId, tipo, fecha, datos })

// toro T (padre de V1), vaca V1 (hija de T), vaca V2 vieja, crías de V1 y V2
const animales = [
  an('T', { sexo: 'M', esToro: true, nacimiento: '2012-09-01' }),
  an('T2', { sexo: 'M', esToro: true, nacimiento: '2014-09-01' }),
  an('V1', { nacimiento: '2018-09-01', padreId: 'T' }),
  an('V2', { nacimiento: '2013-09-01' }),
  an('C1', { nacimiento: '2024-09-01', madreId: 'V1', padreId: 'T2', sexo: 'M', estado: 'vendido' }),
  an('C2', { nacimiento: '2024-10-15', madreId: 'V2', padreId: 'T2', sexo: 'M', estado: 'vendido' }),
  an('C3', { nacimiento: '2025-09-03', madreId: 'V1', padreId: 'T2', sexo: 'H' }),
  an('C4', { nacimiento: '2025-10-20', madreId: 'V2', padreId: 'T2', sexo: 'H' }),
]
const eventos = [
  ev('C1', 'destete', '2025-03-01', { kg: 200 }), ev('C2', 'destete', '2025-03-01', { kg: 160 }),
  ev('C1', 'venta', '2025-05-01', { kg: 220, precio_kg: 3000 }), ev('C2', 'venta', '2025-05-01', { kg: 180, precio_kg: 3000 }),
  ev('C3', 'pesada', '2026-03-01', { kg: 190 }), ev('C3', 'pesada', '2026-06-01', { kg: 236 }),
  ev('V2', 'tacto', '2026-04-01', { prenada: false }), ev('V1', 'tacto', '2026-04-01', { prenada: true }),
]
const r = armarRodeo(animales, eventos, HOY)

describe('rodeo', () => {
  it('deduce los partos de las crías y la salida por la venta', () => {
    expect(r.porId.get('V1')!.partos).toEqual(['2024-09-01', '2025-09-03'])
    expect(r.porId.get('C1')!.salida).toBe('2025-05-01')
    expect(stockEn(r, HOY)).toMatchObject({ Vaca: 2, Toro: 2, Ternera: 0, Vaquillona: 2, total: 6 })
    expect(stockEn(r, '2025-01-01').Ternero).toBe(2)
  })
  it('calcula estadísticas por vaca y ganancia diaria', () => {
    const s = statsVaca(r, r.porId.get('V1')!)
    expect(s.partos).toBe(2); expect(s.desteteProm).toBe(200); expect(s.kgVendidos).toBe(220); expect(s.plataVendida).toBe(660000)
    expect(gdp(r.porId.get('C3')!, '2026-03-01')).toBeCloseTo(0.5, 2)
  })
  it('índice de destete: cría contra el promedio de su año y sexo', () => {
    const i = indiceDestete(r)
    expect(i.cria.get('C1')).toBeCloseTo(111.1, 1)
    expect(i.madre.get('V2')!.v).toBeCloseTo(88.9, 1)
    expect(i.padre.get('T2')!.n).toBe(2)
  })
  it('parición en tramos de 21 días desde el primer parto', () => {
    const p = paricion(r, [2024, 2025])
    expect(p.porAnio[0]).toMatchObject({ anio: 2024, n: 2, tramos: [1, 0, 1] })
  })
  it('descarte: vaca vacía y vieja con terneros livianos primero', () => {
    const d = descarte(r)
    expect(d[0].vaca.id).toBe('V2')
    expect(d[0].motivos).toEqual(expect.arrayContaining(['Vacía en el último tacto', '13 años']))
  })
  it('reposición ordena terneras sin romper con datos faltantes', () => {
    const r2 = armarRodeo(animales.map(a => ({ ...a, nacimiento: a.id === 'C4' ? '2026-09-01' : a.nacimiento })), eventos, HOY)
    expect(reposicion(r2).map(x => x.ternera.id)).toEqual(['C4'])
  })
  it('el armado de servicio no le da a V1 su propio padre', () => {
    const s = armarServicio(r, [r.porId.get('V1')!, r.porId.get('V2')!], [r.porId.get('T')!, r.porId.get('T2')!])!
    expect(s.plan.find(p => p.hembra.id === 'V1')!.toro.id).toBe('T2')
    expect(s.plan.every(p => !p.pariente)).toBe(true)
  })
  it('indicadores de la campaña y campos vacíos sin dividir por cero', () => {
    const i = indicadores(r, 2025)
    expect(i.prenez).toBe(50)
    expect(i.nacidos).toBe(2)
    const vacio = indicadores(armarRodeo([], [], HOY), 2025)
    expect(vacio.prenez).toBeNull(); expect(vacio.paricion).toBeNull()
    expect(campaniaDe('2026-03-01')).toBe(2025); expect(campaniaDe('2026-07-01')).toBe(2026)
  })
  it('evolución de stock y simulador', () => {
    const e = evolucionStock(r, 3)
    expect(e.map(x => x.mes)).toEqual(['2026-09', '2026-10', '2026-11'])
    const s = simular(100, 20, 40, { retencion: 50, prenez: 90, descarte: 15, precioKg: 3000, pesoVenta: 200, costoVaca: 100000, pesoVaca: 420 }, 2027)
    expect(s).toHaveLength(5); expect(s[0]).toMatchObject({ vacas: 100, terneros: 86, retenidas: 22, vendidos: 64, descarte: 15 })
    expect(s[1].vacas).toBe(105)
  })
  it('proyección del encierre y estrés por calor', () => {
    const p = proyeccionEncierre(10, 200, { gdp: 1, objetivo: 380, precioBalanceado: 400, precioKg: 3000 })
    expect(p.dias).toBe(180)
    expect(p.balanceado).toBeCloseTo(10 * 0.029 * 290 * 180, 5)
    expect(ith(35, 60)).toBeGreaterThan(79)
  })
})
