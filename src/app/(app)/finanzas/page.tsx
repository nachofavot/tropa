import { redirect } from 'next/navigation'
import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarMovimientos, resumen, categorias } from '@/features/finanzas/datos'
import { Kpi } from '@/components/Kpi'
import { formatoPlata } from '@/lib/formato'
import { TablaMovimientos } from '@/features/finanzas/TablaMovimientos'

export default async function Finanzas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await exigirContexto()
  if (c.rol !== 'admin') redirect('/ganaderia')
  const sp = await searchParams
  const f = { q: sp.q || '', tipo: (sp.tipo || '') as 'in' | 'out' | '', categoria: sp.cat || '' }
  const [movs, r, cats] = await conUsuario(c.usuario.id, async tx => [await listarMovimientos(tx, c.establecimiento.id, f), await resumen(tx, c.establecimiento.id, hoyAR()), await categorias(tx, c.establecimiento.id)] as const)
  return (
    <>
      <div className="ph"><div><h1>Finanzas</h1><p>Ingresos y egresos del campo</p></div></div>
      <div className="kg">
        <Kpi label="Ingresos · 12 meses" value={formatoPlata(r.ingresos)} icono="down" tono="t2" />
        <Kpi label="Egresos · 12 meses" value={formatoPlata(r.egresos)} icono="file" tono="t4" />
        <Kpi label="Resultado · 12 meses" value={formatoPlata(r.resultado)} icono="dollar" />
        <Kpi label="Movimientos" value={String(movs.length)} icono="file" sub="con el filtro actual" />
      </div>
      <section className="card">
        <form className="tools" method="get">
          <input type="search" name="q" defaultValue={f.q} placeholder="Buscar concepto" aria-label="Buscar concepto" />
          <select name="tipo" defaultValue={f.tipo} aria-label="Tipo"><option value="">Ingresos y egresos</option><option value="in">Ingresos</option><option value="out">Egresos</option></select>
          <select name="cat" defaultValue={f.categoria} aria-label="Categoría"><option value="">Todas las categorías</option>{cats.map(x => <option key={x.id}>{x.nombre}</option>)}</select>
          <button>Filtrar</button>
        </form>
        <TablaMovimientos movs={movs} />
      </section>
    </>
  )
}
