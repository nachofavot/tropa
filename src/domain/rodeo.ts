import type { AnimalBase, Categoria, Estado, Sexo, TipoEvento } from './tipos'
import { categoriaEn } from './categoria'
import { diasEntre } from './fechas'
import { parentesco } from './parentesco'

/**
 * Foto del rodeo en memoria: animales con su historia ya ordenada.
 * Todos los análisis (reproducción, indicadores, descarte, simulador…) salen de acá,
 * sin guardar números calculados en la base.
 */
export interface EventoR { id: string; animalId: string; tipo: TipoEvento; fecha: string; datos: Record<string, unknown> }
export interface AnimalFila {
  id: string; caravana: string | null; apodo: string | null; sexo: Sexo; raza: string | null
  nacimiento: string; nacimientoAprox: boolean; madreId: string | null; padreId: string | null; padreTexto: string | null
  esToro: boolean; estado: Estado; potreroId: string | null; pesoNacer: number | null; origen: string; reposicion: boolean
}
export interface Pesaje { fecha: string; kg: number }
export interface AnimalR extends AnimalFila, AnimalBase {
  eventos: EventoR[]
  partos: string[]
  hijos: string[]
  pesadas: Pesaje[]
  tactos: { fecha: string; prenada: boolean; cc: number | null }[]
  servicios: { fecha: string; toroId: string | null }[]
  destete: Pesaje | null
  venta: { fecha: string; kg: number | null; precioKg: number | null; total: number | null } | null
  baja: { fecha: string; causa: string } | null
  compra: { fecha: string; kg: number | null; precioKg: number | null } | null
  salida: string | null
  entrada: string // nacimiento, o la compra si vino de afuera
}
export interface Rodeo { animales: AnimalR[]; porId: Map<string, AnimalR>; hoy: string }

const num = (v: unknown): number | null => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v))

export function armarRodeo(filas: AnimalFila[], eventos: EventoR[], hoy: string): Rodeo {
  const porId = new Map<string, AnimalR>()
  for (const f of filas) porId.set(f.id, { ...f, eventos: [], partos: [], hijos: [], pesadas: [], tactos: [], servicios: [], destete: null, venta: null, baja: null, compra: null, salida: null, entrada: f.nacimiento })
  for (const e of [...eventos].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const a = porId.get(e.animalId); if (!a) continue
    a.eventos.push(e)
    const kg = num(e.datos.kg)
    switch (e.tipo) {
      case 'parto': if (!a.partos.includes(e.fecha)) a.partos.push(e.fecha); break
      case 'pesada': if (kg) a.pesadas.push({ fecha: e.fecha, kg }); break
      case 'destete': if (kg) { a.destete = { fecha: e.fecha, kg }; a.pesadas.push({ fecha: e.fecha, kg }) } break
      case 'tacto': a.tactos.push({ fecha: e.fecha, prenada: e.datos.prenada === true || e.datos.prenada === 'true', cc: num(e.datos.cc) }); break
      case 'servicio': a.servicios.push({ fecha: e.fecha, toroId: (e.datos.toro_id as string) || null }); break
      case 'venta': { const p = num(e.datos.precio_kg); a.venta = { fecha: e.fecha, kg, precioKg: p, total: kg && p ? kg * p : null }; a.salida = e.fecha; if (kg) a.pesadas.push({ fecha: e.fecha, kg }); break }
      case 'baja': a.baja = { fecha: e.fecha, causa: String(e.datos.causa ?? 'Sin causa') }; a.salida = e.fecha; break
      case 'compra': a.compra = { fecha: e.fecha, kg, precioKg: num(e.datos.precio_kg) }; a.entrada = e.fecha; if (kg) a.pesadas.push({ fecha: e.fecha, kg }); break
      case 'nacimiento': if (kg && !a.pesadas.length) a.pesadas.push({ fecha: e.fecha, kg }); break
    }
  }
  for (const a of porId.values()) {
    if (a.pesoNacer && !a.pesadas.some(p => p.fecha === a.nacimiento)) a.pesadas.unshift({ fecha: a.nacimiento, kg: a.pesoNacer })
    a.pesadas.sort((x, y) => x.fecha.localeCompare(y.fecha))
    if (a.madreId) { const m = porId.get(a.madreId); if (m) { m.hijos.push(a.id); if (!m.partos.includes(a.nacimiento)) m.partos.push(a.nacimiento) } }
    if (a.estado !== 'activo' && !a.salida) a.salida = hoy // salió sin evento cargado (papel viejo)
  }
  for (const a of porId.values()) a.partos.sort()
  return { animales: [...porId.values()], porId, hoy }
}

