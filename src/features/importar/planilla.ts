import ExcelJS from 'exceljs'
import { HOJAS, type Hoja } from './plantilla'
import { parseFecha, parseMonto, sinTildes } from './csv'
import { diasEntre, DIAS_15_MESES } from '@/domain/fechas'
import { CATEGORIAS, type Categoria } from '@/domain/tipos'

export interface ErrorFila { hoja: string; fila: number; mensaje: string }
export interface FAnimal { fila: number; caravana: string; sexo: 'H' | 'M'; raza: string | null; nacimiento: string; aprox: boolean; madre: string | null; padre: string | null; pesoNacer: number | null; origen: 'nacido' | 'comprado'; estado: 'activo' | 'vendido' | 'baja'; potrero: string | null }
export interface FEvento { hoja: Exclude<Hoja, 'Animales'>; fila: number; caravana: string; fecha: string; datos: Record<string, unknown>; categoria?: Categoria }
export interface PlanillaFilas { animales: FAnimal[]; eventos: FEvento[] }

const texto = (v: unknown): string => {
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'object' && 'text' in (v as object)) return String((v as { text: unknown }).text)
  if (typeof v === 'object' && 'result' in (v as object)) return texto((v as { result: unknown }).result)
  return String(v).trim()
}
const car = (v: unknown) => { const t = texto(v); return /^\d+(\.0+)?$/.test(t) && t.length < 4 ? t.split('.')[0].padStart(4, '0') : t.split('.0')[0] }

export async function leerPlanilla(buf: ArrayBuffer | Buffer): Promise<{ filas: PlanillaFilas; errores: ErrorFila[] }> {
  const wb = new ExcelJS.Workbook()
  try { await wb.xlsx.load(buf as ArrayBuffer) } catch { return { filas: { animales: [], eventos: [] }, errores: [{ hoja: '-', fila: 0, mensaje: 'El archivo no es una planilla de Excel (.xlsx) válida' }] } }
  const errores: ErrorFila[] = [], animales: FAnimal[] = [], eventos: FEvento[] = []
  const filas = (h: Hoja) => {
    const ws = wb.getWorksheet(h); if (!ws) return []
    const cab = (ws.getRow(1).values as unknown[]).slice(1).map(x => sinTildes(texto(x)))
    const out: { fila: number; v: Record<string, unknown> }[] = []
    ws.eachRow((row, n) => { if (n === 1) return; const vals = (row.values as unknown[]).slice(1); if (!vals.some(x => texto(x))) return; out.push({ fila: n, v: Object.fromEntries(HOJAS[h].map(c => [c, vals[cab.indexOf(c)]])) }) })
    return out
  }
  const fecha = (h: string, fila: number, v: unknown) => { const f = v instanceof Date ? v.toISOString().slice(0, 10) : parseFecha(texto(v)); if (!f) errores.push({ hoja: h, fila, mensaje: 'Fecha inválida' }); return f }
  for (const { fila, v } of filas('Animales')) {
    const c = car(v.caravana); if (!c) { errores.push({ hoja: 'Animales', fila, mensaje: 'Falta la caravana' }); continue }
    const sexo = texto(v.sexo).toUpperCase(); if (sexo !== 'H' && sexo !== 'M') { errores.push({ hoja: 'Animales', fila, mensaje: 'El sexo tiene que ser H o M' }); continue }
    const nac = fecha('Animales', fila, v.nacimiento); if (!nac) continue
    const estado = (sinTildes(texto(v.estado)) || 'activo') as FAnimal['estado']
    if (!['activo', 'vendido', 'baja'].includes(estado)) { errores.push({ hoja: 'Animales', fila, mensaje: 'El estado tiene que ser activo, vendido o baja' }); continue }
    const pn = parseMonto(texto(v.peso_nacer))
    animales.push({ fila, caravana: c, sexo, raza: texto(v.raza) || null, nacimiento: nac, aprox: sinTildes(texto(v.nacimiento_aproximado)) === 'si', madre: car(v.madre_caravana) || null, padre: texto(v.padre_caravana_o_nombre) ? car(v.padre_caravana_o_nombre) : null, pesoNacer: pn, origen: sinTildes(texto(v.origen)) === 'comprado' ? 'comprado' : 'nacido', estado, potrero: texto(v.potrero) || null })
  }
  for (const { fila, v } of filas('Partos')) { const f = fecha('Partos', fila, v.fecha); if (f) eventos.push({ hoja: 'Partos', fila, caravana: car(v.madre_caravana), fecha: f, datos: { cria_caravana: car(v.cria_caravana) || null } }) }
  for (const { fila, v } of filas('Pesadas')) { const f = fecha('Pesadas', fila, v.fecha), kg = parseMonto(texto(v.kg)); if (!kg) errores.push({ hoja: 'Pesadas', fila, mensaje: 'Falta el peso' }); else if (f) eventos.push({ hoja: 'Pesadas', fila, caravana: car(v.caravana), fecha: f, datos: { kg } }) }
  for (const { fila, v } of filas('Sanidad')) {
    const f = fecha('Sanidad', fila, v.fecha), tipo = sinTildes(texto(v.tipo)) || 'vacuna', prod = texto(v.producto), quien = texto(v.caravana_o_categoria)
    const cat = CATEGORIAS.find(c => sinTildes(c) === sinTildes(quien))
    if (!prod) { errores.push({ hoja: 'Sanidad', fila, mensaje: 'Falta el producto' }); continue }
    if (!['vacuna', 'tratamiento', 'antiparasitario'].includes(tipo)) { errores.push({ hoja: 'Sanidad', fila, mensaje: 'El tipo tiene que ser vacuna, tratamiento o antiparasitario' }); continue }
    if (f) eventos.push({ hoja: 'Sanidad', fila, caravana: cat ? '' : car(quien), categoria: cat, fecha: f, datos: { producto: prod, tipo } })
  }
  for (const { fila, v } of filas('Ventas')) { const f = fecha('Ventas', fila, v.fecha); if (f) eventos.push({ hoja: 'Ventas', fila, caravana: car(v.caravana), fecha: f, datos: { kg: parseMonto(texto(v.kg)), precio_kg: parseMonto(texto(v.precio_kg)), contraparte: texto(v.comprador) || null, dte: texto(v.dte) || null } }) }
  for (const { fila, v } of filas('Bajas')) { const f = fecha('Bajas', fila, v.fecha); if (f) eventos.push({ hoja: 'Bajas', fila, caravana: car(v.caravana), fecha: f, datos: { causa: texto(v.causa) || 'Sin causa' } }) }
  return { filas: { animales, eventos }, errores }
}

