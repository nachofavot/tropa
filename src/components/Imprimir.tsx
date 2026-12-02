'use client'
import { useEffect } from 'react'
/** Activa los botones con data-imprimir (para no tener que hacer cliente toda la página). */
export function Imprimir() {
  useEffect(() => { const f = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('[data-imprimir]')) window.print() }; document.addEventListener('click', f); return () => document.removeEventListener('click', f) }, [])
  return null
}
