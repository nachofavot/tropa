import type { Tx } from '../../src/lib/db'

/** Rodeo chico de prueba: un potrero, un toro, la vaca 0177 con 9 crías (2018–2026) y dos vaquillonas. */
export async function sembrarRodeo(tx: Tx, est: string) {
  const [p] = await tx`insert into potreros(establecimiento_id, nombre, uso, hectareas) values (${est}, 'Potrero 1', 'Cría', 50) returning id`
  const [toro] = await tx`insert into animales(establecimiento_id, caravana, apodo, sexo, nacimiento, es_toro, origen, potrero_id) values (${est}, '0090', 'Don Pedro', 'M', '2014-09-01', true, 'comprado', ${p.id}) returning id`
  const [abuela] = await tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, origen, estado) values (${est}, '0105', 'H', '2010-09-01', 'comprado', 'vendido') returning id`
  const [vaca] = await tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, madre_id, padre_id, origen, potrero_id, peso_nacer) values (${est}, '0177', 'H', '2015-08-23', ${abuela.id}, ${toro.id}, 'nacido', ${p.id}, 37) returning id`
  const crias: string[] = []
  for (let y = 2018; y <= 2026; y++) {
    const nac = `${y}-09-0${(y % 7) + 1}`
    const activa = y >= 2025
    const [c] = await tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, madre_id, padre_id, origen, potrero_id, estado, peso_nacer)
      values (${est}, ${'0' + (300 + y - 2000)}, ${y % 2 ? 'M' : 'H'}, ${nac}, ${vaca.id}, ${toro.id}, 'nacido', ${p.id}, ${activa ? 'activo' : 'vendido'}, 33) returning id`
    crias.push(c.id)
    await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${est}, ${vaca.id}, 'parto', ${nac}, ${tx.json({ cria_id: c.id, sexo: y % 2 ? 'M' : 'H', kg: 33 })})`
    await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${est}, ${c.id}, 'nacimiento', ${nac}, ${tx.json({ kg: 33, madre_id: vaca.id })})`
    if (!activa) await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${est}, ${c.id}, 'venta', ${`${y + 1}-05-14`}, ${tx.json({ kg: 250, precio_kg: 4600 })})`
  }
  for (const [car, nac] of [['0400', '2024-09-10'], ['0401', '2024-10-02']]) {
    await tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, madre_id, origen, potrero_id) values (${est}, ${car}, 'H', ${nac}, ${vaca.id}, 'nacido', ${p.id})`
  }
  return { potrero: p.id as string, toro: toro.id as string, vaca: vaca.id as string, abuela: abuela.id as string, crias }
}
