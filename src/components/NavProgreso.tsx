'use client'
import { useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

/** Barra fina arriba de todo apenas se toca un enlace, hasta que llega la pantalla nueva. */
export function NavProgreso() {
  const ruta = usePathname(), qs = useSearchParams()
  const [activa, setActiva] = useState(false)
  useEffect(() => { setActiva(false) }, [ruta, qs])
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const a = (e.target as HTMLElement).closest('a')
      if (!a || a.target || a.hasAttribute('download')) return
      const u = new URL(a.href, location.href)
      if (u.origin !== location.origin || u.pathname.startsWith('/api/') || (u.pathname === location.pathname && u.search === location.search)) return
      setActiva(true)
    }
    const envio = (e: SubmitEvent) => { const f = e.target as HTMLFormElement; if (f.method?.toLowerCase() === 'get' && !f.action.includes('/api/')) setActiva(true) }
    document.addEventListener('click', clic); document.addEventListener('submit', envio)
    return () => { document.removeEventListener('click', clic); document.removeEventListener('submit', envio) }
  }, [])
  return <div className={`navprog${activa ? ' on' : ''}`} aria-hidden="true" />
}
