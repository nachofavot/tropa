import type { Tx } from '@/lib/db'
import type { ConfigCampo, TipoAviso } from '@/domain/config'
import { type Rodeo, descarte, armarServicio, categoria, activos, pesoA } from '@/domain/rodeo'
import { diasEntre } from '@/domain/fechas'
import { formatoPlata } from '@/lib/formato'

export interface Aviso { tipo: TipoAviso; nivel: 'r' | 'o' | 'g' | 'b'; icono: string; titulo: string; detalle: string; href: string }

const sumar = (f: string, d: number) => { const x = new Date(f + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }
const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))

/** Todo lo que conviene mirar hoy, ordenado de urgente a informativo. Sin plata para el empleado. */
export async function calcularAvisos(tx: Tx, est: string, r: Rodeo, cfg: ConfigCampo, admin: boolean): Promise<Aviso[]> {
  const hoy = r.hoy, out: Aviso[] = [], on = (t: TipoAviso) => cfg.avisos[t]
  if (on('servicio')) {
    const [t] = await tx`select id from temporadas_servicio where establecimiento_id = ${est} and borrado_en is null and inicio <= ${hoy} and fin >= ${hoy} limit 1`
    if (t) {
      const asig = await tx`select hembra_id, toro_id from servicio_asignaciones where temporada_id = ${t.id} and borrado_en is null and toro_id is not null`
      const conflictos = asig.filter(a => { const h = r.porId.get(a.hembra_id), to = r.porId.get(a.toro_id); return h && to && armarServicio(r, [h], [to])?.plan[0].pariente })
      if (conflictos.length) out.push({ tipo: 'servicio', nivel: 'r', icono: 'heart', titulo: `${conflictos.length} ${conflictos.length === 1 ? 'hembra en servicio con un toro pariente' : 'hembras en servicio con un toro pariente'}`, detalle: 'Pasalas a otro toro para evitar consanguinidad.', href: '/reproduccion' })
    }
  }
  if (on('trabajos')) {
    const tr = await tx`select fecha, titulo from trabajos where establecimiento_id = ${est} and borrado_en is null and not hecho and fecha <= ${sumar(hoy, 7)} order by fecha`
    const atr = tr.filter(t => iso(t.fecha) < hoy)
    if (atr.length) out.push({ tipo: 'trabajos', nivel: 'o', icono: 'cal', titulo: `${atr.length} ${atr.length === 1 ? 'trabajo atrasado' : 'trabajos atrasados'}`, detalle: atr.slice(0, 3).map(t => t.titulo).join(' · '), href: '/sanidad' })
    const prox = tr.filter(t => iso(t.fecha) >= hoy)
    if (prox.length) out.push({ tipo: 'trabajos', nivel: 'b', icono: 'cal', titulo: `${prox.length} ${prox.length === 1 ? 'trabajo' : 'trabajos'} en los próximos 7 días`, detalle: prox.slice(0, 3).map(t => t.titulo).join(' · '), href: '/sanidad' })
  }
  if (on('descarte')) {
    const d = descarte(r).filter(x => x.puntos >= 5)
    if (d.length) out.push({ tipo: 'descarte', nivel: 'o', icono: 'alert', titulo: `${d.length} ${d.length === 1 ? 'vaca candidata' : 'vacas candidatas'} a descarte`, detalle: d.slice(0, 4).map(x => `${x.vaca.caravana} (${x.motivos[0].toLowerCase()})`).join(' · '), href: '/reproduccion?tab=descarte' })
  }
  if (on('destete')) {
    const sin = activos(r).filter(a => ['Ternero', 'Ternera'].includes(categoria(a, hoy)) && a.madreId && !a.destete && diasEntre(a.nacimiento, hoy) > 210)
    if (sin.length) out.push({ tipo: 'destete', nivel: 'b', icono: 'scale', titulo: `${sin.length} ${sin.length === 1 ? 'ternero' : 'terneros'} con más de 7 meses sin destetar`, detalle: 'Cargá el destete con su peso para que entre en las estadísticas de la madre.', href: '/ganaderia?cat=Ternero' })
  }
  if (on('pesadas')) {
    const sinPesar = activos(r).filter(a => ['Ternero', 'Ternera', 'Vaquillona'].includes(categoria(a, hoy)) && diasEntre(pesoA(a, hoy)?.fecha ?? a.nacimiento, hoy) > 120)
    if (sinPesar.length >= 5) out.push({ tipo: 'pesadas', nivel: 'b', icono: 'scale', titulo: `${sinPesar.length} animales jóvenes sin pesar hace más de 4 meses`, detalle: 'Una pesada en la manga actualiza la ganancia diaria de todos.', href: '/manga' })
  }
  if (on('stock')) {
    const bajos = await tx`select i.nombre, i.unidad, i.stock_minimo, coalesce(sum(m.cantidad), 0)::float as stock from insumos i left join insumo_movimientos m on m.insumo_id = i.id and m.borrado_en is null
      where i.establecimiento_id = ${est} and i.borrado_en is null group by i.id having coalesce(sum(m.cantidad), 0) <= i.stock_minimo and i.stock_minimo > 0`
    if (bajos.length) out.push({ tipo: 'stock', nivel: 'o', icono: 'syringe', titulo: `${bajos.length} ${bajos.length === 1 ? 'insumo' : 'insumos'} con poco stock`, detalle: bajos.slice(0, 4).map(b => `${b.nombre}: ${b.stock} ${b.unidad}`).join(' · '), href: '/sanidad?tab=insumos' })
  }
  if (on('mantenimiento')) {
    const ms = await tx`select distinct on (q.id) q.nombre, m.proximo_fecha, m.proximo_horas, q.horas from maquinas q join mantenimientos m on m.maquina_id = q.id and m.borrado_en is null
      where q.establecimiento_id = ${est} and q.borrado_en is null order by q.id, m.fecha desc`
    const venc = ms.filter(m => (m.proximo_fecha && iso(m.proximo_fecha) <= sumar(hoy, 7)) || (m.proximo_horas != null && m.horas != null && Number(m.horas) >= Number(m.proximo_horas) - 10))
    if (venc.length) out.push({ tipo: 'mantenimiento', nivel: 'o', icono: 'tool', titulo: `${venc.length} ${venc.length === 1 ? 'máquina necesita' : 'máquinas necesitan'} service`, detalle: venc.map(m => m.nombre).join(' · '), href: '/maquinaria' })
  }
  if (admin && on('cheques')) {
    const ch = await tx`select tipo, monto::float, vencimiento, tercero from cheques where establecimiento_id = ${est} and borrado_en is null and estado = 'pendiente' and vencimiento <= ${sumar(hoy, 7)} order by vencimiento`
    if (ch.length) out.push({ tipo: 'cheques', nivel: ch.some(c => iso(c.vencimiento) < hoy) ? 'r' : 'o', icono: 'cash', titulo: `${ch.length} ${ch.length === 1 ? 'cheque vence' : 'cheques vencen'} esta semana`, detalle: ch.slice(0, 3).map(c => `${c.tipo === 'emitido' ? 'Pagás' : 'Cobrás'} ${formatoPlata(c.monto)}${c.tercero ? ' · ' + c.tercero : ''}`).join(' · '), href: '/finanzas?tab=cheques' })
  }
  if (on('encierre')) {
    const tandas = await tx`select t.id, t.nombre, t.peso_objetivo::float as obj, array_agg(ta.animal_id) as ids from tandas_encierre t join tanda_animales ta on ta.tanda_id = t.id and ta.borrado_en is null and ta.salida is null
      where t.establecimiento_id = ${est} and t.borrado_en is null and t.fin is null group by t.id`
    for (const t of tandas) {
      const listos = (t.ids as string[]).map(id => r.porId.get(id)).filter(a => a && a.estado === 'activo' && (pesoA(a, hoy)?.kg ?? 0) >= t.obj)
      if (listos.length) out.push({ tipo: 'encierre', nivel: 'g', icono: 'box', titulo: `${listos.length} ${listos.length === 1 ? 'animal llegó' : 'animales llegaron'} al peso objetivo en ${t.nombre}`, detalle: `Ya pesan ${t.obj} kg o más: es momento de vender.`, href: `/engorde/${t.id}` })
    }
  }
  const orden = { r: 0, o: 1, g: 2, b: 3 }
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel])
}
