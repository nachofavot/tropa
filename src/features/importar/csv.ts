/** Parser CSV chico: detecta ; o , y respeta comillas. */
export function parseCSV(t: string): string[][] {
  t = t.replace(/^﻿/, '')
  const primera = t.split(/\r?\n/)[0] || ''
  const d = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : ','
  const filas: string[][] = []; let cur = [''], q = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur[cur.length - 1] += '"'; i++ } else q = false } else cur[cur.length - 1] += ch }
    else if (ch === '"') q = true
    else if (ch === d) cur.push('')
    else if (ch === '\n') { filas.push(cur); cur = [''] }
    else if (ch !== '\r') cur[cur.length - 1] += ch
  }
  if (cur.join('').trim()) filas.push(cur)
  return filas
}

export const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

/** '05/11/2026', '5/11/26' o '2026-11-05' → '2026-11-05'; null si no es una fecha real. */
export function parseFecha(s: string): string | null {
  s = (s || '').trim(); let y: number, m: number, d: number, r
  if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [y, m, d] = [+r[1], +r[2], +r[3]]
  else if ((r = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/))) [d, m, y] = [+r[1], +r[2], +r[3] < 100 ? 2000 + +r[3] : +r[3]]
  else return null
  const f = new Date(Date.UTC(y, m - 1, d))
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null
  return f.toISOString().slice(0, 10)
}

/** '1.250.000,00', '$ 180000.5', '3000000' → número. */
export function parseMonto(s: string): number | null {
  let v = (s || '').replace(/[$\s ]/g, '')
  if (!v) return null
  if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.')
  else v = v.replace(/,/g, '')
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}
