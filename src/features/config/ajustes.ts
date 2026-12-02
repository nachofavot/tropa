'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { MODULOS, TIPOS_AVISO, type ConfigCampo } from '@/domain/config'
import { coordenadas } from '@/features/externos/datos'

const n = (f: FormData, k: string, def: number) => { const v = Number(String(f.get(k) || '').replace(/\./g, '').replace(',', '.')); return isFinite(v) && String(f.get(k) || '').trim() ? v : def }

async function guardar(cambio: (c: ConfigCampo) => ConfigCampo) {
  const c = await exigirContexto(true)
  const nuevo = cambio(c.establecimiento.config)
  await conUsuario(c.usuario.id, tx => tx`update establecimientos set config = ${tx.json(nuevo as never)} where id = ${c.establecimiento.id}`)
  revalidatePath('/', 'layout')
  return { ok: true as const, mensaje: 'Ajustes guardados' }
}

export async function objetivosAccion(f: FormData) {
  return guardar(c => ({ ...c,
    encierre: { objetivo: n(f, 'objetivo', c.encierre.objetivo), gdp: n(f, 'gdp', c.encierre.gdp), precioBalanceado: n(f, 'balanceado', c.encierre.precioBalanceado) },
    servicio: { mesInicio: n(f, 'mes', c.servicio.mesInicio), dias: n(f, 'dias', c.servicio.dias) },
    venta: { pesoTernero: n(f, 'pesoVenta', c.venta.pesoTernero) }, simulador: { costoVaca: n(f, 'costoVaca', c.simulador.costoVaca) } }))
}
export async function avisosModulosAccion(f: FormData) {
  return guardar(c => ({ ...c,
    modulos: Object.fromEntries(MODULOS.map(m => [m, f.get(`m_${m}`) === 'on'])) as ConfigCampo['modulos'],
    avisos: Object.fromEntries(TIPOS_AVISO.map(a => [a, f.get(`a_${a}`) === 'on'])) as ConfigCampo['avisos'] }))
}
export async function ubicacionAccion(f: FormData) {
  const lugar = String(f.get('lugar') || '').trim()
  const u = lugar ? await coordenadas(lugar) : null
  if (lugar && !u) return { ok: false as const, error: 'No encontré esa localidad. Probá con el pueblo más cercano.' }
  return guardar(c => ({ ...c, ubicacion: u }))
}
