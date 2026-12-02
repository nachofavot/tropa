import { notFound } from 'next/navigation'
import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { fichaAnimal } from '@/features/animales/consultas'
import { FichaVista } from '@/features/animales/FichaVista'
import { Icono } from '@/components/Icono'
import { FichaExtras } from '@/features/animales/FichaExtras'
import { modoPrueba } from '@/lib/modo'
import { supabaseServidor } from '@/lib/supabase/server'

export default async function PaginaAnimal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const c = await exigirContexto()
  const hoy = hoyAR()
  const [f, extra] = await conUsuario(c.usuario.id, async tx => [await fichaAnimal(tx, c.establecimiento.id, id, hoy),
    (await tx`select a.caravana_senasa, a.apodo, a.raza, a.nacimiento, a.nacimiento_aprox, a.peso_nacer::float pn, a.es_toro, a.reposicion, a.sexo, a.foto_path, a.padre_texto,
      m.caravana madre, p.caravana padre from animales a left join animales m on m.id = a.madre_id left join animales p on p.id = a.padre_id where a.id = ${id} and a.establecimiento_id = ${c.establecimiento.id}`)[0]] as const)
  if (!f || !extra) notFound()
  let foto: string | null = null
  if (extra.foto_path && !modoPrueba()) foto = (await (await supabaseServidor()).storage.from('fotos').createSignedUrl(extra.foto_path, 3600)).data?.signedUrl ?? null
  const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
  return (
    <>
      <p style={{ margin: '0 0 12px' }}><Link href="/ganaderia" className="hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icono n="back" />Ganadería</Link></p>
      <FichaVista f={f} hoy={hoy} />
      <FichaExtras foto={foto} d={{ id, sexo: extra.sexo, senasa: extra.caravana_senasa, apodo: extra.apodo, raza: extra.raza, nacimiento: iso(extra.nacimiento), aprox: extra.nacimiento_aprox, madre: extra.madre ?? '', padre: extra.padre ?? extra.padre_texto ?? '', pesoNacer: extra.pn, esToro: extra.es_toro, reposicion: extra.reposicion }} />
    </>
  )
}
