import Link from 'next/link'
export function Tag({ caravana, href }: { caravana: string; href?: string }) {
  return href ? <Link className="tag" href={href}>{caravana}</Link> : <span className="tag">{caravana}</span>
}
