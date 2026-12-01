import type { AnimalBase } from './tipos'

type Get = (id: string) => AnimalBase | undefined

/** Ancestros hasta `niveles` generaciones, con la generación de cada uno (0 = el propio animal). */
export function ancestros(id: string, get: Get, niveles = 2): Map<string, number> {
  const m = new Map<string, number>()
  const caminar = (x: string | null, g: number) => {
    if (!x || g > niveles) return
    const a = get(x)
    if (!a) return
    if (!m.has(x)) m.set(x, g)
    caminar(a.madreId, g + 1)
    caminar(a.padreId, g + 1)
  }
  caminar(id, 0)
  return m
}

/** Parentesco entre una hembra y un toro, con los textos de la v5. null si no hay. */
export function parentesco(h: AnimalBase, t: AnimalBase, get: Get): string | null {
  const ah = ancestros(h.id, get), at = ancestros(t.id, get)
  if (ah.has(t.id)) return ah.get(t.id) === 1 ? 'el toro es su padre' : 'el toro es su abuelo'
  if (at.has(h.id)) return 'es la madre del toro'
  if (h.madreId && h.madreId === t.madreId) return 'son medio hermanos por madre'
  if (h.padreId && h.padreId === t.padreId) return 'son medio hermanos por padre'
  for (const k of ah.keys()) if (k !== h.id && at.has(k)) return `comparten un abuelo (${k})`
  return null
}
