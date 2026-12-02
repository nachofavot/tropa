'use client'
import { useRef, useTransition } from 'react'
import { useCarga } from '@/features/carga/CargaContext'

type R = { ok: boolean; mensaje?: string; error?: string }

/** Botón que corre una acción del servidor y avisa el resultado. */
export function BotonAccion({ accion, children, confirmar, className, titulo }: { accion: () => Promise<R>; children: React.ReactNode; confirmar?: string; className?: string; titulo?: string }) {
  const [pend, start] = useTransition(); const { avisar } = useCarga()
  return <button type="button" className={className} title={titulo} disabled={pend} onClick={() => { if (confirmar && !confirm(confirmar)) return; start(async () => { const r = await accion(); avisar(r.ok ? r.mensaje ?? 'Listo' : r.error ?? 'No se pudo') }) }}>{children}</button>
}

/** Formulario que corre una acción del servidor, avisa y se vacía si salió bien. */
export function FormAccion({ accion, children, className = 'form', limpiar = true }: { accion: (f: FormData) => Promise<R>; children: React.ReactNode; className?: string; limpiar?: boolean }) {
  const [pend, start] = useTransition(); const { avisar } = useCarga(); const ref = useRef<HTMLFormElement>(null)
  return <form ref={ref} className={className} aria-busy={pend} action={f => start(async () => { const r = await accion(f); avisar(r.ok ? r.mensaje ?? 'Listo' : r.error ?? 'No se pudo'); if (r.ok && limpiar) ref.current?.reset() })}>{children}</form>
}

/** Select que guarda al cambiar. */
export function SelectAccion({ accion, valor, opciones, etiqueta, className }: { accion: (v: string) => Promise<R>; valor: string; opciones: [string, string][]; etiqueta: string; className?: string }) {
  const [pend, start] = useTransition(); const { avisar } = useCarga()
  return <select aria-label={etiqueta} className={className} defaultValue={valor} disabled={pend} onChange={e => { const v = e.target.value; start(async () => { const r = await accion(v); avisar(r.ok ? r.mensaje ?? 'Guardado' : r.error ?? 'No se pudo') }) }}>
    {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
  </select>
}
