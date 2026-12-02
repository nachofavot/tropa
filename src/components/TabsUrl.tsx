import Link from 'next/link'
/** Pestañas como enlaces (?tab=…): se pueden compartir y funcionan sin JavaScript. */
export function TabsUrl({ base, items, activa, extra = '' }: { base: string; items: [string, string][]; activa: string; extra?: string }) {
  return <nav className="tabs" aria-label="Secciones">{items.map(([k, l]) => <Link key={k} href={`${base}?tab=${k}${extra}`} className="tablink" aria-current={k === activa ? 'page' : undefined} scroll={false}>{l}</Link>)}</nav>
}
