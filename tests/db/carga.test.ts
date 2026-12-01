import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, agregarMiembro, sqlAdmin } from './helpers'
import { sembrarRodeo } from './semillas'
import * as C from '../../src/features/carga/datos'

let A: { admin: string; est: string }, R: Awaited<ReturnType<typeof sembrarRodeo>>, empleado: string
const HOY = '2026-11-30'
const run = <T>(fn: (tx: Parameters<Parameters<typeof como>[1]>[0]) => Promise<T>, uid = A.admin) => como(uid, fn)
const porCaravana = async (car: string) => (await run(tx => tx`select * from animales where establecimiento_id=${A.est} and caravana=${car} and borrado_en is null order by estado limit 1`))[0]

beforeAll(async () => {
  await baseLimpia()
  A = await campoConAdmin()
  empleado = await agregarMiembro(A.est, 'empleado')
  R = await run(tx => sembrarRodeo(tx, A.est))
  await run(tx => tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${A.est}, ${R.vaca}, 'servicio', '2025-11-03', ${tx.json({ toro_id: R.toro, toro_nombre: 'Don Pedro' })})`)
})
afterAll(async () => { await sqlAdmin.end() })

describe('nacimiento', () => {
  it('sin caravana genera una provisoria y toma el padre del servicio de la madre', async () => {
    const r = await run(tx => C.cargarNacimiento(tx, A.est, { madreId: R.vaca, fecha: '2026-09-10', sexo: 'M', pesoNacer: 34, tipoParto: 'Normal' }, HOY))
    expect(r).toMatchObject({ ok: true })
    const [c] = await run(tx => tx`select * from animales where caravana='P-0001'`)
    expect(c.provisoria).toBe(true)
    expect(c.padre_id).toBe(R.toro)
    expect(c.madre_id).toBe(R.vaca)
    const ev = await run(tx => tx`select tipo from eventos where (animal_id=${c.id} and tipo='nacimiento') or (animal_id=${R.vaca} and tipo='parto' and datos->>'cria_id'=${c.id})`)
    expect(ev.map(e => e.tipo).sort()).toEqual(['nacimiento', 'parto'])
  })
  it('rechaza una madre de menos de 15 meses', async () => {
    const t = await porCaravana('0326')
    expect(await run(tx => C.cargarNacimiento(tx, A.est, { madreId: t.id, fecha: '2026-11-01', sexo: 'H', pesoNacer: 30, tipoParto: 'Normal' }, HOY)))
      .toEqual({ ok: false, error: 'La madre tendría menos de 15 meses' })
  })
  it('rechaza una caravana ya usada en el rodeo', async () => {
    expect(await run(tx => C.cargarNacimiento(tx, A.est, { madreId: R.vaca, fecha: '2026-09-10', sexo: 'H', pesoNacer: 30, caravana: '0400', tipoParto: 'Normal' }, HOY)))
      .toEqual({ ok: false, error: 'La caravana 0400 ya está en uso en el rodeo' })
  })
})

describe('pesada', () => {
  it('informa la ganancia diaria desde la pesada anterior', async () => {
    const a = await porCaravana('0326')
    await run(tx => tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${A.est}, ${a.id}, 'pesada', '2026-11-01', ${tx.json({ kg: 120 })})`)
    const r = await run(tx => C.cargarPesada(tx, A.est, { animalId: a.id, fecha: '2026-11-21', kg: 144 }, HOY))
    expect(r).toEqual({ ok: true, mensaje: 'Pesada guardada: 0326 144 kg · 1,20 kg/día desde el 01/11/26' })
  })
  it('rechaza pesar un animal vendido después de su venta', async () => {
    const v = await porCaravana('0318')
    expect(await run(tx => C.cargarPesada(tx, A.est, { animalId: v.id, fecha: '2026-11-01', kg: 200 }, HOY)))
      .toEqual({ ok: false, error: 'El animal ya no está en el rodeo en esa fecha' })
  })
  it('rechaza fechas futuras', async () => {
    const a = await porCaravana('0326')
    expect(await run(tx => C.cargarPesada(tx, A.est, { animalId: a.id, fecha: '2026-12-10', kg: 200 }, HOY))).toEqual({ ok: false, error: 'La fecha no puede ser futura' })
  })
})

