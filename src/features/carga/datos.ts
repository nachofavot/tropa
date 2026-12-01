import type { Tx } from '@/lib/db'
import { validarFechaEvento, gananciaDiaria, diasEntre } from '@/domain/fechas'
import { categoriaEn } from '@/domain/categoria'
import type { AnimalBase, Categoria, TipoEvento } from '@/domain/tipos'
import { formatoFecha, formatoNumero } from '@/lib/formato'

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string }
const ok = (mensaje: string): Resultado => ({ ok: true, mensaje })
const mal = (error: string): Resultado => ({ ok: false, error })
const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : (d as string))

interface FilaA { id: string; caravana: string | null; sexo: 'H' | 'M'; nacimiento: string; madre_id: string | null; padre_id: string | null; es_toro: boolean; estado: 'activo' | 'vendido' | 'baja'; raza: string | null; potrero_id: string | null; salida: string | null; apodo: string | null }

async function animales(tx: Tx, est: string, ids: string[]): Promise<FilaA[]> {
  if (!ids.length) return []
  const r = await tx`select a.id, a.caravana, a.sexo, a.nacimiento, a.madre_id, a.padre_id, a.es_toro, a.estado, a.raza, a.potrero_id, a.apodo,
      (select max(e.fecha) from eventos e where e.animal_id = a.id and e.tipo in ('venta','baja') and e.borrado_en is null) as salida
    from animales a where a.establecimiento_id = ${est} and a.id = any(${ids}) and a.borrado_en is null`
  return r.map(x => ({ ...(x as unknown as FilaA), nacimiento: iso(x.nacimiento), salida: x.salida ? iso(x.salida) : null }))
}
const base = (a: FilaA): AnimalBase => ({ id: a.id, sexo: a.sexo, nacimiento: a.nacimiento, madreId: a.madre_id, padreId: a.padre_id, esToro: a.es_toro, estado: a.estado, salida: a.salida })
const nombre = (a: FilaA) => a.caravana ?? 'sin caravana'

async function caravanaEnUso(tx: Tx, est: string, caravana: string, excepto?: string) {
  const r = await tx`select 1 from animales where establecimiento_id = ${est} and caravana = ${caravana} and estado = 'activo' and borrado_en is null ${excepto ? tx`and id <> ${excepto}` : tx``}`
  return r.length > 0
}
async function evento(tx: Tx, est: string, animalId: string, tipo: TipoEvento, fecha: string, datos: Record<string, unknown>, operacionId: string | null = null) {
  await tx`insert into eventos(establecimiento_id, animal_id, tipo, fecha, datos, operacion_id) values (${est}, ${animalId}, ${tipo}, ${fecha}, ${tx.json(datos as never)}, ${operacionId})`
}
async function ultimoPeso(tx: Tx, animalId: string, antesDe?: string): Promise<{ fecha: string; kg: number } | null> {
  const [r] = await tx`select fecha, (datos->>'kg')::float as kg from eventos where animal_id = ${animalId} and borrado_en is null and datos ? 'kg'
    and tipo in ('pesada','destete','nacimiento','compra') ${antesDe ? tx`and fecha < ${antesDe}` : tx``} order by fecha desc, creado_en desc limit 1`
  return r ? { fecha: iso(r.fecha), kg: r.kg } : null
}
async function partos(tx: Tx, animalId: string) {
  return (await tx`select fecha from eventos where animal_id = ${animalId} and tipo = 'parto' and borrado_en is null`).map(r => iso(r.fecha))
}
async function validarTodos(tx: Tx, est: string, ids: string[], tipo: TipoEvento, fecha: string, hoy: string): Promise<{ as: FilaA[] } | { error: string }> {
  const as = await animales(tx, est, ids)
  if (!as.length || as.length !== ids.length) return { error: 'No se encontraron los animales' }
  for (const a of as) {
    const e = validarFechaEvento(tipo, fecha, base(a), hoy)
    if (e) return { error: as.length > 1 ? `${nombre(a)}: ${e}` : e }
    if (a.estado !== 'activo' && !a.salida) return { error: `${nombre(a)} ya no está en el rodeo` }
  }
  return { as }
}
async function categoriaId(tx: Tx, est: string, nombre: string) {
  const [c] = await tx`select id from categorias_fin where establecimiento_id = ${est} and nombre = ${nombre} and borrado_en is null`
  if (c) return c.id as string
  const [n] = await tx`insert into categorias_fin(establecimiento_id, nombre, tipo) values (${est}, ${nombre}, ${nombre.startsWith('Venta') ? 'in' : 'out'}) returning id`
  return n.id as string
}
async function siguienteProvisoria(tx: Tx, est: string) {
  const [r] = await tx`select coalesce(max(substring(caravana from 3)::int), 0) + 1 as n from animales where establecimiento_id = ${est} and caravana ~ '^P-[0-9]+$'`
  return 'P-' + String(r.n).padStart(4, '0')
}
const SOLO_ADMIN = 'Solo un administrador puede registrar compras y ventas'
async function esAdmin(tx: Tx, est: string) { const [r] = await tx`select es_admin(${est}) as a`; return r.a as boolean }

