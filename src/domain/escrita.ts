/**
 * Carga escrita sin IA: entiende frases cortas del día a día, una por renglón.
 *   "parió la 177 un macho de 35 kilos" · "pesé la 318 con 210 kg" · "vacuné las terneras contra aftosa"
 *   "moví los terneros al potrero 3" · "murió la 205 de neumonía" · "gasté 45.000 en gasoil"
 */
export type Quienes = { categoria: 'Vaca' | 'Vaquillona' | 'Ternera' | 'Ternero' | 'Toro' } | { todos: true } | { caravana: string }
export type Intencion =
  | { tipo: 'nacimiento'; madre: string; sexo: 'H' | 'M'; kg: number | null }
  | { tipo: 'pesada'; caravana: string; kg: number }
  | { tipo: 'vacuna'; quienes: Quienes; producto: string }
  | { tipo: 'mover'; quienes: Quienes; potrero: string }
  | { tipo: 'muerte'; caravana: string; detalle: string }
  | { tipo: 'gasto'; monto: number; concepto: string; categoria: string }
  | { tipo: 'nada'; texto: string }

const limpiar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
const car = (s: string) => (s.length < 4 && /^\d+$/.test(s) ? s.padStart(4, '0') : s)
const mayus = (s: string) => s.replace(/^./, c => c.toUpperCase())

function quienes(s: string): Quienes | null {
  const g: [RegExp, Quienes][] = [[/terneras/, { categoria: 'Ternera' }], [/terneros/, { categoria: 'Ternero' }], [/vaquillonas|recria/, { categoria: 'Vaquillona' }], [/vacas/, { categoria: 'Vaca' }], [/toros/, { categoria: 'Toro' }], [/todo|rodeo/, { todos: true }]]
  for (const [re, q] of g) if (re.test(s)) return q
  const m = s.match(/\b([a-z]?\d{1,6})\b/)
  return m ? { caravana: car(m[1]) } : null
}

export function interpretar(texto: string): Intencion[] {
  return texto.split(/\n+/).map(l => l.trim()).filter(Boolean).map((linea): Intencion => {
    const l = limpiar(linea); let m: RegExpMatchArray | null
    if ((m = l.match(/pario\s+(?:la\s+)?([a-z]?\d{1,6})\b(?:.*?\b(macho|hembra|ternero|ternera)\b)?(?:.*?(\d{2})\s*(?:kg|kilos)?)?/))) return { tipo: 'nacimiento', madre: car(m[1]), sexo: m[2] === 'hembra' || m[2] === 'ternera' ? 'H' : 'M', kg: m[3] ? Number(m[3]) : null }
    if ((m = l.match(/pes[eoa]\s+(?:a\s+)?(?:la|el)?\s*([a-z]?\d{1,6})\b\D+(\d{2,4}(?:[.,]\d)?)\s*(?:kg|kilos)?/))) return { tipo: 'pesada', caravana: car(m[1]), kg: Number(m[2].replace(',', '.')) }
    if ((m = l.match(/(?:vacune|vacunamos|desparasite|aplique)\s+(?:a\s+)?(.+?)\s+(?:contra|con|de|para)\s+(.+)/))) { const q = quienes(m[1]); return q ? { tipo: 'vacuna', quienes: q, producto: mayus(m[2]) } : { tipo: 'nada', texto: linea } }
    if ((m = l.match(/(?:movi|pase|pasamos|movimos)\s+(.+?)\s+(?:al|a la|a)\s+(.+)/))) { const q = quienes(m[1]); return q ? { tipo: 'mover', quienes: q, potrero: m[2] } : { tipo: 'nada', texto: linea } }
    if ((m = l.match(/(?:murio|se murio|aparecio muert[oa])\s+(?:la|el)?\s*([a-z]?\d{1,6})\b\s*(?:de|por)?\s*(.*)/))) return { tipo: 'muerte', caravana: car(m[1]), detalle: m[2] }
    if ((m = l.match(/(?:gaste|pague|compre)\s+\$?\s*([\d.,]+)\s*(?:pesos)?\s*(?:en|de|por)\s+(.+)/))) {
      const monto = Number(m[1].replace(/\./g, '').replace(',', '.')), d = m[2]
      const categoria = /rollo|maiz|balanceado|alimento|fardo|silo/.test(d) ? 'Alimento' : /vacun|veterin|remedio|antiparas/.test(d) ? 'Sanidad' : /gasoil|nafta|combust/.test(d) ? 'Combustible' : /sueldo|peon|jornal/.test(d) ? 'Personal' : /alambr|molino|arreglo|repar|service/.test(d) ? 'Mantenimiento' : /impuesto|luz|internet|patente/.test(d) ? 'Impuestos y servicios' : 'Otros'
      return { tipo: 'gasto', monto, concepto: mayus(d), categoria }
    }
    return { tipo: 'nada', texto: linea }
  })
}
