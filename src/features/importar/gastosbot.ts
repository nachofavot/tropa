import { createHash } from 'node:crypto'
import { parseCSV, parseFecha, parseMonto, sinTildes } from './csv'

export interface MovimientoNuevo { fecha: string; tipo: 'in' | 'out'; categoria: string; monto: number; concepto: string }

export function parseGastosBot(texto: string, categorias: string[]): { items: MovimientoNuevo[] } | { error: string } {
  const filas = parseCSV(texto)
  if (filas.length < 2) return { error: 'El archivo está vacío.' }
  const h = filas[0].map(sinTildes)
  const ix = (k: string[]) => h.findIndex(x => k.some(w => x.includes(w)))
  const I = { f: ix(['fecha', 'date']), t: ix(['tipo', 'type']), c: ix(['categ', 'rubro', 'category']), m: ix(['monto', 'importe', 'amount', 'total', 'valor']), d: ix(['desc', 'concepto', 'detalle', 'nota']) }
  if (I.f < 0 || I.m < 0) return { error: 'No encontré las columnas de fecha y monto.' }
  const buscar = (c: string) => categorias.find(x => sinTildes(x) === sinTildes(c))
  const items: MovimientoNuevo[] = []
  for (const r of filas.slice(1)) {
    const fecha = parseFecha(r[I.f]), n = parseMonto(r[I.m])
    if (!fecha || n == null || n === 0) continue
    const tp = sinTildes(I.t >= 0 ? r[I.t] || '' : '')
    const tipo: 'in' | 'out' = /ingres|income|entrada|cobro/.test(tp) ? 'in' : 'out'
    const c = (I.c >= 0 ? r[I.c] : '').trim()
    const cat = buscar(c)
    const categoria = tipo === 'in' ? (cat && cat !== 'Otros' && /venta|ingres/i.test(cat) ? cat : 'Otros ingresos') : (cat && !/venta de|ingresos/i.test(cat) ? cat : 'Otros')
    items.push({ fecha, tipo, categoria, monto: Math.abs(n), concepto: ((I.d >= 0 ? r[I.d] : '') || c || 'Movimiento importado').trim() })
  }
  return { items }
}

/** Clave estable para no duplicar al importar dos veces. */
export const claveMovimiento = (m: MovimientoNuevo) => 'mv:' + createHash('sha1').update([m.fecha, m.tipo, m.monto.toFixed(2), sinTildes(m.concepto)].join('|')).digest('hex').slice(0, 20)