// ───────────── cargas ─────────────

export interface Nacimiento { madreId: string; fecha: string; sexo: 'H' | 'M'; pesoNacer: number; caravana?: string; padreId?: string; tipoParto: 'Normal' | 'Asistido' | 'Cesárea'; obs?: string }
export async function cargarNacimiento(tx: Tx, est: string, n: Nacimiento, hoy: string): Promise<Resultado> {
  const [m] = await animales(tx, est, [n.madreId])
  if (!m || m.sexo !== 'H' || m.es_toro) return mal('La madre tiene que ser una hembra del rodeo')
  const cria: AnimalBase = { id: 'nueva', sexo: n.sexo, nacimiento: n.fecha, madreId: m.id, padreId: null, esToro: false, estado: 'activo' }
  const e = validarFechaEvento('nacimiento', n.fecha, cria, hoy, { madre: base(m) })
  if (e) return mal(e)
  if (!(n.pesoNacer > 5 && n.pesoNacer < 90)) return mal('El peso al nacer tiene que estar entre 5 y 90 kg')
  const car = n.caravana?.trim()
  if (car && await caravanaEnUso(tx, est, car)) return mal(`La caravana ${car} ya está en uso en el rodeo`)
  let padre = n.padreId || null
  if (!padre) {
    const [s] = await tx`select datos->>'toro_id' as t from eventos where animal_id = ${m.id} and tipo = 'servicio' and fecha <= ${n.fecha} and borrado_en is null order by fecha desc limit 1`
    padre = s?.t ?? null
  }
  const caravana = car || await siguienteProvisoria(tx, est)
  const [c] = await tx`insert into animales(establecimiento_id, caravana, provisoria, sexo, raza, nacimiento, madre_id, padre_id, peso_nacer, origen, potrero_id)
    values (${est}, ${caravana}, ${!car}, ${n.sexo}, ${m.raza}, ${n.fecha}, ${m.id}, ${padre}, ${n.pesoNacer}, 'nacido', ${m.potrero_id}) returning id`
  await evento(tx, est, c.id, 'nacimiento', n.fecha, { kg: n.pesoNacer, madre_id: m.id, tipo_parto: n.tipoParto })
  await evento(tx, est, m.id, 'parto', n.fecha, { cria_id: c.id, cria_caravana: caravana, sexo: n.sexo, kg: n.pesoNacer, tipo_parto: n.tipoParto, obs: n.obs || null })
  return ok(`Nacimiento cargado: ${caravana}, ${n.sexo === 'M' ? 'hijo' : 'hija'} de ${nombre(m)}`)
}

export async function cargarPesada(tx: Tx, est: string, p: { animalId: string; fecha: string; kg: number }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, [p.animalId], 'pesada', p.fecha, hoy)
  if ('error' in v) return mal(v.error)
  if (!(p.kg > 5 && p.kg < 1500)) return mal('El peso tiene que estar entre 5 y 1500 kg')
  const prev = await ultimoPeso(tx, p.animalId, p.fecha)
  await evento(tx, est, p.animalId, 'pesada', p.fecha, { kg: p.kg })
  const gdp = prev ? ` · ${formatoNumero(gananciaDiaria(prev.kg, prev.fecha, p.kg, p.fecha), 2)} kg/día desde el ${formatoFecha(prev.fecha)}` : ''
  return ok(`Pesada guardada: ${nombre(v.as[0])} ${formatoNumero(p.kg)} kg${gdp}`)
}