// ───────────── básicos ─────────────
export const categoria = (a: AnimalR, fecha: string) => categoriaEn(a, a.partos, fecha)
/** Estaba en el campo ese día. */
export const presente = (a: AnimalR, fecha: string) => a.entrada <= fecha && !(a.salida && a.salida <= fecha)
export const activos = (r: Rodeo) => r.animales.filter(a => a.estado === 'activo')
export const madres = (r: Rodeo) => r.animales.filter(a => a.sexo === 'H' && a.partos.length > 0)
export const promedio = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)

export function stockEn(r: Rodeo, fecha: string): Record<Categoria, number> & { total: number } {
  const s = { Vaca: 0, Vaquillona: 0, Ternera: 0, Ternero: 0, Toro: 0, total: 0 }
  for (const a of r.animales) if (presente(a, fecha)) { s[categoria(a, fecha)]++; s.total++ }
  return s
}

/** Último peso conocido a una fecha (sin estimar). */
export function pesoA(a: AnimalR, fecha: string): Pesaje | null {
  let p: Pesaje | null = null
  for (const x of a.pesadas) if (x.fecha <= fecha) p = x
  return p
}

/** Ganancia diaria entre la primera y la última pesada (o en el período pedido). */
export function gdp(a: AnimalR, desde?: string, hasta?: string): number | null {
  const ps = a.pesadas.filter(p => (!desde || p.fecha >= desde) && (!hasta || p.fecha <= hasta))
  if (ps.length < 2) return null
  const d = diasEntre(ps[0].fecha, ps[ps.length - 1].fecha)
  return d > 0 ? (ps[ps.length - 1].kg - ps[0].kg) / d : null
}

/** Peso estimado para valorizar: el último real proyectado con una ganancia típica, o uno típico de la categoría. */
export function pesoEstimado(a: AnimalR, fecha: string): number {
  const cat = categoria(a, fecha), tope = { Vaca: 430, Vaquillona: 360, Toro: 700, Ternero: 420, Ternera: 300 }[cat]
  const p = pesoA(a, fecha)
  if (p) return Math.min(tope, Math.max(p.kg, p.kg + 0.5 * Math.max(0, diasEntre(p.fecha, fecha)) * (cat === 'Vaca' || cat === 'Toro' ? 0 : 1)))
  const edad = Math.max(0, diasEntre(a.nacimiento, fecha))
  return Math.min(tope, (a.pesoNacer ?? 33) + 0.7 * edad)
}

// ───────────── vacas ─────────────
export interface StatsVaca { partos: number; desde: string | null; intervaloMeses: number | null; desteteProm: number | null; destetados: number; kgVendidos: number; plataVendida: number; hijasActivas: number; nietos: number; ultimoParto: string | null }

export function statsVaca(r: Rodeo, c: AnimalR): StatsVaca {
  const hs = c.hijos.map(h => r.porId.get(h)!).filter(Boolean)
  const w = hs.filter(h => h.destete), vend = hs.filter(h => h.venta)
  const p = c.partos
  return {
    partos: p.length, desde: p[0] ?? null, ultimoParto: p[p.length - 1] ?? null,
    intervaloMeses: p.length > 1 ? diasEntre(p[0], p[p.length - 1]) / (p.length - 1) / 30.44 : null,
    desteteProm: promedio(w.map(h => h.destete!.kg)), destetados: w.length,
    kgVendidos: vend.reduce((s, h) => s + (h.venta!.kg ?? 0), 0), plataVendida: vend.reduce((s, h) => s + (h.venta!.total ?? 0), 0),
    hijasActivas: hs.filter(h => h.estado === 'activo' && h.sexo === 'H').length, nietos: hs.reduce((s, h) => s + h.hijos.length, 0),
  }
}

/**
 * Índice de destete: el peso al destete de cada cría contra el promedio de su año y sexo (100 = promedio).
 * Con eso se arma el valor genético de cada madre y cada toro.
 */
