import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarAnimales } from '@/features/animales/consultas'
import { listarPotreros } from '@/features/potreros/datos'
import { TablaAnimales } from '@/features/animales/TablaAnimales'
import { Kpi } from '@/components/Kpi'
import { CATEGORIAS, type Categoria, type Estado } from '@/domain/tipos'
import { TabsUrl } from '@/components/TabsUrl'
import { OtrasPestanas } from './pestanas'

const Encabezado = () => <div className="ph"><div><h1>Ganadería</h1><p>Todos los animales del campo, con su caravana, genealogía y estado</p></div></div>
const TabsGan = ({ tab, esAdmin }: { tab: string; esAdmin: boolean }) => <TabsUrl base="/ganaderia" activa={tab} items={[['animales', 'Animales'], ['movimientos', 'Movimientos'], ['pesadas', 'Pesadas'], ['recuento', 'Recuento a campo'], ...(esAdmin ? [['existencias', 'Guías y existencias'] as [string, string]] : [])]} />

export default async function Ganaderia({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const tab = sp.tab || 'animales'
  if (tab !== 'animales') return <><Encabezado /><TabsGan tab={tab} esAdmin={(await exigirContexto()).rol === 'admin'} /><OtrasPestanas tab={tab} sp={sp} /></>
  const c = await exigirContexto()
  const hoy = hoyAR()
  const filtro = { q: sp.q || '', categoria: (sp.cat || '') as Categoria | '', estado: (sp.est ?? 'activo') as Estado | '', potreroId: sp.pot || '' }
  const [filas, todos, potreros] = await conUsuario(c.usuario.id, async tx => [
    await listarAnimales(tx, c.establecimiento.id, filtro, hoy),
    await listarAnimales(tx, c.establecimiento.id, { estado: 'activo' }, hoy),
    await listarPotreros(tx, c.establecimiento.id),
  ] as const)
  const cuenta = (k: Categoria) => todos.filter(a => a.categoria === k).length
  return (
    <>
      <Encabezado />
      <div className="kg">
        <Kpi label="Cabezas" value={String(todos.length)} icono="tag" />
        <Kpi label="Vacas" value={String(cuenta('Vaca'))} icono="heart" />
        <Kpi label="Vaquillonas" value={String(cuenta('Vaquillona'))} icono="leaf" />
        <Kpi label="Toros" value={String(cuenta('Toro'))} icono="shield" />
        <Kpi label="Terneros" value={String(cuenta('Ternero'))} icono="scale" />
        <Kpi label="Terneras" value={String(cuenta('Ternera'))} icono="scale" />
      </div>
      <TabsGan tab="animales" esAdmin={c.rol === 'admin'} />
      <section className="card">
        <form className="tools" method="get">
          <input type="search" name="q" defaultValue={filtro.q} placeholder="Buscar caravana, apodo o madre" aria-label="Buscar" />
          <select name="cat" defaultValue={filtro.categoria} aria-label="Categoría"><option value="">Todas las categorías</option>{CATEGORIAS.map(k => <option key={k}>{k}</option>)}</select>
          <select name="est" defaultValue={filtro.estado} aria-label="Estado"><option value="activo">En el rodeo</option><option value="vendido">Vendidos</option><option value="baja">Bajas</option><option value="">Todos</option></select>
          <select name="pot" defaultValue={filtro.potreroId} aria-label="Potrero"><option value="">Todos los potreros</option>{potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <button>Filtrar</button>
        </form>
        <TablaAnimales filas={filas} hoy={hoy} esAdmin={c.rol === 'admin'} />
      </section>
    </>
  )
}
