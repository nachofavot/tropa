import 'server-only'
import { ith } from '@/domain/rodeo'

/** Datos de afuera, sin clave: si el servicio no responde, se devuelve null y la pantalla sigue. */
async function json<T>(url: string, segundos: number): Promise<T | null> {
  try {
    const r = await fetch(url, { next: { revalidate: segundos }, signal: AbortSignal.timeout(4000) })
    return r.ok ? ((await r.json()) as T) : null
  } catch { return null }
}

export interface Dolar { oficial: number | null; blue: number | null; mep: number | null; actualizado: string | null }
export async function dolar(): Promise<Dolar | null> {
  const xs = await json<{ casa: string; venta: number; fechaActualizacion: string }[]>('https://dolarapi.com/v1/dolares', 1800)
  if (!xs) return null
  const v = (c: string) => xs.find(x => x.casa === c)?.venta ?? null
  return { oficial: v('oficial'), blue: v('blue'), mep: v('bolsa'), actualizado: xs[0]?.fechaActualizacion ?? null }
}

export async function coordenadas(localidad: string | null): Promise<{ lat: number; lon: number; nombre: string } | null> {
  if (!localidad) return null
  const q = encodeURIComponent(localidad.split(',')[0].trim())
  const r = await json<{ results?: { latitude: number; longitude: number; name: string; admin1?: string; country_code: string }[] }>(`https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=5&language=es&country=AR`, 86400 * 30)
  const x = r?.results?.find(z => z.country_code === 'AR') ?? r?.results?.[0]
  return x ? { lat: x.latitude, lon: x.longitude, nombre: [x.name, x.admin1].filter(Boolean).join(', ') } : null
}

export interface DiaClima { fecha: string; max: number; min: number; humedad: number; lluvia: number; ith: number }
export async function pronostico(lat: number, lon: number): Promise<DiaClima[] | null> {
  const r = await json<{ daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; relative_humidity_2m_mean: number[]; precipitation_sum: number[] } }>(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=7`, 3600)
  if (!r?.daily) return null
  const d = r.daily
  return d.time.map((f, i) => ({ fecha: f, max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), humedad: Math.round(d.relative_humidity_2m_mean[i]), lluvia: d.precipitation_sum[i], ith: Math.round(ith(d.temperature_2m_max[i], d.relative_humidity_2m_mean[i])) }))
}
