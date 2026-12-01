import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { baseLimpia, como, campoConAdmin, agregarMiembro, sqlAdmin } from './helpers'
import { cambiarMiembro, listarMiembros, listarActividad } from '../../src/features/config/datos'

beforeAll(async () => { await baseLimpia() })
afterAll(async () => { await sqlAdmin.end() })

describe('usuarios y actividad', () => {
  it('no deja el campo sin administradores', async () => {
    const A = await campoConAdmin()
    const [yo] = await como(A.admin, tx => listarMiembros(tx, A.est))
    expect(await como(A.admin, tx => cambiarMiembro(tx, A.est, yo.id, { rol: 'empleado' }))).toEqual({ ok: false, error: 'Tiene que quedar al menos un administrador' })
    expect(await como(A.admin, tx => cambiarMiembro(tx, A.est, yo.id, { quitar: true }))).toEqual({ ok: false, error: 'Tiene que quedar al menos un administrador' })
  })
  it('cambia el rol y quita a un empleado', async () => {
    const A = await campoConAdmin()
    const e = await agregarMiembro(A.est, 'empleado')
    const m = (await como(A.admin, tx => listarMiembros(tx, A.est))).find(x => x.usuarioId === e)!
    expect(await como(A.admin, tx => cambiarMiembro(tx, A.est, m.id, { rol: 'admin' }))).toEqual({ ok: true })
    expect(await como(A.admin, tx => cambiarMiembro(tx, A.est, m.id, { quitar: true }))).toEqual({ ok: true })
    expect(await como(A.admin, tx => listarMiembros(tx, A.est))).toHaveLength(1)
  })
  it('la actividad se lee como frases', async () => {
    const A = await campoConAdmin()
    await como(A.admin, async tx => {
      const [a] = await tx`insert into animales(establecimiento_id, caravana, sexo, nacimiento) values (${A.est}, '0631', 'M', '2025-09-01') returning id`
      await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos) values (${A.est}, ${a.id}, 'pesada', '2026-11-01', ${tx.json({ kg: 200 })})`
    })
    const xs = await como(A.admin, tx => listarActividad(tx, A.est))
    expect(xs.map(x => x.texto)).toEqual(expect.arrayContaining(['cargó una pesada en 0631', 'cargó el animal 0631']))
  })
})
