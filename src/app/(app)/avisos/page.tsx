import Link from 'next/link'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { cargarRodeo } from '@/features/rodeo/cargar'
import { calcularAvisos } from '@/features/avisos/calcular'
import { ListaAvisos } from '@/features/avisos/ListaAvisos'

export default async function Avisos() {
  const c = await exigirContexto(), hoy = hoyAR()
  const avisos = await conUsuario(c.usuario.id, async tx => calcularAvisos(tx, c.establecimiento.id, await cargarRodeo(tx, c.establecimiento.id, hoy), c.establecimiento.config, c.rol === 'admin'))
  return <>
    <div className="ph"><div><h1>Avisos</h1><p>Lo que el sistema detectó en el rodeo, los trabajos, el stock, las máquinas{c.rol === 'admin' ? ' y los cheques' : ''}</p></div></div>
    <section className="card"><ListaAvisos avisos={avisos} />
      {c.rol === 'admin' && <p className="note" style={{ marginTop: 12 }}>Elegí qué avisos ver en <Link href="/configuracion/avisos">Configuración → Avisos</Link>.</p>}</section>
  </>
}
