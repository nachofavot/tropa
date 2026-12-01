import type { Tx } from '@/lib/db'
import { categoriaEn } from '@/domain/categoria'
import type { AnimalBase, Categoria, Estado } from '@/domain/tipos'

export interface FilaAnimal {
  id: string; caravana: string | null; provisoria: boolean; apodo: string | null; sexo: 'H' | 'M'; raza: string | null
  nacimiento: string; esToro: boolean; estado: Estado; categoria: Categoria
  madreId: string | null; madreCaravana: string | null; padreId: string | null; padreNombre: string | null
  potreroId: string | null; potrero: string | null; ultimoPeso: number | null; ultimoPesoFecha: string | null
  salida: string | null; reposicion: boolean
}

export interface FiltroAnimales { q?: string; categoria?: Categoria | ''; estado?: Estado | ''; potreroId?: string }

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : (d as string | null))

async function filas(tx: Tx, est: string, extra?: { ids?: string[] }) {
  return tx`
    select a.id, a.caravana, a.provisoria, a.apodo, a.sexo, a.raza, a.nacimiento, a.es_toro, a.estado, a.reposicion,
           a.madre_id, m.caravana as madre_caravana, a.padre_id, coalesce(p.apodo, p.caravana, a.padre_texto) as padre_nombre,
           a.potrero_id, po.nombre as potrero,
           (select array_agg(e.fecha order by e.fecha) from eventos e where e.animal_id = a.id and e.tipo = 'parto' and e.borrado_en is null) as partos,
           (select max(e.fecha) from eventos e where e.animal_id = a.id and e.tipo in ('venta','baja') and e.borrado_en is null) as salida,
           (select row(e.fecha, (e.datos->>'kg')::numeric) from eventos e where e.animal_id = a.id and e.tipo in ('pesada','destete','nacimiento','compra') and e.datos ? 'kg' and e.borrado_en is null order by e.fecha desc, e.creado_en desc limit 1) as ultimo
    from animales a
    left join animales m on m.id = a.madre_id
    left join animales p on p.id = a.padre_id
    left join potreros po on po.id = a.potrero_id
    where a.establecimiento_id = ${est} and a.borrado_en is null
      ${extra?.ids ? tx`and a.id = any(${extra.ids})` : tx``}`
}

function aFila(r: Record<string, unknown>, hoy: string): FilaAnimal {
  const base: AnimalBase = { id: r.id as string, sexo: r.sexo as 'H' | 'M', nacimiento: iso(r.nacimiento)!, madreId: r.madre_id as string | null, padreId: r.padre_id as string | null, esToro: r.es_toro as boolean, estado: r.estado as Estado }
  const partos = ((r.partos as unknown[]) || []).map(iso) as string[]
  const salida = iso(r.salida)
  const ult = r.ultimo as string | null
  let ultimoPeso: number | null = null, ultimoPesoFecha: string | null = null
  if (ult) { const m = String(ult).match(/^\((\d{4}-\d{2}-\d{2}),([\d.]+)\)$/); if (m) { ultimoPesoFecha = m[1]; ultimoPeso = +m[2] } }
  const fechaCat = base.estado !== 'activo' && salida ? salida : hoy
  return {
    id: base.id, caravana: r.caravana as string | null, provisoria: r.provisoria as boolean, apodo: r.apodo as string | null, sexo: base.sexo, raza: r.raza as string | null,
    nacimiento: base.nacimiento, esToro: base.esToro, estado: base.estado, categoria: categoriaEn(base, partos, fechaCat),
    madreId: base.madreId, madreCaravana: r.madre_caravana as string | null, padreId: base.padreId, padreNombre: r.padre_nombre as string | null,
    potreroId: r.potrero_id as string | null, potrero: r.potrero as string | null, ultimoPeso, ultimoPesoFecha, salida, reposicion: r.reposicion as boolean,
  }
}

const ORDEN: Categoria[] = ['Toro', 'Vaca', 'Vaquillona', 'Ternera', 'Ternero']