export async function cargarSanidad(tx: Tx, est: string, s: { animalIds: string[]; fecha: string; producto: string; tipo: 'vacuna' | 'tratamiento' | 'antiparasitario'; dosis?: string }, hoy: string): Promise<Resultado> {
  if (!s.producto.trim()) return mal('Falta el producto')
  const v = await validarTodos(tx, est, s.animalIds, s.tipo, s.fecha, hoy)
  if ('error' in v) return mal(v.error)
  for (const a of v.as) await evento(tx, est, a.id, s.tipo, s.fecha, { producto: s.producto.trim(), dosis: s.dosis || null })
  const t = { vacuna: 'Vacuna registrada', tratamiento: 'Tratamiento registrado', antiparasitario: 'Antiparasitario registrado' }[s.tipo]
  return ok(`${t} en ${v.as.length} animales`)
}

export async function moverPotrero(tx: Tx, est: string, m: { animalIds: string[]; potreroId: string; fecha: string }, hoy: string): Promise<Resultado> {
  const [p] = await tx`select id, nombre from potreros where id = ${m.potreroId} and establecimiento_id = ${est} and borrado_en is null`
  if (!p) return mal('Elegí un potrero')
  const v = await validarTodos(tx, est, m.animalIds, 'cambio_potrero', m.fecha, hoy)
  if ('error' in v) return mal(v.error)
  const nombres = new Map((await tx`select id, nombre from potreros where establecimiento_id = ${est}`).map(r => [r.id, r.nombre]))
  let n = 0
  for (const a of v.as) {
    if (a.potrero_id === p.id) continue
    await evento(tx, est, a.id, 'cambio_potrero', m.fecha, { desde: a.potrero_id ? nombres.get(a.potrero_id) : null, hasta: p.nombre, potrero_id: p.id })
    await tx`update animales set potrero_id = ${p.id} where id = ${a.id}`
    n++
  }
  return ok(`${n} animales movidos a ${p.nombre}`)
}

export async function cargarTacto(tx: Tx, est: string, t: { animalId: string; fecha: string; prenada: boolean; condicionCorporal?: number }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, [t.animalId], 'tacto', t.fecha, hoy)
  if ('error' in v) return mal(v.error)
  const a = v.as[0]
  if (a.sexo !== 'H') return mal('El tacto es solo para hembras')
  await evento(tx, est, a.id, 'tacto', t.fecha, { prenada: t.prenada, cc: t.condicionCorporal ?? null })
  return ok(`Tacto de ${nombre(a)}: ${t.prenada ? 'preñada' : 'vacía'}`)
}

export async function cargarDestete(tx: Tx, est: string, d: { animalIds: string[]; fecha: string; kgPromedio?: number; kgPorAnimal?: Record<string, number> }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, d.animalIds, 'destete', d.fecha, hoy)
  if ('error' in v) return mal(v.error)
  for (const a of v.as) {
    const kg = d.kgPorAnimal?.[a.id] ?? d.kgPromedio
    if (!kg || kg < 30 || kg > 500) return mal(`${nombre(a)}: el peso al destete tiene que estar entre 30 y 500 kg`)
    const [ya] = await tx`select 1 from eventos where animal_id = ${a.id} and tipo = 'destete' and borrado_en is null`
    if (ya) return mal(`${nombre(a)} ya tiene un destete cargado`)
    await evento(tx, est, a.id, 'destete', d.fecha, { kg })
  }
  return ok(`${v.as.length} terneros destetados`)
}