describe('sanidad, potrero, tacto, destete, baja', () => {
  it('vacuna a varios animales', async () => {
    const ids = [(await porCaravana('0400')).id, (await porCaravana('0401')).id]
    expect(await run(tx => C.cargarSanidad(tx, A.est, { animalIds: ids, fecha: '2026-11-20', producto: 'Aftosa', tipo: 'vacuna' }, HOY)))
      .toEqual({ ok: true, mensaje: 'Vacuna registrada en 2 animales' })
  })
  it('mueve de potrero y deja el registro con origen y destino', async () => {
    const [p2] = await run(tx => tx`insert into potreros(establecimiento_id, nombre, uso, hectareas) values (${A.est}, 'Potrero 3', 'Verdeo', 18) returning id`)
    const a = await porCaravana('0400')
    expect(await run(tx => C.moverPotrero(tx, A.est, { animalIds: [a.id], potreroId: p2.id, fecha: '2026-11-25' }, HOY))).toEqual({ ok: true, mensaje: '1 animales movidos a Potrero 3' })
    const [e] = await run(tx => tx`select datos from eventos where animal_id=${a.id} and tipo='cambio_potrero'`)
    expect(e.datos).toMatchObject({ desde: 'Potrero 1', hasta: 'Potrero 3' })
  })
  it('tacto solo en hembras', async () => {
    expect(await run(tx => C.cargarTacto(tx, A.est, { animalId: R.toro, fecha: '2026-11-20', prenada: true, condicionCorporal: 3 }, HOY))).toEqual({ ok: false, error: 'El tacto es solo para hembras' })
    expect(await run(tx => C.cargarTacto(tx, A.est, { animalId: R.vaca, fecha: '2026-11-20', prenada: false, condicionCorporal: 2.5 }, HOY))).toMatchObject({ ok: true })
  })
  it('destete con peso promedio', async () => {
    const a = await porCaravana('0326')
    expect(await run(tx => C.cargarDestete(tx, A.est, { animalIds: [a.id], fecha: '2026-11-28', kgPromedio: 185 }, HOY))).toEqual({ ok: true, mensaje: '1 terneros destetados' })
  })
  it('baja saca al animal del rodeo', async () => {
    const a = await porCaravana('0325')
    expect(await run(tx => C.cargarBaja(tx, A.est, { animalId: a.id, fecha: '2026-11-15', causa: 'Muerte por enfermedad' }, HOY))).toEqual({ ok: true, mensaje: 'Baja registrada: 0325' })
    const [x] = await run(tx => tx`select estado, potrero_id from animales where id=${a.id}`)
    expect(x).toEqual({ estado: 'baja', potrero_id: null })
  })
})

describe('compra y venta', () => {
  it('compra crea animales, la operación y el egreso', async () => {
    const r = await run(tx => C.cargarCompra(tx, A.est, { cantidad: 3, categoria: 'Vaquillona', raza: 'Angus negro', kgPromedio: 300, precioKg: 4000, primeraCaravana: '0600', potreroId: R.potrero, fecha: '2026-11-10', vendedor: 'Cabaña X' }, HOY))
    expect(r).toEqual({ ok: true, mensaje: '3 animales dados de alta (0600 a 0602)' })
    const [m] = await run(tx => tx`select monto::float from movimientos_financieros mf join categorias_fin c on c.id=mf.categoria_id where c.nombre='Compra de hacienda'`)
    expect(m.monto).toBe(3 * 300 * 4000)
  })
  it('compra rechaza una caravana en uso', async () => {
    expect(await run(tx => C.cargarCompra(tx, A.est, { cantidad: 1, categoria: 'Vaca', raza: 'Angus', kgPromedio: 400, precioKg: 3000, primeraCaravana: '0177', potreroId: R.potrero, fecha: '2026-11-10' }, HOY)))
      .toEqual({ ok: false, error: 'La caravana 0177 ya está en uso en el rodeo' })
  })
  it('venta reparte los kilos según el último peso y crea ingreso y comisión', async () => {
    const a = await porCaravana('0600'), b = await porCaravana('0601')
    await run(tx => tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${A.est}, ${a.id}, 'pesada', '2026-11-20', ${tx.json({ kg: 200 })}), (${A.est}, ${b.id}, 'pesada', '2026-11-20', ${tx.json({ kg: 300 })})`)
    const r = await run(tx => C.cargarVenta(tx, A.est, { animalIds: [a.id, b.id], fecha: '2026-11-29', kgTotal: 550, precioKg: 4000, contraparte: 'Feria', comisionPct: 4 }, HOY))
    expect(r).toMatchObject({ ok: true })
    const items = await run(tx => tx`select oi.kg::float from operacion_items oi join operaciones_hacienda o on o.id=oi.operacion_id and o.tipo='venta' join animales x on x.id=oi.animal_id order by x.caravana`)
    expect(items.map(i => i.kg)).toEqual([220, 330])
    const movs = await run(tx => tx`select c.nombre, mf.monto::float from movimientos_financieros mf join categorias_fin c on c.id=mf.categoria_id where mf.fecha='2026-11-29' order by c.nombre`)
    expect(movs).toEqual([{ nombre: 'Comisiones y guías', monto: 88000 }, { nombre: 'Venta de hacienda', monto: 2200000 }])
    const est = await run(tx => tx`select estado from animales where id in (${a.id}, ${b.id})`)
    expect(est.every(e => e.estado === 'vendido')).toBe(true)
  })
  it('un empleado no puede registrar ventas', async () => {
    const c = await porCaravana('0602')
    expect(await run(tx => C.cargarVenta(tx, A.est, { animalIds: [c.id], fecha: '2026-11-29', precioKg: 4000, comisionPct: 0 }, HOY), empleado))
      .toEqual({ ok: false, error: 'Solo un administrador puede registrar compras y ventas' })
  })
})

describe('caravana', () => {
  it('reemplaza una provisoria y guarda el historial', async () => {
    const p = await porCaravana('P-0001')
    expect(await run(tx => C.asignarCaravana(tx, A.est, { animalId: p.id, caravana: '0631', fecha: '2026-11-30' }, HOY))).toEqual({ ok: true, mensaje: 'Caravana 0631 asignada (antes P-0001)' })
    const h = await run(tx => tx`select caravana, hasta from caravanas_historial where animal_id=${p.id} order by desde, hasta nulls last`)
    expect(h.map(x => x.caravana)).toEqual(['P-0001', '0631'])
    const [x] = await run(tx => tx`select provisoria from animales where id=${p.id}`)
    expect(x.provisoria).toBe(false)
  })
})
