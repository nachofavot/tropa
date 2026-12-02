import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { listarPotreros } from '@/features/potreros/datos'
import { Manga, type FichaManga } from '@/features/manga/Manga'
import { activos, categoria, pesoA } from '@/domain/rodeo'

export default async function MangaPagina() {
  const c = await exigirContexto(), hoy = hoyAR(), est = c.establecimiento.id
  const { r, potreros } = await conUsuario(c.usuario.id, async tx => ({ r: await cargarRodeo(tx, est, hoy), potreros: await listarPotreros(tx, est) }))
  const nombres = new Map(potreros.map(p => [p.id as string, p.nombre as string]))
  const fichas: FichaManga[] = activos(r).filter(a => a.caravana).map(a => { const p = pesoA(a, hoy); const t = a.tactos[a.tactos.length - 1]
    return { id: a.id, caravana: a.caravana!, categoria: categoria(a, hoy), peso: p ? Math.round(p.kg) : null, pesoFecha: p?.fecha ?? null, potrero: a.potreroId ? nombres.get(a.potreroId) ?? null : null, prenada: t ? t.prenada : null } })
  return <>
    <div className="ph"><div><h1>Manga</h1><p>Elegí qué hacés y pasá los animales de a uno: caravana, dato y Enter</p></div></div>
    <Manga animales={fichas} potreros={potreros.map(p => ({ id: p.id, nombre: p.nombre }))} />
  </>
}