const NACIMIENTO_ESTIMADO: Record<Categoria, number> = { Vaca: -1460, Vaquillona: -540, Ternera: -210, Ternero: -210, Toro: -1100 }
export interface Compra { cantidad: number; categoria: Categoria; raza: string; kgPromedio: number; precioKg: number; primeraCaravana: string; potreroId: string; fecha: string; vendedor?: string; dte?: string }
export async function cargarCompra(tx: Tx, est: string, c: Compra, hoy: string): Promise<Resultado> {
  if (c.fecha > hoy) return mal('La fecha no puede ser futura')
  if (!(c.cantidad >= 1 && c.cantidad <= 500)) return mal('La cantidad tiene que estar entre 1 y 500')
  const num = parseInt(c.primeraCaravana, 10)
  const ancho = c.primeraCaravana.length
  const caravanas = Array.from({ length: c.cantidad }, (_, i) => Number.isNaN(num) ? (i ? `${c.primeraCaravana}-${i + 1}` : c.primeraCaravana) : String(num + i).padStart(ancho, '0'))
  if (!(await esAdmin(tx, est))) return mal(SOLO_ADMIN)
  for (const car of caravanas) if (await caravanaEnUso(tx, est, car)) return mal(`La caravana ${car} ya está en uso en el rodeo`)
  {
    const [op] = await tx`insert into operaciones_hacienda(establecimiento_id, tipo, fecha, contraparte, dte, kg_total, precio_kg) values (${est}, 'compra', ${c.fecha}, ${c.vendedor || null}, ${c.dte || null}, ${c.cantidad * c.kgPromedio}, ${c.precioKg}) returning id`
    const hembra = ['Vaca', 'Vaquillona', 'Ternera'].includes(c.categoria)
    const nac = new Date(Date.parse(c.fecha + 'T12:00:00Z') + NACIMIENTO_ESTIMADO[c.categoria] * 864e5).toISOString().slice(0, 10)
    for (const car of caravanas) {
      const [a] = await tx`insert into animales(establecimiento_id, caravana, sexo, raza, nacimiento, nacimiento_aprox, es_toro, origen, potrero_id)
        values (${est}, ${car}, ${hembra ? 'H' : 'M'}, ${c.raza}, ${nac}, true, ${c.categoria === 'Toro'}, 'comprado', ${c.potreroId}) returning id`
      await tx`insert into operacion_items(establecimiento_id, operacion_id, animal_id, kg, precio_kg) values (${est}, ${op.id}, ${a.id}, ${c.kgPromedio}, ${c.precioKg})`
      await evento(tx, est, a.id, 'compra', c.fecha, { kg: c.kgPromedio, precio_kg: c.precioKg, contraparte: c.vendedor || null, dte: c.dte || null, categoria: c.categoria }, op.id)
    }
    await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto, operacion_id)
      values (${est}, ${c.fecha}, 'out', ${await categoriaId(tx, est, 'Compra de hacienda')}, ${`Compra de ${c.cantidad} ${c.categoria.toLowerCase()}${c.cantidad > 1 ? 's' : ''}${c.vendedor ? ' · ' + c.vendedor : ''}`}, ${c.cantidad * c.kgPromedio * c.precioKg}, ${op.id})`
  }
  return ok(`${c.cantidad} animales dados de alta (${caravanas[0]} a ${caravanas[caravanas.length - 1]})`)
}

const PESO_TIPICO: Record<Categoria, number> = { Vaca: 440, Vaquillona: 330, Ternera: 180, Ternero: 190, Toro: 800 }
export interface Venta { animalIds: string[]; fecha: string; kgTotal?: number; precioKg: number; contraparte?: string; comisionPct: number; dte?: string }
export async function cargarVenta(tx: Tx, est: string, v: Venta, hoy: string): Promise<Resultado> {
  if (!(await esAdmin(tx, est))) return mal(SOLO_ADMIN)
  const val = await validarTodos(tx, est, v.animalIds, 'venta', v.fecha, hoy)
  if ('error' in val) return mal(val.error)
  if (val.as.some(a => a.estado !== 'activo')) return mal('Hay animales que ya no están en el rodeo')
  if (!(v.precioKg > 0)) return mal('Poné el precio por kilo')
  const estimados: number[] = []
  for (const a of val.as) {
    const u = await ultimoPeso(tx, a.id)
    estimados.push(u?.kg ?? PESO_TIPICO[categoriaEn(base(a), await partos(tx, a.id), v.fecha)])
  }
  const suma = estimados.reduce((s, x) => s + x, 0), total = v.kgTotal && v.kgTotal > 0 ? v.kgTotal : suma
  const kgs = estimados.map(x => Math.round(x * total / suma))
  kgs[kgs.length - 1] += Math.round(total) - kgs.reduce((s, x) => s + x, 0)
  const contraparte = v.contraparte?.trim() || 'Venta'
  const monto = kgs.reduce((s, k) => s + k * v.precioKg, 0)
  {
    const [op] = await tx`insert into operaciones_hacienda(establecimiento_id, tipo, fecha, contraparte, dte, comision_pct, kg_total, precio_kg) values (${est}, 'venta', ${v.fecha}, ${contraparte}, ${v.dte || null}, ${v.comisionPct || 0}, ${total}, ${v.precioKg}) returning id`
    for (const [i, a] of val.as.entries()) {
      await tx`insert into operacion_items(establecimiento_id, operacion_id, animal_id, kg, precio_kg) values (${est}, ${op.id}, ${a.id}, ${kgs[i]}, ${v.precioKg})`
      await evento(tx, est, a.id, 'venta', v.fecha, { kg: kgs[i], precio_kg: v.precioKg, contraparte, dte: v.dte || null }, op.id)
      await tx`update animales set estado = 'vendido', potrero_id = null where id = ${a.id}`
    }
    await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto, operacion_id)
      values (${est}, ${v.fecha}, 'in', ${await categoriaId(tx, est, 'Venta de hacienda')}, ${`Venta de ${val.as.length} animales · ${contraparte}`}, ${monto}, ${op.id})`
    if (v.comisionPct > 0) await tx`insert into movimientos_financieros(establecimiento_id, fecha, tipo, categoria_id, concepto, monto, operacion_id)
      values (${est}, ${v.fecha}, 'out', ${await categoriaId(tx, est, 'Comisiones y guías')}, ${`Comisión ${formatoNumero(v.comisionPct, v.comisionPct % 1 ? 1 : 0)}% · ${contraparte}`}, ${Math.round(monto * v.comisionPct) / 100}, ${op.id})`
  }
  return ok(`Venta registrada: ${val.as.length} animales, ${formatoNumero(total)} kg`)
}

