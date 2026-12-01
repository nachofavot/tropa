import { notFound } from 'next/navigation'
import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { fichaAnimal } from '@/features/animales/consultas'
import { FichaVista } from '@/features/animales/FichaVista'
import { Icono } from '@/components/Icono'

export default async function PaginaAnimal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const c = await exigirContexto()
  const hoy = hoyAR()
  const f = await conUsuario(c.usuario.id, tx => fichaAnimal(tx, c.establecimiento.id, id, hoy))
  if (!f) notFound()
  return (
    <>
      <p style={{ margin: '0 0 12px' }}><Link href="/ganaderia" className="hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icono n="back" />Ganadería</Link></p>
      <FichaVista f={f} hoy={hoy} />
    </>
  )
}
