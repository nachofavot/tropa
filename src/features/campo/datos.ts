import type { Tx } from '@/lib/db'
import type { Resultado } from '@/features/carga/datos'
import type { Categoria } from '@/domain/tipos'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
/** Equivalente vaca (EV) aproximado por categoría, para la carga animal. */
export const EV: Record<Categoria, number> = { Vaca: 1, Toro: 1.3, Vaquillona: 0.8, Ternero: 0.5, Ternera: 0.5 }

export async function listarLluvias(tx: Tx, est: string, desde: string) {
  return (await tx`select l.id, l.fecha, l.mm::float mm, l.potrero_id, p.nombre potrero from lluvias l left join potreros p on p.id = l.potrero_id
    where l.establecimiento_id = ${est} and l.borrado_en is null and l.fecha >= ${desde} order by l.fecha desc`).map(l => ({ id: l.id, fecha: iso(l.fecha), mm: l.mm, potreroId: l.potrero_id, potrero: l.potrero }))
}
export async function cargarLluvia(tx: Tx, est: string, l: { fecha: string; mm: number; potreroId: string | null }): Promise<Resultado> {
  if (!(l.mm >= 0) || !l.fecha) return { ok: false, error: 'Poné la fecha y los milímetros' }
  await tx`insert into lluvias(establecimiento_id, fecha, mm, potrero_id) values (${est}, ${l.fecha}, ${l.mm}, ${l.potreroId})`
  return { ok: true, mensaje: `Lluvia de ${l.mm} mm cargada` }
}
export async function listarRecuentos(tx: Tx, est: string) {
  return (await tx`select r.id, r.fecha, r.contados, r.esperados, r.notas, p.nombre potrero from recuentos r join potreros p on p.id = r.potrero_id
    where r.establecimiento_id = ${est} and r.borrado_en is null order by r.fecha desc, p.nombre limit 60`).map(r => ({ id: r.id, fecha: iso(r.fecha), contados: r.contados, esperados: r.esperados, notas: r.notas, potrero: r.potrero }))
}
export async function cargarRecuento(tx: Tx, est: string, r: { potreroId: string; fecha: string; contados: number; notas: string | null }): Promise<Resultado> {
  const [p] = await tx`select nombre, (select count(*)::int from animales a where a.potrero_id = p.id and a.estado = 'activo' and a.borrado_en is null) n from potreros p where p.id = ${r.potreroId} and p.establecimiento_id = ${est}`
  if (!p) return { ok: false, error: 'Elegí el potrero' }
  await tx`insert into recuentos(establecimiento_id, potrero_id, fecha, contados, esperados, notas) values (${est}, ${r.potreroId}, ${r.fecha}, ${r.contados}, ${p.n}, ${r.notas})`
  const d = r.contados - p.n
  return { ok: true, mensaje: d === 0 ? `${p.nombre}: está todo (${p.n})` : `${p.nombre}: ${d > 0 ? 'sobran' : 'faltan'} ${Math.abs(d)} (contaste ${r.contados}, el sistema tiene ${p.n})` }
}
