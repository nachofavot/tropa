'use server'
import { revalidatePath } from 'next/cache'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'

export async function borrarEvento(eventoId: string, animalId: string) {
  const c = await exigirContexto()
  await conUsuario(c.usuario.id, tx => tx`update eventos set borrado_en = now() where id = ${eventoId} and establecimiento_id = ${c.establecimiento.id}`)
  revalidatePath(`/animal/${animalId}`)
  return { ok: true as const, mensaje: 'Registro borrado' }
}

const tx_ = (f: FormData, k: string) => String(f.get(k) || '').trim()

/** Edita los datos fijos del animal. La caravana visual se cambia con su propio evento para no perder la trazabilidad. */
export async function editarAnimal(id: string, f: FormData) {
  const c = await exigirContexto(), est = c.establecimiento.id
  const r = await conUsuario(c.usuario.id, async tx => {
    const [a] = await tx`select id, sexo, nacimiento from animales where id = ${id} and establecimiento_id = ${est} and borrado_en is null`
    if (!a) return { ok: false as const, error: 'No se encontró el animal' }
    const buscar = async (car: string) => car ? (await tx`select id, sexo from animales where establecimiento_id = ${est} and lower(caravana) = lower(${car}) and borrado_en is null and id <> ${id} order by (estado = 'activo') desc limit 1`)[0] : null
    const madreCar = tx_(f, 'madre'), padreTxt = tx_(f, 'padre')
    const madre = await buscar(madreCar)
    if (madreCar && (!madre || madre.sexo !== 'H')) return { ok: false as const, error: `No hay una hembra con la caravana ${madreCar}` }
    const padre = await buscar(padreTxt)
    const nac = tx_(f, 'nacimiento')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nac)) return { ok: false as const, error: 'Fecha de nacimiento inválida' }
    const pn = tx_(f, 'pesoNacer') ? Number(tx_(f, 'pesoNacer').replace(',', '.')) : null
    await tx`update animales set caravana_senasa = ${tx_(f, 'senasa') || null}, apodo = ${tx_(f, 'apodo') || null}, raza = ${tx_(f, 'raza') || null},
      nacimiento = ${nac}, nacimiento_aprox = ${f.get('aprox') === 'on'}, madre_id = ${madre?.id ?? null},
      padre_id = ${padre && padre.sexo === 'M' ? padre.id : null}, padre_texto = ${padre && padre.sexo === 'M' ? null : padreTxt || null},
      peso_nacer = ${pn}, es_toro = ${a.sexo === 'M' && f.get('toro') === 'on'}, reposicion = ${a.sexo === 'H' && f.get('repo') === 'on'}
      where id = ${id}`
    return { ok: true as const, mensaje: 'Datos guardados' }
  })
  if (r.ok) revalidatePath(`/animal/${id}`)
  return r
}

/** Sube la foto del animal a Supabase Storage (carpeta del campo). */
export async function subirFoto(id: string, f: FormData) {
  const c = await exigirContexto()
  const archivo = f.get('foto')
  if (!(archivo instanceof File) || !archivo.size) return { ok: false as const, error: 'Elegí una foto' }
  if (archivo.size > 8 * 1024 * 1024) return { ok: false as const, error: 'La foto pesa más de 8 MB' }
  const { modoPrueba } = await import('@/lib/modo')
  if (modoPrueba()) return { ok: false as const, error: 'Las fotos se guardan solo en la página publicada' }
  const { supabaseServidor } = await import('@/lib/supabase/server')
  const ext = (archivo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ruta = `${c.establecimiento.id}/animales/${id}-${Date.now()}.${ext}`
  const { error } = await (await supabaseServidor()).storage.from('fotos').upload(ruta, archivo, { contentType: archivo.type || 'image/jpeg' })
  if (error) return { ok: false as const, error: 'No se pudo subir la foto' }
  await conUsuario(c.usuario.id, tx => tx`update animales set foto_path = ${ruta} where id = ${id} and establecimiento_id = ${c.establecimiento.id}`)
  revalidatePath(`/animal/${id}`)
  return { ok: true as const, mensaje: 'Foto guardada' }
}
