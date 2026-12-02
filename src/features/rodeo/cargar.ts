import type { Tx } from '@/lib/db'
import { armarRodeo, type AnimalFila, type EventoR, type Rodeo } from '@/domain/rodeo'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))

/** Trae todo el rodeo (animales y eventos) en dos consultas y arma la foto en memoria. */
export async function cargarRodeo(tx: Tx, est: string, hoy: string): Promise<Rodeo> {
  const [as, evs] = await Promise.all([
    tx`select id, caravana, apodo, sexo, raza, nacimiento, nacimiento_aprox, madre_id, padre_id, padre_texto, es_toro, estado, potrero_id, peso_nacer, origen, reposicion
       from animales where establecimiento_id = ${est} and borrado_en is null`,
    tx`select id, animal_id, tipo, fecha, datos from eventos where establecimiento_id = ${est} and borrado_en is null and animal_id is not null`,
  ])
  const filas: AnimalFila[] = as.map(a => ({
    id: a.id, caravana: a.caravana, apodo: a.apodo, sexo: a.sexo, raza: a.raza, nacimiento: iso(a.nacimiento), nacimientoAprox: a.nacimiento_aprox,
    madreId: a.madre_id, padreId: a.padre_id, padreTexto: a.padre_texto, esToro: a.es_toro, estado: a.estado, potreroId: a.potrero_id,
    pesoNacer: a.peso_nacer == null ? null : Number(a.peso_nacer), origen: a.origen, reposicion: !!a.reposicion,
  }))
  const eventos: EventoR[] = evs.map(e => ({ id: e.id, animalId: e.animal_id, tipo: e.tipo, fecha: iso(e.fecha), datos: (e.datos || {}) as Record<string, unknown> }))
  return armarRodeo(filas, eventos, hoy)
}