export function indiceDestete(r: Rodeo) {
  const grupos = new Map<string, AnimalR[]>()
  for (const a of r.animales) if (a.destete) { const k = a.nacimiento.slice(0, 4) + a.sexo; grupos.set(k, [...(grupos.get(k) || []), a]) }
  const cria = new Map<string, number>()
  for (const as of grupos.values()) { const av = promedio(as.map(a => a.destete!.kg))!; for (const a of as) cria.set(a.id, (a.destete!.kg / av) * 100) }
  const por = (clave: 'madreId' | 'padreId') => {
    const m = new Map<string, number[]>()
    for (const a of r.animales) { const k = a[clave]; const v = cria.get(a.id); if (k && v != null) m.set(k, [...(m.get(k) || []), v]) }
    return new Map([...m].map(([k, vs]) => [k, { v: promedio(vs)!, n: vs.length }]))
  }
  return { cria, madre: por('madreId'), padre: por('padreId') }
}

// ───────────── parición ─────────────
export const TRAMOS = ['Cabeza', 'Cuerpo', 'Cola'] as const

/** Comienzo de la parición de un año: el primer parto (los tramos de 21 días cuentan desde ahí). */
export function inicioParicion(r: Rodeo, anio: number): string | null {
  const ps = r.animales.filter(a => a.madreId && a.nacimiento.startsWith(String(anio)) && !a.nacimientoAprox).map(a => a.nacimiento).sort()
  return ps[0] ?? null
}
export function tramo(inicio: string, fecha: string) { return Math.min(2, Math.max(0, Math.floor(diasEntre(inicio, fecha) / 21))) }

export function paricion(r: Rodeo, anios: number[]) {
  const porAnio = anios.map(y => {
    const ini = inicioParicion(r, y)
    const ps = r.animales.filter(a => a.madreId && a.nacimiento.startsWith(String(y)) && !a.nacimientoAprox)
    const t = [0, 0, 0], dk: number[][] = [[], [], []]
    if (ini) for (const a of ps) { const i = tramo(ini, a.nacimiento); t[i]++; if (a.destete) dk[i].push(a.destete.kg) }
    return { anio: y, n: ps.length, tramos: t, pct: t.map(x => (ps.length ? Math.round((x / ps.length) * 100) : 0)), desteteTramo: dk.map(promedio) }
  })
  const desdeAnio = anios[Math.max(0, anios.length - 4)]
  const cola = madres(r).filter(c => c.estado === 'activo').map(c => {
    const ps = c.partos.filter(p => Number(p.slice(0, 4)) >= desdeAnio)
    const n = ps.filter(p => { const ini = inicioParicion(r, Number(p.slice(0, 4))); return ini ? tramo(ini, p) === 2 : false }).length
    return { vaca: c, enCola: n, partos: ps.length }
  }).filter(x => x.enCola >= 2).sort((a, b) => b.enCola - a.enCola)
  return { porAnio, cola }
}

// ───────────── descarte y reposición ─────────────
export function descarte(r: Rodeo) {
  const vacas = madres(r).filter(c => c.estado === 'activo')
  const st = new Map(vacas.map(c => [c.id, statsVaca(r, c)]))
  const avg = promedio([...st.values()].map(s => s.desteteProm).filter((x): x is number => x != null))
  return vacas.map(c => {
    const s = st.get(c.id)!, motivos: string[] = []; let puntos = 0
    const edad = Math.floor(diasEntre(c.nacimiento, r.hoy) / 365.25)
    const ut = c.tactos[c.tactos.length - 1]
    if (ut && !ut.prenada && diasEntre(ut.fecha, r.hoy) <= 365) { puntos += 6; motivos.push('Vacía en el último tacto') }
    if (edad >= 10) { puntos += edad >= 12 ? 5 : 3; motivos.push(`${edad} años`) }
    if (s.intervaloMeses && s.intervaloMeses > 13) { puntos += 2; motivos.push(`Pare cada ${s.intervaloMeses.toFixed(1).replace('.', ',')} meses`) }
    if (s.desteteProm && avg && s.desteteProm < avg * 0.95) { puntos += 2; motivos.push(`Terneros livianos: ${Math.round(s.desteteProm)} kg contra ${Math.round(avg)} del rodeo`) }
    if (s.ultimoParto && diasEntre(s.ultimoParto, r.hoy) > 450) { puntos += 3; motivos.push('No parió en el último año') }
    return { vaca: c, stats: s, puntos, motivos, edad, kg: pesoEstimado(c, r.hoy) }
  }).filter(x => x.puntos >= 2).sort((a, b) => b.puntos - a.puntos)
}

