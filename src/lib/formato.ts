const NBSP = ' '
const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

/** '2026-03-05' → '05/03/26' (o '05/03/2026' con largo) */
export function formatoFecha(iso: string, largo = false): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${largo ? y : y.slice(2)}`
}

export function formatoPlata(n: number): string {
  return `${n < 0 ? '−' : ''}$${NBSP}${entero.format(Math.abs(Math.round(n)))}`
}

export function formatoKg(n: number): string {
  return `${entero.format(Math.round(n))}${NBSP}kg`
}

export function formatoNumero(n: number, decimales = 0): string {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(n)
}
