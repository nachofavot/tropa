import Link from 'next/link'
export function Logo() {
  return (
    <Link className="logo" href="/ganaderia">
      <svg viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#3d5a2e" /><path d="M6.5 8.5c.5 4.2 3.4 6.6 7.5 6.6s7-2.4 7.5-6.6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M14 15.2v5.8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      Tropa
    </Link>
  )
}