export interface Sistema { animales: Map<string, { id: string; estado: string; clave?: string | null; nacimiento?: string }> }
export interface Previa { nuevos: { animales: number; eventos: number }; actualizados: number; errores: ErrorFila[]; avisos: ErrorFila[] }

/** Valida la planilla contra sí misma y contra lo que ya hay en el sistema. */
export function previsualizar(f: PlanillaFilas, sis: Sistema, hoy: string): Previa {
  const errores: ErrorFila[] = [], avisos: ErrorFila[] = []
  const porCar = new Map<string, FAnimal>()
  for (const a of f.animales) {
    const prev = porCar.get(a.caravana)
    if (prev) errores.push({ hoja: 'Animales', fila: a.fila, mensaje: prev.estado === 'activo' && a.estado === 'activo' ? `Caravana ${a.caravana} repetida entre animales activos (filas ${prev.fila} y ${a.fila})` : `Caravana ${a.caravana} repetida en la planilla (filas ${prev.fila} y ${a.fila})` })
    else porCar.set(a.caravana, a)
    const s = sis.animales.get(a.caravana)
    if (s && s.estado === 'activo' && a.estado === 'activo' && s.clave !== `pl:a:${a.caravana}` && s.nacimiento !== a.nacimiento) errores.push({ hoja: 'Animales', fila: a.fila, mensaje: `La caravana ${a.caravana} ya está en el rodeo y no vino de esta planilla` })
    if (a.nacimiento > hoy) errores.push({ hoja: 'Animales', fila: a.fila, mensaje: 'La fecha de nacimiento es futura' })
  }
  const nacDe = (c: string) => porCar.get(c)?.nacimiento ?? sis.animales.get(c)?.nacimiento
  for (const a of f.animales) {
    if (a.madre && !porCar.has(a.madre) && !sis.animales.has(a.madre)) errores.push({ hoja: 'Animales', fila: a.fila, mensaje: `La madre ${a.madre} no existe en la planilla ni en el sistema` })
    const nm = a.madre && nacDe(a.madre)
    if (nm && diasEntre(nm, a.nacimiento) < DIAS_15_MESES) avisos.push({ hoja: 'Animales', fila: a.fila, mensaje: `La madre ${a.madre} tendría menos de 15 meses al parir: revisá las fechas` })
  }
  let eventos = 0
  for (const e of f.eventos) {
    if (e.fecha > hoy) { errores.push({ hoja: e.hoja, fila: e.fila, mensaje: 'La fecha no puede ser futura' }); continue }
    if (e.categoria) { eventos++; continue }
    if (!e.caravana || (!porCar.has(e.caravana) && !sis.animales.has(e.caravana))) { errores.push({ hoja: e.hoja, fila: e.fila, mensaje: `La caravana ${e.caravana || '(vacía)'} no existe en la planilla ni en el sistema` }); continue }
    const n = nacDe(e.caravana)
    if (n && e.fecha < n) { errores.push({ hoja: e.hoja, fila: e.fila, mensaje: 'La fecha es anterior al nacimiento del animal' }); continue }
    eventos++
  }
  const esta = (a: FAnimal) => { const s = sis.animales.get(a.caravana); return !!s && (s.clave === `pl:a:${a.caravana}` || s.nacimiento === a.nacimiento) }
  const nuevos = f.animales.filter(a => !esta(a)).length
  return { nuevos: { animales: nuevos, eventos: eventos + f.animales.filter(a => a.madre).length }, actualizados: f.animales.length - nuevos, errores, avisos }
}
