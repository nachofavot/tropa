/** Ajustes propios de cada campo (se guardan en establecimientos.config). */
export interface ConfigCampo {
  encierre: { objetivo: number; gdp: number; precioBalanceado: number }
  servicio: { mesInicio: number; dias: number }
  venta: { pesoTernero: number }
  simulador: { costoVaca: number }
  modulos: Record<Modulo, boolean>
  avisos: Record<TipoAviso, boolean>
  ubicacion: { lat: number; lon: number; nombre: string } | null
}
export const MODULOS = ['engorde', 'reproduccion', 'sanidad', 'maquinaria', 'manga', 'potreros', 'reportes'] as const
export type Modulo = (typeof MODULOS)[number]
export const TIPOS_AVISO = ['descarte', 'servicio', 'trabajos', 'stock', 'mantenimiento', 'cheques', 'encierre', 'pesadas', 'destete', 'calor'] as const
export type TipoAviso = (typeof TIPOS_AVISO)[number]

export const CONFIG_INICIAL: ConfigCampo = {
  encierre: { objetivo: 380, gdp: 1, precioBalanceado: 0 },
  servicio: { mesInicio: 11, dias: 90 },
  venta: { pesoTernero: 200 },
  simulador: { costoVaca: 0 },
  modulos: Object.fromEntries(MODULOS.map(m => [m, true])) as Record<Modulo, boolean>,
  avisos: Object.fromEntries(TIPOS_AVISO.map(a => [a, true])) as Record<TipoAviso, boolean>,
  ubicacion: null,
}

/** Mezcla lo guardado con los valores iniciales, para que un campo viejo no rompa al sumar ajustes. */
export function leerConfig(guardado: unknown): ConfigCampo {
  const g = (guardado && typeof guardado === 'object' ? guardado : {}) as Partial<ConfigCampo>
  return {
    encierre: { ...CONFIG_INICIAL.encierre, ...g.encierre }, servicio: { ...CONFIG_INICIAL.servicio, ...g.servicio },
    venta: { ...CONFIG_INICIAL.venta, ...g.venta }, simulador: { ...CONFIG_INICIAL.simulador, ...g.simulador },
    modulos: { ...CONFIG_INICIAL.modulos, ...g.modulos }, avisos: { ...CONFIG_INICIAL.avisos, ...g.avisos },
    ubicacion: g.ubicacion ?? null,
  }
}
