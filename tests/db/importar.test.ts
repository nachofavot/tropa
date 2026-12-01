import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, sqlAdmin } from './helpers'
import { leerPlanilla } from '../../src/features/importar/planilla'
import { importarPlanilla } from '../../src/features/importar/importador'
import { libroCon } from '../domain/libro'

let A: { admin: string; est: string }
const HOY = '2026-11-30'

beforeAll(async () => { await baseLimpia(); A = await campoConAdmin() })
afterAll(async () => { await sqlAdmin.end() })

async function libro() {
  return leerPlanilla(await libroCon({
    Animales: [
      ['0318', 'M', 'Angus', '05/09/2018', 'NO', '0177', 'Don Pedro', 31, 'nacido', 'vendido', ''],
      ['0400', 'H', 'Angus', '10/09/2020', 'NO', '0177', '0090', 33, 'nacido', 'activo', 'Potrero 1'],
      ['0177', 'H', 'Angus negro', '23/08/2015', 'NO', '0105', '0090', 37, 'nacido', 'activo', 'Potrero 1'],
      ['0090', 'M', 'Angus', '01/09/2012', 'SI', '', '', null, 'comprado', 'activo', 'Potrero 6'],
      ['0105', 'H', 'Angus', '01/09/2010', 'SI', '', '', null, 'comprado', 'baja', ''],
    ],
    Pesadas: [['0400', '05/03/2021', 182]],
    Sanidad: [['Vaca', '16/10/2026', 'Aftosa', 'vacuna']],
    Ventas: [['0318', '14/05/2019', 211, 80, 'Feria', '']],
    Bajas: [['0105', '01/06/2019', 'Muerte por enfermedad']],
  }))
}

describe('importar planilla', () => {
  it('crea animales, resuelve madre y padre sin importar el orden, y crea los eventos', async () => {
    const filas = (await libro()).filas
    const r = await como(A.admin, tx => importarPlanilla(tx, A.est, filas, HOY))
    expect(r.animales).toBe(5)
    const [c] = await como(A.admin, tx => tx`select a.caravana, m.caravana as madre, p.caravana as padre from animales a join animales m on m.id=a.madre_id join animales p on p.id=a.padre_id where a.caravana='0400'`)
    expect(c).toEqual({ caravana: '0400', madre: '0177', padre: '0090' })
    const [d] = await como(A.admin, tx => tx`select padre_texto, estado from animales where caravana='0318'`)
    expect(d).toEqual({ padre_texto: 'Don Pedro', estado: 'vendido' })
    const partos = await como(A.admin, tx => tx`select e.fecha from eventos e join animales a on a.id=e.animal_id where a.caravana='0177' and e.tipo='parto'`)
    expect(partos).toHaveLength(2)
    const [v] = await como(A.admin, tx => tx`select count(*)::int n from eventos e join animales a on a.id=e.animal_id where e.tipo='vacuna' and a.caravana='0177'`)
    expect(v.n).toBe(1)
    const [b] = await como(A.admin, tx => tx`select estado from animales where caravana='0105'`)
    expect(b.estado).toBe('baja')
  })
  it('importar la misma planilla dos veces no duplica', async () => {
    const antes = await como(A.admin, tx => tx`select (select count(*)::int from animales) a, (select count(*)::int from eventos) e`)
    const filas = (await libro()).filas
    const r = await como(A.admin, tx => importarPlanilla(tx, A.est, filas, HOY))
    expect(r).toMatchObject({ animales: 0, eventos: 0 })
    const despues = await como(A.admin, tx => tx`select (select count(*)::int from animales) a, (select count(*)::int from eventos) e`)
    expect(despues).toEqual(antes)
  })
})

describe('planilla con animales ya cargados a mano', () => {
  it('un animal que ya está (misma caravana y nacimiento) no se duplica; otra fecha es otro animal', async () => {
    const B = await campoConAdmin()
    await como(B.admin, tx => tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, estado) values (${B.est}, '0105', 'H', '2010-09-01', 'vendido')`)
    const misma = await leerPlanilla(await libroCon({ Animales: [['0105', 'H', 'Angus', '01/09/2010', 'SI', '', '', null, 'comprado', 'vendido', '']], Pesadas: [['0105', '01/03/2011', 300]] }))
    expect((await como(B.admin, tx => importarPlanilla(tx, B.est, misma.filas, HOY))).animales).toBe(0)
    const otra = await leerPlanilla(await libroCon({ Animales: [['0105', 'H', 'Angus', '01/09/2016', 'NO', '', '', null, 'nacido', 'baja', '']], Pesadas: [['0105', '01/03/2017', 280]] }))
    expect((await como(B.admin, tx => importarPlanilla(tx, B.est, otra.filas, HOY))).animales).toBe(1)
    const pes = await como(B.admin, tx => tx`select to_char(a.nacimiento, 'YYYY') y from eventos e join animales a on a.id = e.animal_id where e.tipo = 'pesada' and a.establecimiento_id = ${B.est} order by 1`)
    expect(pes.map(x => x.y)).toEqual(['2010', '2016'])
    const xs = await como(B.admin, tx => tx`select to_char(nacimiento, 'YYYY') y from animales where establecimiento_id = ${B.est} and caravana = '0105' order by 1`)
    expect(xs.map(x => x.y)).toEqual(['2010', '2016'])
  })
})
