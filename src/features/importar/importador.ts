import type { Tx } from '@/lib/db'
import type { PlanillaFilas } from './planilla'
import { categoriaEn } from '@/domain/categoria'
import type { Estado } from '@/domain/tipos'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : (d as string))

/**
 * Importa la planilla en dos pasadas (animales, después genealogía y eventos).
 * Idempotente: cada animal y evento lleva una clave externa estable.
 */
export async function importarPlanilla(tx: Tx, est: string, f: PlanillaFilas, hoy: string) {
  let animales = 0, eventos = 0
  const potreros = new Map((await tx`select id, nombre from potreros where establecimiento_id = ${est} and borrado_en is null`).map(r => [String(r.nombre).toLowerCase(), r.id as string]))
  const potreroId = async (n: string | null) => {
    if (!n) return null
    const k = n.toLowerCase(); if (potreros.has(k)) return potreros.get(k)!
    const [p] = await tx`insert into potreros(establecimiento_id, nombre, uso) values (${est}, ${n}, 'Cría') returning id`
    potreros.set(k, p.id); return p.id as string
  }
  // pasada 1: animales. Un animal ya cargado (por esta planilla, o a mano con la misma caravana y nacimiento) no se duplica.
  const dePlanilla = new Map<string, string>()
  for (const a of f.animales) {
    const [ya] = await tx`select id from animales where establecimiento_id = ${est} and borrado_en is null
      and (clave_externa = ${'pl:a:' + a.caravana} or (caravana = ${a.caravana} and nacimiento = ${a.nacimiento})) order by (clave_externa is not null) desc limit 1`
    if (ya) { dePlanilla.set(a.caravana, ya.id); continue }
    const [n] = await tx`insert into animales(establecimiento_id, caravana, sexo, raza, nacimiento, nacimiento_aprox, peso_nacer, es_toro, origen, estado, potrero_id, clave_externa)
      values (${est}, ${a.caravana}, ${a.sexo}, ${a.raza}, ${a.nacimiento}, ${a.aprox}, ${a.pesoNacer}, false, ${a.origen === 'comprado' ? 'comprado' : 'importado'}, ${a.estado}, ${a.estado === 'activo' ? await potreroId(a.potrero) : null}, ${'pl:a:' + a.caravana})
      returning id`
    dePlanilla.set(a.caravana, n.id); animales++
  }
  // caravana → animal: primero los de la planilla, después los activos del sistema
  const ids = new Map<string, { id: string; sexo: string; nacimiento: string; estado: Estado; madre_id: string | null; padre_id: string | null }>()
  const todos = await tx`select id, caravana, sexo, nacimiento, estado, madre_id, padre_id from animales where establecimiento_id = ${est} and borrado_en is null order by (estado = 'activo') desc`
  const fila = (r: (typeof todos)[number]) => ({ id: r.id, sexo: r.sexo, nacimiento: iso(r.nacimiento), estado: r.estado, madre_id: r.madre_id, padre_id: r.padre_id })
  const porId = new Map(todos.map(r => [r.id as string, r]))
  for (const [c, id] of dePlanilla) ids.set(c, fila(porId.get(id)!))
  for (const r of todos) if (r.caravana && !ids.has(r.caravana)) ids.set(r.caravana, fila(r))
  const ev = async (caravana: string, tipo: string, fecha: string, datos: Record<string, unknown>, clave: string) => {
    const a = ids.get(caravana); if (!a) return
    const r = await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos, clave_externa) values (${est}, ${a.id}, ${tipo}, ${fecha}, ${tx.json(datos as never)}, ${clave})
      on conflict (establecimiento_id, clave_externa) where clave_externa is not null do nothing returning id`
    if (r.length) eventos++
  }
  // pasada 2: genealogía, nacimientos y partos
  const toros = new Set<string>()
  for (const a of f.animales) {
    const yo = ids.get(a.caravana)!
    const madre = a.madre ? ids.get(a.madre) : undefined
    const padre = a.padre ? ids.get(a.padre) : undefined
    if (padre) toros.add(padre.id)
    await tx`update animales set madre_id = coalesce(madre_id, ${madre?.id ?? null}), padre_id = coalesce(padre_id, ${padre?.id ?? null}),
      padre_texto = case when ${padre ? null : a.padre}::text is not null and padre_id is null then ${padre ? null : a.padre} else padre_texto end
      where id = ${yo.id}`
    await ev(a.caravana, 'nacimiento', a.nacimiento, { kg: a.pesoNacer, madre_id: madre?.id ?? null }, `pl:nac:${a.caravana}`)
    if (madre && a.madre) await ev(a.madre, 'parto', a.nacimiento, { cria_id: yo.id, cria_caravana: a.caravana, sexo: a.sexo, kg: a.pesoNacer }, `pl:parto:${a.madre}:${a.nacimiento}`)
  }
  if (toros.size) await tx`update animales set es_toro = true where id = any(${[...toros]}) and sexo = 'M'`
  // eventos de las otras hojas
  for (const e of f.eventos) {
    if (e.hoja === 'Partos') await ev(e.caravana, 'parto', e.fecha, { cria_caravana: e.datos.cria_caravana }, `pl:parto:${e.caravana}:${e.fecha}`)
    if (e.hoja === 'Pesadas') await ev(e.caravana, 'pesada', e.fecha, e.datos, `pl:pes:${e.caravana}:${e.fecha}:${e.datos.kg}`)
    if (e.hoja === 'Ventas') { await ev(e.caravana, 'venta', e.fecha, e.datos, `pl:venta:${e.caravana}`); const a = ids.get(e.caravana); if (a) await tx`update animales set estado = 'vendido', potrero_id = null where id = ${a.id} and estado = 'activo'` }
    if (e.hoja === 'Bajas') { await ev(e.caravana, 'baja', e.fecha, e.datos, `pl:baja:${e.caravana}`); const a = ids.get(e.caravana); if (a) await tx`update animales set estado = 'baja', potrero_id = null where id = ${a.id} and estado = 'activo'` }
    if (e.hoja === 'Sanidad') {
      const datos = { producto: e.datos.producto }
      const tipo = String(e.datos.tipo)
      if (!e.categoria) { await ev(e.caravana, tipo, e.fecha, datos, `pl:san:${e.caravana}:${e.fecha}:${e.datos.producto}`); continue }
      // por categoría: los que estaban en el rodeo y eran de esa categoría en esa fecha
      const partos = new Map<string, string[]>()
      for (const p of await tx`select animal_id, fecha from eventos where establecimiento_id = ${est} and tipo = 'parto' and borrado_en is null`) partos.set(p.animal_id, [...(partos.get(p.animal_id) || []), iso(p.fecha)])
      const salidas = new Map((await tx`select animal_id, max(fecha) f from eventos where establecimiento_id = ${est} and tipo in ('venta','baja') and borrado_en is null group by animal_id`).map(r => [r.animal_id as string, iso(r.f)]))
      const esToro = new Set((await tx`select id from animales where establecimiento_id = ${est} and es_toro`).map(r => r.id))
      for (const [c, a] of ids) {
        const sal = salidas.get(a.id)
        if (a.nacimiento > e.fecha || (sal && sal <= e.fecha)) continue
        const cat = categoriaEn({ id: a.id, sexo: a.sexo as 'H' | 'M', nacimiento: a.nacimiento, madreId: a.madre_id, padreId: a.padre_id, esToro: esToro.has(a.id), estado: 'activo' }, partos.get(a.id) || [], e.fecha)
        if (cat === e.categoria) await ev(c, tipo, e.fecha, datos, `pl:san:${c}:${e.fecha}:${e.datos.producto}`)
      }
    }
  }
  void hoy
  return { animales, eventos }
}