export async function cargarBaja(tx: Tx, est: string, b: { animalId: string; fecha: string; causa: string; detalle?: string }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, [b.animalId], 'baja', b.fecha, hoy)
  if ('error' in v) return mal(v.error)
  const a = v.as[0]
  if (a.estado !== 'activo') return mal('Ese animal ya no está en el rodeo')
  await evento(tx, est, a.id, 'baja', b.fecha, { causa: b.causa, detalle: b.detalle || null })
  await tx`update animales set estado = 'baja', potrero_id = null where id = ${a.id}`
  return ok(`Baja registrada: ${nombre(a)}`)
}

export async function asignarCaravana(tx: Tx, est: string, c: { animalId: string; caravana: string; fecha: string }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, [c.animalId], 'caravana', c.fecha, hoy)
  if ('error' in v) return mal(v.error)
  const a = v.as[0], nueva = c.caravana.trim()
  if (!nueva) return mal('Escribí la caravana nueva')
  if (await caravanaEnUso(tx, est, nueva, a.id)) return mal(`La caravana ${nueva} ya está en uso en el rodeo`)
  const [h] = await tx`select 1 from caravanas_historial where animal_id = ${a.id}`
  if (!h && a.caravana) await tx`insert into caravanas_historial(establecimiento_id, animal_id, caravana, desde, hasta) values (${est}, ${a.id}, ${a.caravana}, ${a.nacimiento}, ${c.fecha})`
  else await tx`update caravanas_historial set hasta = ${c.fecha} where animal_id = ${a.id} and hasta is null`
  await tx`insert into caravanas_historial(establecimiento_id, animal_id, caravana, desde) values (${est}, ${a.id}, ${nueva}, ${c.fecha})`
  await tx`update animales set caravana = ${nueva}, provisoria = false where id = ${a.id}`
  await evento(tx, est, a.id, 'caravana', c.fecha, { anterior: a.caravana, nueva })
  return ok(`Caravana ${nueva} asignada (antes ${a.caravana ?? 'sin caravana'})`)
}

export async function cargarObservacion(tx: Tx, est: string, o: { animalId: string; fecha: string; texto: string }, hoy: string): Promise<Resultado> {
  const v = await validarTodos(tx, est, [o.animalId], 'observacion', o.fecha, hoy)
  if ('error' in v) return mal(v.error)
  if (!o.texto.trim()) return mal('Escribí la observación')
  await evento(tx, est, o.animalId, 'observacion', o.fecha, { texto: o.texto.trim() })
  return ok('Observación guardada')
}

export { diasEntre }
