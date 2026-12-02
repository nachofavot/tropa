'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario, type Tx } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { interpretar, type Intencion, type Quienes } from '@/domain/escrita'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { activos, categoria, type Rodeo } from '@/domain/rodeo'
import { cargarNacimiento, cargarPesada, cargarSanidad, moverPotrero, cargarBaja } from './datos'
import { guardarMovimiento } from '@/features/finanzas/datos'
import { formatoPlata } from '@/lib/formato'

export interface LineaEscrita { texto: string; ok: boolean }
type Paso = { texto: string; ok: boolean; correr?: (tx: Tx) => Promise<{ ok: boolean; mensaje?: string; error?: string }> }

const grupo = (r: Rodeo, q: Quienes) => 'todos' in q ? activos(r) : 'categoria' in q ? activos(r).filter(a => categoria(a, r.hoy) === q.categoria) : activos(r).filter(a => a.caravana?.toLowerCase() === q.caravana.toLowerCase())
const porCar = (r: Rodeo, c: string) => activos(r).find(a => a.caravana?.toLowerCase() === c.toLowerCase())

async function planificar(tx: Tx, est: string, texto: string, admin: boolean): Promise<Paso[]> {
  const hoy = hoyAR(), r = await cargarRodeo(tx, est, hoy)
  const potreros = await tx`select id, nombre from potreros where establecimiento_id = ${est} and borrado_en is null`
  return interpretar(texto).map((i: Intencion): Paso => {
    switch (i.tipo) {
      case 'nacimiento': { const m = porCar(r, i.madre); return { texto: `Nacimiento: ${i.sexo === 'M' ? 'macho' : 'hembra'}${i.kg ? ` de ${i.kg} kg` : ''}, madre ${i.madre}`, ok: !!m && m.sexo === 'H', correr: tx => cargarNacimiento(tx, est, { madreId: m!.id, fecha: hoy, sexo: i.sexo, pesoNacer: i.kg ?? 33, tipoParto: 'Normal' }, hoy) } }
      case 'pesada': { const a = porCar(r, i.caravana); return { texto: `Pesada: ${i.caravana} con ${i.kg} kg`, ok: !!a, correr: tx => cargarPesada(tx, est, { animalId: a!.id, fecha: hoy, kg: i.kg }, hoy) } }
      case 'vacuna': { const as = grupo(r, i.quienes); return { texto: `Vacuna ${i.producto}: ${as.length} animales`, ok: as.length > 0, correr: tx => cargarSanidad(tx, est, { animalIds: as.map(a => a.id), fecha: hoy, producto: i.producto, tipo: 'vacuna' }, hoy) } }
      case 'mover': { const as = grupo(r, i.quienes); const p = potreros.find(x => String(x.nombre).toLowerCase().replace(/\s+/g, ' ') === i.potrero.replace(/\s+/g, ' ') || String(x.nombre).toLowerCase().includes(i.potrero))
        return { texto: `Mover ${as.length} animales a ${p ? p.nombre : i.potrero}`, ok: as.length > 0 && !!p, correr: tx => moverPotrero(tx, est, { animalIds: as.map(a => a.id), potreroId: p!.id, fecha: hoy }, hoy) } }
      case 'muerte': { const a = porCar(r, i.caravana); return { texto: `Baja por muerte: ${i.caravana}${i.detalle ? ` (${i.detalle})` : ''}`, ok: !!a, correr: tx => cargarBaja(tx, est, { animalId: a!.id, fecha: hoy, causa: 'Muerte por enfermedad', detalle: i.detalle }, hoy) } }
      case 'gasto': return { texto: `Gasto de ${formatoPlata(i.monto)} en ${i.categoria.toLowerCase()} (${i.concepto})`, ok: admin && i.monto > 0, correr: async tx => { await guardarMovimiento(tx, est, { fecha: hoy, tipo: 'out', categoria: i.categoria, concepto: i.concepto, monto: i.monto }); return { ok: true } } }
      default: return { texto: `No entendí: "${i.texto}"`, ok: false }
    }
  })
}

export async function previsualizarEscrita(texto: string): Promise<LineaEscrita[]> {
  const c = await exigirContexto()
  return (await conUsuario(c.usuario.id, tx => planificar(tx, c.establecimiento.id, texto, c.rol === 'admin'))).map(p => ({ texto: p.texto, ok: p.ok }))
}

/** Carga solo los renglones que se entendieron; si alguno falla, no se guarda nada. */
export async function cargarEscrita(texto: string): Promise<{ ok: true; mensaje: string } | { ok: false; error: string }> {
  const c = await exigirContexto()
  try {
    const n = await conUsuario(c.usuario.id, async tx => {
      const pasos = (await planificar(tx, c.establecimiento.id, texto, c.rol === 'admin')).filter(p => p.ok && p.correr)
      for (const p of pasos) { const r = await p.correr!(tx); if (!r.ok) throw new Error(`${p.texto}: ${r.error}`) }
      return pasos.length
    })
    revalidatePath('/', 'layout')
    return n ? { ok: true, mensaje: n === 1 ? 'Se cargó 1 renglón' : `Se cargaron ${n} renglones` } : { ok: false, error: 'No hay nada para cargar' }
  } catch (e) { return { ok: false, error: (e as Error).message } }
}