export function reposicion(r: Rodeo) {
  const toros = new Map<string, number>()
  for (const t of r.animales.filter(a => a.esToro)) { const w = t.hijos.map(h => r.porId.get(h)!).filter(h => h?.destete); toros.set(t.id, promedio(w.map(h => h.destete!.kg)) ?? 180) }
  return r.animales.filter(a => a.estado === 'activo' && a.sexo === 'H' && categoria(a, r.hoy) === 'Ternera').map(a => {
    const m = a.madreId ? r.porId.get(a.madreId) : undefined, ms = m ? statsVaca(r, m) : null
    const ab = m?.madreId ? r.porId.get(m.madreId) : undefined, abs = ab ? statsVaca(r, ab) : null
    const g = gdp(a)
    const puntos = (ms?.desteteProm ?? 180) * 0.5 + (abs?.desteteProm ?? 180) * 0.15 + (a.padreId ? toros.get(a.padreId) ?? 180 : 180) * 0.2 + (g ? g * 100 : 70) * 0.15 - (ms?.intervaloMeses && ms.intervaloMeses > 13 ? 8 : 0)
    const motivos: string[] = []
    if (ms?.desteteProm) motivos.push(`madre ${Math.round(ms.desteteProm)} kg al destete`)
    if (abs?.desteteProm) motivos.push(`abuela ${Math.round(abs.desteteProm)} kg`)
    const p = a.padreId ? r.porId.get(a.padreId) : undefined
    if (p) motivos.push(`hija de ${p.apodo || p.caravana}`)
    if (g) motivos.push(`gana ${g.toFixed(2).replace('.', ',')} kg/día`)
    return { ternera: a, puntos, motivos }
  }).sort((x, y) => y.puntos - x.puntos)
}

// ───────────── servicio ─────────────
export function parientes(r: Rodeo, h: AnimalR, t: AnimalR): string | null { return parentesco(h, t, id => r.porId.get(id)) }

/** Arma el servicio: evita toros parientes, reparte la carga y a las vaquillonas les da toros de terneros livianos al nacer. */
export function armarServicio(r: Rodeo, hembras: AnimalR[], toros: AnimalR[]) {
  if (!toros.length) return null
  const idx = indiceDestete(r)
  const pn = new Map(toros.map(t => { const hs = t.hijos.map(h => r.porId.get(h)!).filter(Boolean); return [t.id, promedio(hs.map(h => h.pesoNacer ?? 33)) ?? 33] }))
  const cap = Math.ceil((hembras.length / toros.length) * 1.25), carga = new Map(toros.map(t => [t.id, 0]))
  const libres = (h: AnimalR) => toros.filter(t => !parientes(r, h, t))
  const orden = [...hembras].sort((p, q) => libres(p).length - libres(q).length || (p.partos.length ? 1 : 0) - (q.partos.length ? 1 : 0))
  const plan: { hembra: AnimalR; toro: AnimalR; primeriza: boolean; pariente: string | null }[] = []
  for (const h of orden) {
    const sinPar = libres(h), conLugar = sinPar.filter(t => carga.get(t.id)! < cap)
    const pool = conLugar.length ? conLugar : sinPar.length ? sinPar : toros.filter(t => carga.get(t.id)! < cap)
    const prim = !h.partos.length
    pool.sort((a, b) => (prim ? pn.get(a.id)! - pn.get(b.id)! : (idx.padre.get(b.id)?.v ?? 100) - (idx.padre.get(a.id)?.v ?? 100)))
    const t = pool[0] ?? toros[0]
    carga.set(t.id, carga.get(t.id)! + 1)
    plan.push({ hembra: h, toro: t, primeriza: prim, pariente: parientes(r, h, t) })
  }
  return { plan, carga }
}

// ───────────── indicadores por campaña (julio a junio) ─────────────
export const campaniaDe = (fecha: string) => { const y = Number(fecha.slice(0, 4)); return Number(fecha.slice(5, 7)) >= 7 ? y : y - 1 }
export const nombreCampania = (y: number) => `${y}/${String(y + 1).slice(2)}`

