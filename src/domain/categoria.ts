import type { AnimalBase, Categoria } from './tipos'
import { diasEntre } from './fechas'

/** Categoría de un animal en una fecha, según sexo, partos y edad. No se guarda: se calcula. */
export function categoriaEn(a: AnimalBase, partos: string[], fecha: string): Categoria {
  if (a.esToro) return 'Toro'
  if (a.sexo === 'M') return 'Ternero'
  const edad = diasEntre(a.nacimiento, fecha)
  if (partos.some(p => p <= fecha) || (!a.madreId && edad > 900)) return 'Vaca'
  return edad < 365 ? 'Ternera' : 'Vaquillona'
}
