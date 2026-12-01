import { formatoKg, formatoPlata } from '@/lib/formato'

export const GRUPO_EVENTO: Record<string, string> = {
  nacimiento: 'Pesadas', pesada: 'Pesadas', destete: 'Pesadas',
  vacuna: 'Sanidad', tratamiento: 'Sanidad', antiparasitario: 'Sanidad', senalada: 'Sanidad',
  parto: 'Reproducción', tacto: 'Reproducción', servicio: 'Reproducción',
  cambio_potrero: 'Movimientos', caravana: 'Movimientos',
  compra: 'Comercial', venta: 'Comercial', baja: 'Comercial', observacion: 'Otros',
}
export const COLOR_GRUPO: Record<string, string> = { Pesadas: '#3e7d4a', Sanidad: '#2f6fc0', 'Reproducción': '#b34a8a', Movimientos: '#a0771c', Comercial: '#c25a1f', Otros: '#777777' }

type D = Record<string, unknown>
const s = (v: unknown) => (v == null || v === '' ? '' : String(v))

/** Título y detalle legibles de un evento, a partir de su tipo y datos. */
export function textoEvento(e: { tipo: string; datos: D }): { titulo: string; detalle: string } {
  const d = e.datos || {}
  const kg = d.kg != null ? formatoKg(Number(d.kg)) : ''
  switch (e.tipo) {
    case 'nacimiento': return { titulo: 'Nacimiento', detalle: [kg, d.tipo_parto && d.tipo_parto !== 'Normal' ? `parto ${s(d.tipo_parto).toLowerCase()}` : ''].filter(Boolean).join(' · ') }
    case 'parto': return { titulo: 'Parto', detalle: `${d.sexo === 'M' ? 'macho' : 'hembra'}${d.cria_caravana ? ' · caravana ' + s(d.cria_caravana) : ''}${kg ? ' · ' + kg : ''}${d.obs ? ' · ' + s(d.obs) : ''}` }
    case 'pesada': return { titulo: 'Pesada', detalle: kg }
    case 'destete': return { titulo: 'Destete', detalle: kg }
    case 'vacuna': case 'tratamiento': case 'antiparasitario':
      return { titulo: e.tipo === 'vacuna' ? 'Vacuna' : e.tipo === 'tratamiento' ? 'Tratamiento' : 'Antiparasitario', detalle: [s(d.producto), s(d.dosis)].filter(Boolean).join(' · ') }
    case 'tacto': return { titulo: 'Tacto', detalle: `${d.prenada ? 'Preñada' : 'Vacía'}${d.cc ? ' · condición corporal ' + s(d.cc) : ''}` }
    case 'servicio': return { titulo: 'Servicio', detalle: s(d.toro_nombre) }
    case 'cambio_potrero': return { titulo: 'Cambio de potrero', detalle: `${s(d.desde) || '—'} → ${s(d.hasta)}` }
    case 'caravana': return { titulo: 'Caravana', detalle: `${s(d.anterior) || 'sin caravana'} → ${s(d.nueva)}` }
    case 'compra': return { titulo: 'Compra', detalle: [kg, d.precio_kg ? formatoPlata(Number(d.precio_kg)) + '/kg' : '', s(d.contraparte), d.dte ? 'DT-e ' + s(d.dte) : ''].filter(Boolean).join(' · ') }
    case 'venta': return { titulo: 'Venta', detalle: [kg, d.precio_kg ? formatoPlata(Number(d.precio_kg)) + '/kg' : '', d.kg && d.precio_kg ? 'total ' + formatoPlata(Number(d.kg) * Number(d.precio_kg)) : '', s(d.contraparte), d.dte ? 'DT-e ' + s(d.dte) : ''].filter(Boolean).join(' · ') }
    case 'baja': return { titulo: 'Baja', detalle: [s(d.causa), s(d.detalle)].filter(Boolean).join(': ') }
    case 'senalada': return { titulo: 'Señalada', detalle: s(d.detalle) }
    default: return { titulo: 'Observación', detalle: s(d.texto) }
  }
}
