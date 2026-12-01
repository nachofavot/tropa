import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, sqlAdmin } from './helpers'
import { sembrarRodeo } from './semillas'
import { listarAnimales, fichaAnimal } from '../../src/features/animales/consultas'
import { guardarPotrero, borrarPotrero } from '../../src/features/potreros/datos'

let A: { admin: string; est: string }, R: Awaited<ReturnType<typeof sembrarRodeo>>
const HOY = '2026-11-30'

beforeAll(async () => {
  await baseLimpia()
  A = await campoConAdmin()
  R = await como(A.admin, tx => sembrarRodeo(tx, A.est))
})
afterAll(async () => { await sqlAdmin.end() })

describe('consultas de animales', () => {
  it('filtra por categoría Vaca y ordena por caravana', async () => {
    const r = await como(A.admin, tx => listarAnimales(tx, A.est, { categoria: 'Vaca', estado: 'activo' }, HOY))
    expect(r.map(x => x.caravana)).toEqual(['0177'])
    expect(r[0].categoria).toBe('Vaca')
  })
  it('lista activos con categoría calculada y potrero', async () => {
    const r = await como(A.admin, tx => listarAnimales(tx, A.est, { estado: 'activo' }, HOY))
    const porCar = Object.fromEntries(r.map(x => [x.caravana, x]))
    expect(porCar['0090'].categoria).toBe('Toro')
    expect(porCar['0400'].categoria).toBe('Vaquillona')
    expect(porCar['0326'].categoria).toBe('Ternera')
    expect(porCar['0177'].potrero).toBe('Potrero 1')
    expect(porCar['0400'].madreCaravana).toBe('0177')
  })
  it('busca por caravana de la madre', async () => {
    const r = await como(A.admin, tx => listarAnimales(tx, A.est, { q: '0177', estado: '' }, HOY))
    expect(r.length).toBe(1 + 9 + 2)
  })
  it('la ficha de una vaca con 9 crías las trae de la más nueva a la más vieja', async () => {
    const f = await como(A.admin, tx => fichaAnimal(tx, A.est, R.vaca, HOY))
    expect(f!.crias[0].caravana).toBe('0326')
    const fechas = f!.crias.map(c => c.nacimiento)
    expect(fechas).toEqual([...fechas].sort().reverse())
    expect(f!.crias.length).toBe(11)
    expect(f!.crias[0].nacimiento >= f!.crias[1].nacimiento).toBe(true)
    expect(f!.animal.categoria).toBe('Vaca')
    expect(f!.ancestros.madre?.caravana).toBe('0105')
    expect(f!.ancestros.padre?.apodo).toBe('Don Pedro')
    expect(f!.eventos.filter(e => e.tipo === 'parto')).toHaveLength(9)
  })
  it('las crías vendidas muestran su estado y fecha de salida', async () => {
    const f = await como(A.admin, tx => fichaAnimal(tx, A.est, R.vaca, HOY))
    const c2018 = f!.crias.find(c => c.caravana === '0318')!
    expect(c2018.estado).toBe('vendido')
    expect(c2018.salida).toBe('2019-05-14')
  })
})

describe('potreros', () => {
  it('no se puede borrar un potrero con hacienda', async () => {
    await expect(como(A.admin, tx => borrarPotrero(tx, A.est, R.potrero))).rejects.toThrow('Ese potrero tiene hacienda: primero mové los animales')
  })
  it('se crea y se borra un potrero vacío', async () => {
    const id = await como(A.admin, tx => guardarPotrero(tx, A.est, { nombre: 'Potrero 9', uso: 'Descanso', recurso: 'Campo natural', hectareas: 12 }))
    await como(A.admin, tx => borrarPotrero(tx, A.est, id))
    const r = await como(A.admin, tx => tx`select borrado_en from potreros where id=${id}`)
    expect(r[0].borrado_en).not.toBeNull()
  })
})
