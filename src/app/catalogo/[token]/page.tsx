import { notFound } from 'next/navigation'
import { sqlCliente } from '@/lib/db'
import { Logo } from '@/components/Logo'
import { formatoFecha, formatoPlata } from '@/lib/formato'

export const dynamic = 'force-dynamic'
interface Cat { titulo: string; notas: string | null; precio_kg: number | null; campo: string; localidad: string | null; animales: { caravana: string; sexo: string; raza: string | null; nacimiento: string; kg: number | null }[] }

/** Catálogo de venta público: lo ve cualquiera con el enlace, solo con los datos necesarios. */
export default async function Catalogo({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f]{32}$/.test(token)) notFound()
  const sql = sqlCliente()
  const [f] = await sql.begin(async tx => { await tx`set local role anon`; return tx`select catalogo_publico(${token}) c` })
  const c = f?.c as Cat | null
  if (!c) notFound()
  const kgTot = c.animales.reduce((s, a) => s + (a.kg ?? 0), 0)
  return <main className="publico">
    <header><Logo /><span className="note">Catálogo compartido</span></header>
    <h1>{c.titulo}</h1>
    <p>{c.campo}{c.localidad ? ` · ${c.localidad}` : ''} · {c.animales.length} animales{kgTot ? ` · ${Math.round(kgTot / c.animales.filter(a => a.kg).length)} kg promedio` : ''}{c.precio_kg ? ` · ${formatoPlata(Number(c.precio_kg))} por kg` : ''}</p>
    {c.notas && <p>{c.notas}</p>}
    <section className="card"><div className="scroll"><table className="stack"><thead><tr><th>Caravana</th><th>Sexo</th><th>Raza</th><th>Nacimiento</th><th className="n">Último peso</th></tr></thead><tbody>
      {c.animales.map(a => <tr key={a.caravana}><td>{a.caravana}</td><td>{a.sexo === 'H' ? 'Hembra' : 'Macho'}</td><td>{a.raza ?? '—'}</td><td>{formatoFecha(String(a.nacimiento).slice(0, 10))}</td><td className="n">{a.kg ? `${Math.round(a.kg)} kg` : '—'}</td></tr>)}
    </tbody></table></div></section>
  </main>
}