export function indicadores(r: Rodeo, campania: number) {
  const ini = `${campania}-07-01`, fin = `${campania + 1}-06-30`
  const en = (f: string) => f >= ini && f <= fin
  const tactos = r.animales.flatMap(a => a.tactos.filter(t => en(t.fecha)))
  const vacasIni = r.animales.filter(a => presente(a, ini) && a.sexo === 'H' && ['Vaca', 'Vaquillona'].includes(categoria(a, ini)) && diasEntre(a.nacimiento, ini) > 450)
  const nacidos = r.animales.filter(a => a.madreId && en(a.nacimiento))
  const muertosCrias = nacidos.filter(a => a.baja && diasEntre(a.nacimiento, a.baja.fecha) < 240).length
  const destetes = r.animales.filter(a => a.destete && en(a.destete.fecha))
  const ivs = madres(r).map(c => statsVaca(r, c).intervaloMeses).filter((x): x is number => x != null)
  const bajas = r.animales.filter(a => a.baja && en(a.baja.fecha) && !/robo|extrav/i.test(a.baja.causa)).length
  const stockProm = (stockEn(r, ini).total + stockEn(r, fin < r.hoy ? fin : r.hoy).total) / 2
  return {
    campania, nombre: nombreCampania(campania),
    prenez: tactos.length ? (tactos.filter(t => t.prenada).length / tactos.length) * 100 : null,
    paricion: vacasIni.length ? (nacidos.length / vacasIni.length) * 100 : null,
    destete: vacasIni.length ? (destetes.length / vacasIni.length) * 100 : null,
    mortandadTerneros: nacidos.length ? (muertosCrias / nacidos.length) * 100 : null,
    mortandad: stockProm ? (bajas / stockProm) * 100 : null,
    pesoDestete: promedio(destetes.map(a => a.destete!.kg)),
    kgDestetados: destetes.reduce((s, a) => s + a.destete!.kg, 0),
    intervaloMeses: promedio(ivs),
    vacas: vacasIni.length, nacidos: nacidos.length, destetados: destetes.length,
  }
}

/** Stock mes a mes para gráficos y la máquina del tiempo. */
export function evolucionStock(r: Rodeo, meses: number) {
  const out: { mes: string; total: number; vacas: number }[] = []
  const [y, m] = r.hoy.split('-').map(Number)
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i + 1, 0)).toISOString().slice(0, 10) // último día del mes
    const f = d > r.hoy ? r.hoy : d
    const s = stockEn(r, f)
    out.push({ mes: f.slice(0, 7), total: s.total, vacas: s.Vaca })
  }
  return out
}

// ───────────── simulador a 5 años ─────────────
export interface SupuestosSim { retencion: number; prenez: number; descarte: number; precioKg: number; pesoVenta: number; costoVaca: number; pesoVaca: number }
export function simular(vacas0: number, vaquillonas0: number, terneras0: number, o: SupuestosSim, desde: number) {
  let vacas = vacas0
  const cola = [vaquillonas0, Math.round(terneras0 * o.retencion / 100)]
  const filas = []
  for (let y = desde; y < desde + 5; y++) {
    const terneros = Math.round(vacas * o.prenez / 100 * 0.95), hembras = terneros / 2
    const retenidas = Math.round(hembras * o.retencion / 100), desc = Math.round(vacas * o.descarte / 100), vendidos = terneros - retenidas
    const ingresos = vendidos * o.pesoVenta * o.precioKg + desc * o.pesoVaca * o.precioKg * 0.7
    const costos = (vacas + cola[0]) * o.costoVaca
    filas.push({ anio: y, vacas, terneros, retenidas, vendidos, descarte: desc, ingresos, costos, resultado: ingresos - costos })
    vacas = vacas - desc + cola.shift()!
    cola.push(retenidas)
  }
  return filas
}

// ───────────── engorde ─────────────
/** Proyección al peso objetivo con una ganancia diaria y consumo del 2,9 % del peso vivo. */
export function proyeccionEncierre(cabezas: number, pesoActual: number, o: { gdp: number; objetivo: number; precioBalanceado: number; precioKg: number }) {
  const dias = o.gdp > 0 ? Math.max(0, Math.round((o.objetivo - pesoActual) / o.gdp)) : 0
  const balanceado = cabezas * 0.029 * ((pesoActual + o.objetivo) / 2) * dias
  const semanas: { semana: number; peso: number; margen: number }[] = []
  let w = pesoActual, mejor: number | null = null
  for (let s = 0; s < 26; s++) {
    const g = o.gdp * Math.max(0.55, 1 - Math.max(0, w - 240) / 420)
    const margen = (g * 7 * o.precioKg - 0.029 * w * 7 * o.precioBalanceado) * cabezas
    semanas.push({ semana: s, peso: w, margen })
    if (margen < 0 && mejor == null) mejor = s
    w += g * 7
  }
  return { dias, balanceado, costo: balanceado * o.precioBalanceado, ingresoExtra: Math.max(0, o.objetivo - pesoActual) * cabezas * o.precioKg, semanas, semanaVenta: mejor }
}

/** Índice de temperatura y humedad (estrés por calor en bovinos): 72 alerta, 79 peligro. */
export const ith = (t: number, h: number) => 0.8 * t + (h / 100) * (t - 14.4) + 46.4
