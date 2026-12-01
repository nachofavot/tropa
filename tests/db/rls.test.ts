import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, agregarMiembro, sqlAdmin } from './helpers'

let A: { admin: string; est: string }, B: { admin: string; est: string }, empleado: string

async function insertAnimal(uid: string, est: string, caravana: string, estado = 'activo') {
  return como(uid, tx => tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento, origen, estado)
    values(${est}, ${caravana}, 'H', '2020-09-01', 'nacido', ${estado}) returning id`)
}
async function insertMov(uid: string, est: string, concepto: string, clave: string | null = null) {
  return como(uid, async tx => {
    const [c] = await tx`select id from categorias_fin where establecimiento_id=${est} and nombre='Alimento'`
    return tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto, origen, clave_externa)
      values(${est}, '2026-11-05', 'out', ${c.id}, ${concepto}, 1000, 'manual', ${clave}) returning id`
  })
}

beforeAll(async () => {
  await baseLimpia()
  A = await campoConAdmin('La Esperanza')
  B = await campoConAdmin('El Ombú')
  empleado = await agregarMiembro(A.est, 'empleado')
  await insertMov(A.admin, A.est, 'Rollos')
  await insertMov(B.admin, B.est, 'Maíz')
})
afterAll(async () => { await sqlAdmin.end() })

describe('RLS y reglas del núcleo', () => {
  it('empleado no ve movimientos', async () => {
    const r = await como(empleado, tx => tx`select * from movimientos_financieros`)
    expect(r).toHaveLength(0)
  })

  it('admin ve sus movimientos y no los de otro campo', async () => {
    const r = await como(A.admin, tx => tx`select concepto from movimientos_financieros`)
    expect(r).toHaveLength(1)
    expect(r[0].concepto).toBe('Rollos')
  })

  it('empleado ve y carga animales de su campo', async () => {
    await insertAnimal(empleado, A.est, '0100')
    const r = await como(empleado, tx => tx`select caravana from animales`)
    expect(r.map(x => x.caravana)).toContain('0100')
  })

  it('caravana activa repetida falla', async () => {
    await insertAnimal(A.admin, A.est, '0452')
    await expect(insertAnimal(A.admin, A.est, '0452')).rejects.toThrow(/animales_caravana_activa/)
  })

  it('caravana de animal vendido se puede reusar', async () => {
    await insertAnimal(A.admin, A.est, '0777', 'vendido')
    await expect(insertAnimal(A.admin, A.est, '0777')).resolves.toHaveLength(1)
  })

  it('la misma caravana en otro campo no choca', async () => {
    await expect(insertAnimal(B.admin, B.est, '0452')).resolves.toHaveLength(1)
  })

  it('update de animal deja fila en auditoria con antes y despues', async () => {
    const [a] = await insertAnimal(A.admin, A.est, '0500')
    await como(A.admin, tx => tx`update animales set apodo='La Colorada' where id=${a.id}`)
    const r = await como(A.admin, tx => tx`select accion, antes->>'apodo' as antes, despues->>'apodo' as despues from auditoria where fila_id=${a.id} and accion='UPDATE'`)
    expect(r).toEqual([{ accion: 'UPDATE', antes: null, despues: 'La Colorada' }])
  })

  it('clave_externa repetida en el mismo campo falla', async () => {
    await insertMov(A.admin, A.est, 'Importado', 'gb-1')
    await expect(insertMov(A.admin, A.est, 'Importado', 'gb-1')).rejects.toThrow(/movimientos_clave_externa/)
  })

  it('crear un campo crea las categorías de plata', async () => {
    const r = await como(B.admin, tx => tx`select nombre, tipo from categorias_fin order by nombre`)
    expect(r.map(x => x.nombre)).toEqual(expect.arrayContaining(['Alimento', 'Sanidad', 'Compra de hacienda', 'Venta de hacienda', 'Otros ingresos']))
  })

  it('un usuario sin membresía no ve el campo', async () => {
    const extraño = (await campoConAdmin('Otro')).admin
    const r = await como(extraño, tx => tx`select nombre from establecimientos`)
    expect(r.map(x => x.nombre)).toEqual(['Otro'])
  })
})