export async function listarAnimales(tx: Tx, est: string, f: FiltroAnimales, hoy: string): Promise<FilaAnimal[]> {
  const q = (f.q || '').trim().toLowerCase()
  return (await filas(tx, est)).map(r => aFila(r, hoy))
    .filter(a => (!f.estado || a.estado === f.estado) && (!f.categoria || a.categoria === f.categoria) && (!f.potreroId || a.potreroId === f.potreroId)
      && (!q || (a.caravana || '').toLowerCase().includes(q) || (a.apodo || '').toLowerCase().includes(q) || (a.madreCaravana || '') === q))
    .sort((a, b) => (a.caravana || 'zzz').localeCompare(b.caravana || 'zzz'))
}

export { ORDEN as ORDEN_CATEGORIAS }

export interface EventoFicha { id: string; tipo: string; fecha: string; datos: Record<string, unknown>; usuario: string | null }
export interface Ficha {
  animal: FilaAnimal & { pesoNacer: number | null; origen: string; caravanaSenasa: string | null; nacimientoAprox: boolean; padreTexto: string | null }
  eventos: EventoFicha[]
  crias: FilaAnimal[]
  ancestros: { madre?: FilaAnimal; padre?: FilaAnimal; abuelaMaterna?: FilaAnimal; abueloMaterno?: FilaAnimal; abuelaPaterna?: FilaAnimal; abueloPaterno?: FilaAnimal }
  nietos: number
}

export async function fichaAnimal(tx: Tx, est: string, id: string, hoy: string): Promise<Ficha | null> {
  const [extra] = await tx`select peso_nacer, origen, caravana_senasa, nacimiento_aprox, padre_texto from animales where id = ${id} and establecimiento_id = ${est} and borrado_en is null`
  if (!extra) return null
  const [base] = (await filas(tx, est, { ids: [id] })).map(r => aFila(r, hoy))
  const ev = await tx`select e.id, e.tipo, e.fecha, e.datos, m.nombre as usuario from eventos e left join miembros m on m.usuario_id = e.creado_por and m.establecimiento_id = e.establecimiento_id
    where e.animal_id = ${id} and e.borrado_en is null order by e.fecha desc, e.creado_en desc`
  const hijos = await tx`select id from animales where (madre_id = ${id} or padre_id = ${id}) and borrado_en is null`
  const crias = hijos.length ? (await filas(tx, est, { ids: hijos.map(h => h.id) })).map(r => aFila(r, hoy)).sort((a, b) => b.nacimiento.localeCompare(a.nacimiento)) : []
  const [{ n }] = hijos.length ? await tx`select count(*)::int as n from animales where (madre_id = any(${hijos.map(h => h.id)}) or padre_id = any(${hijos.map(h => h.id)})) and borrado_en is null` : [{ n: 0 }]
  // ancestros a 2 niveles
  const mapa = new Map<string, FilaAnimal>([[base.id, base]])
  let frontera = [base.madreId, base.padreId].filter(Boolean) as string[]
  for (let nivel = 0; nivel < 2 && frontera.length; nivel++) {
    const fs = (await filas(tx, est, { ids: frontera })).map(r => aFila(r, hoy))
    fs.forEach(f => mapa.set(f.id, f))
    frontera = fs.flatMap(f => [f.madreId, f.padreId]).filter((x): x is string => !!x && !mapa.has(x))
  }
  const get = (x: string) => mapa.get(x)
  const madre = base.madreId ? get(base.madreId) : undefined, padre = base.padreId ? get(base.padreId) : undefined
  return {
    animal: { ...base, pesoNacer: extra.peso_nacer == null ? null : +extra.peso_nacer, origen: extra.origen, caravanaSenasa: extra.caravana_senasa, nacimientoAprox: extra.nacimiento_aprox, padreTexto: extra.padre_texto },
    eventos: ev.map(e => ({ id: e.id, tipo: e.tipo, fecha: iso(e.fecha)!, datos: e.datos, usuario: e.usuario })),
    crias,
    ancestros: {
      madre, padre,
      abuelaMaterna: madre?.madreId ? get(madre.madreId) : undefined, abueloMaterno: madre?.padreId ? get(madre.padreId) : undefined,
      abuelaPaterna: padre?.madreId ? get(padre.madreId) : undefined, abueloPaterno: padre?.padreId ? get(padre.padreId) : undefined,
    },
    nietos: n,
  }
}
