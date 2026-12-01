export type Sexo = 'H' | 'M'
export type Estado = 'activo' | 'vendido' | 'baja'
export type Categoria = 'Vaca' | 'Vaquillona' | 'Ternera' | 'Ternero' | 'Toro'
export const CATEGORIAS: Categoria[] = ['Vaca', 'Vaquillona', 'Ternera', 'Ternero', 'Toro']

export type TipoEvento =
  | 'nacimiento' | 'parto' | 'pesada' | 'vacuna' | 'tratamiento' | 'antiparasitario' | 'tacto' | 'servicio'
  | 'destete' | 'cambio_potrero' | 'compra' | 'venta' | 'baja' | 'observacion' | 'senalada' | 'caravana'

/** Lo mínimo de un animal que necesita la lógica ganadera. */
export interface AnimalBase {
  id: string
  sexo: Sexo
  nacimiento: string            // AAAA-MM-DD
  madreId: string | null
  padreId: string | null
  esToro: boolean
  estado: Estado
  salida?: string | null        // fecha de venta o baja
}
