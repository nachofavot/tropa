import type { AnimalBase, TipoEvento } from './tipos'

export const DIAS_15_MESES = 456

export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5)
}

export function edadTexto(nac: string, hoy: string): string {
  const meses = Math.floor(diasEntre(nac, hoy) / 30.44)
  if (meses < 24) return `${meses} ${meses === 1 ? 'mes' : 'meses'}`
  return `${Math.floor(meses / 12)} años`
}

export function gananciaDiaria(kg1: number, f1: string, kg2: number, f2: string): number {
  const d = diasEntre(f1, f2)
  return d > 0 ? (kg2 - kg1) / d : 0
}

/** Devuelve el motivo por el que la fecha no es válida, o null. */
export function validarFechaEvento(tipo: TipoEvento, fecha: string, animal: AnimalBase, hoy: string, extra?: { madre?: AnimalBase }): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(Date.parse(fecha))) return 'Fecha inválida'
  if (fecha > hoy) return 'La fecha no puede ser futura'
  if (tipo !== 'nacimiento' && fecha < animal.nacimiento) return 'La fecha es anterior al nacimiento del animal'
  if (animal.estado !== 'activo' && animal.salida && fecha > animal.salida) return 'El animal ya no está en el rodeo en esa fecha'
  if (tipo === 'nacimiento' && extra?.madre) {
    if (diasEntre(extra.madre.nacimiento, fecha) < DIAS_15_MESES) return 'La madre tendría menos de 15 meses'
    if (extra.madre.estado !== 'activo' && extra.madre.salida && fecha > extra.madre.salida) return 'La madre ya no está en el rodeo en esa fecha'
  }
  return null
}
