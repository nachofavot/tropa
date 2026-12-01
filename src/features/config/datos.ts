import type { Tx } from '@/lib/db'

export interface Miembro { id: string; usuarioId: string; nombre: string | null; email: string | null; rol: 'admin' | 'empleado' }

export async function listarMiembros(tx: Tx, est: string): Promise<Miembro[]> {
  return (await tx`select id, usuario_id, nombre, email, rol from miembros where establecimiento_id = ${est} and borrado_en is null order by creado_en`)
    .map(r => ({ id: r.id, usuarioId: r.usuario_id, nombre: r.nombre, email: r.email, rol: r.rol }))
}

/** Cambia el rol o quita a un miembro, sin dejar nunca el campo sin administradores. */
export async function cambiarMiembro(tx: Tx, est: string, id: string, cambio: { rol: 'admin' | 'empleado' } | { quitar: true }): Promise<{ ok: true } | { ok: false; error: string }> {
  const [m] = await tx`select rol from miembros where id = ${id} and establecimiento_id = ${est} and borrado_en is null`
  if (!m) return { ok: false, error: 'Ese usuario ya no es parte del campo' }
  const sacaAdmin = m.rol === 'admin' && ('quitar' in cambio || cambio.rol !== 'admin')
  if (sacaAdmin) {
    const [n] = await tx`select count(*)::int n from miembros where establecimiento_id = ${est} and rol = 'admin' and borrado_en is null`
    if (n.n <= 1) return { ok: false, error: 'Tiene que quedar al menos un administrador' }
  }
  if ('quitar' in cambio) await tx`update miembros set borrado_en = now() where id = ${id}`
  else await tx`update miembros set rol = ${cambio.rol} where id = ${id}`
  return { ok: true }
}

export async function guardarEstablecimiento(tx: Tx, est: string, d: { nombre: string; renspa: string | null; cuig: string | null; localidad: string | null }) {
  if (!d.nombre.trim()) return { ok: false as const, error: 'Poné el nombre del campo' }
  await tx`update establecimientos set nombre = ${d.nombre.trim()}, renspa = ${d.renspa}, cuig = ${d.cuig}, localidad = ${d.localidad} where id = ${est}`
  return { ok: true as const }
}

const TABLAS: Record<string, string> = { animales: 'un animal', eventos: 'un evento', potreros: 'un potrero', movimientos_financieros: 'un movimiento de plata', miembros: 'un usuario', establecimientos: 'los datos del campo', operaciones_hacienda: 'una operación de hacienda', operacion_items: 'un animal de una operación', categorias_fin: 'una categoría', caravanas_historial: 'una caravana' }
const EVENTO: Record<string, string> = { nacimiento: 'un nacimiento', parto: 'un parto', pesada: 'una pesada', vacuna: 'una vacuna', tratamiento: 'un tratamiento', antiparasitario: 'un antiparasitario', tacto: 'un tacto', servicio: 'un servicio', destete: 'un destete', cambio_potrero: 'un cambio de potrero', compra: 'una compra', venta: 'una venta', baja: 'una baja', observacion: 'una observación', senalada: 'una señalada', caravana: 'un cambio de caravana' }

export interface Actividad { en: string; quien: string; texto: string }

/** La auditoría, traducida a frases ("Nacho cargó una pesada en 0631"). */
export async function listarActividad(tx: Tx, est: string, limite = 200): Promise<Actividad[]> {
  const filas = await tx`select a.en, a.tabla, a.accion, a.antes, a.despues, coalesce(m.nombre, m.email, 'Alguien') as quien,
      an.caravana as caravana
    from auditoria a
    left join miembros m on m.usuario_id = a.usuario_id and m.establecimiento_id = a.establecimiento_id
    left join animales an on an.id = coalesce((a.despues->>'animal_id')::uuid, case when a.tabla = 'animales' then a.fila_id end)
    where a.establecimiento_id = ${est} order by a.en desc, a.id desc limit ${limite}`
  return filas.map(r => {
    const d = (r.despues || r.antes || {}) as Record<string, unknown>
    const borrado = r.accion === 'DELETE' || (r.accion === 'UPDATE' && !r.antes?.borrado_en && r.despues?.borrado_en)
    const verbo = borrado ? 'borró' : r.accion === 'INSERT' ? 'cargó' : 'editó'
    let que = r.tabla === 'eventos' ? EVENTO[String(d.tipo)] ?? 'un evento' : TABLAS[r.tabla] ?? r.tabla
    if (r.tabla === 'potreros' || r.tabla === 'movimientos_financieros') que += ` (${d.nombre ?? d.concepto})`
    const en = r.caravana ? (r.tabla === 'animales' ? ` ${r.caravana}` : ` en ${r.caravana}`) : ''
    if (r.tabla === 'animales') que = 'el animal'
    return { en: (r.en as Date).toISOString(), quien: String(r.quien).split('@')[0], texto: `${verbo} ${que}${en}` }
  })
}
