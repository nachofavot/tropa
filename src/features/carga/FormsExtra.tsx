'use client'
import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { previsualizarEscrita, cargarEscrita, type LineaEscrita } from './escrita'
import { lluviaAccion } from '@/features/campo/acciones'
import { opcionesExtra, entregaRapidaAccion } from './extra-acciones'
import { hoyCliente } from '@/lib/hoyCliente'

type R = { ok: boolean; mensaje?: string; error?: string }
function Pie({ pend, cerrar, error, texto = 'Guardar' }: { pend: boolean; cerrar: () => void; error: string; texto?: string }) {
  return <><p className="warn" role="alert" style={{ margin: 0, minHeight: 1 }}>{error}</p><div className="right"><button type="button" onClick={cerrar}>Cancelar</button><button className="pri" disabled={pend}>{pend ? 'Guardando…' : texto}</button></div></>
}
function useEnviar(cerrar: () => void, avisar: (t: string) => void) {
  const [pend, start] = useTransition(), [error, setError] = useState(''), router = useRouter()
  const enviar = (fn: () => Promise<R>) => start(async () => { setError(''); const r = await fn(); if (r.ok) { avisar(r.mensaje ?? 'Listo'); cerrar(); router.refresh() } else setError(r.error ?? 'No se pudo') })
  return { pend, error, enviar }
}

export function FormLluvia({ cerrar, avisar }: { cerrar: () => void; avisar: (t: string) => void }) {
  const [ops, setOps] = useState<Awaited<ReturnType<typeof opcionesExtra>> | null>(null); useEffect(() => { opcionesExtra().then(setOps) }, [])
  const { pend, error, enviar } = useEnviar(cerrar, avisar)
  return <form className="dlgc" action={f => enviar(() => lluviaAccion(f))}><h2>Lluvia</h2>
    <label>Fecha<input name="fecha" type="date" defaultValue={hoyCliente()} /></label>
    <label>Milímetros<input name="mm" inputMode="decimal" required autoFocus /></label>
    <label>Dónde<select name="potrero"><option value="">Pluviómetro del campo</option>{ops?.potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
    <Pie pend={pend} cerrar={cerrar} error={error} /></form>
}

export function FormBalanceado({ cerrar, avisar, esAdmin }: { cerrar: () => void; avisar: (t: string) => void; esAdmin: boolean }) {
  const [ops, setOps] = useState<Awaited<ReturnType<typeof opcionesExtra>> | null>(null); useEffect(() => { opcionesExtra().then(setOps) }, [])
  const { pend, error, enviar } = useEnviar(cerrar, avisar)
  if (ops && !ops.tandas.length) return <div className="dlgc"><h2>Entrega de balanceado</h2><p className="hint">No hay tandas de encierre abiertas. Creá una en Engorde.</p><div className="right"><button type="button" onClick={cerrar}>Cerrar</button></div></div>
  return <form className="dlgc" action={f => enviar(() => entregaRapidaAccion(f))}><h2>Entrega de balanceado</h2>
    <label>Tanda<select name="tanda">{ops?.tandas.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
    <label>Fecha<input name="fecha" type="date" defaultValue={hoyCliente()} /></label>
    <label>Kilos<input name="kg" inputMode="decimal" required autoFocus /></label>
    {esAdmin && <label>Costo total<input name="costo" inputMode="decimal" placeholder="Opcional" /></label>}
    <Pie pend={pend} cerrar={cerrar} error={error} /></form>
}

export function FormEscrita({ cerrar, avisar }: { cerrar: () => void; avisar: (t: string) => void }) {
  const [texto, setTexto] = useState(''), [vista, setVista] = useState<LineaEscrita[] | null>(null), [mirando, startV] = useTransition()
  const { pend, error, enviar } = useEnviar(cerrar, avisar)
  useEffect(() => { const t = setTimeout(() => { if (texto.trim()) startV(async () => setVista(await previsualizarEscrita(texto))); else setVista(null) }, 450); return () => clearTimeout(t) }, [texto])
  return <form className="dlgc" action={() => enviar(() => cargarEscrita(texto))}><h2>Cargar escribiendo</h2>
    <p className="hint">Un renglón por cosa, como lo dirías. Por ejemplo: «parió la 177 un macho de 35 kilos», «pesé la 318 con 210 kg», «vacuné las terneras contra aftosa», «moví los terneros al potrero 3», «murió la 205 de neumonía», «gasté 45.000 en gasoil».</p>
    <textarea rows={5} value={texto} onChange={e => setTexto(e.target.value)} aria-label="Qué pasó" autoFocus />
    {vista && <ul className="vista">{vista.map((l, i) => <li key={i} className={l.ok ? 'ok' : 'mal'}>{l.ok ? '✓' : '✗'} {l.texto}</li>)}</ul>}
    {mirando && <p className="hint">Leyendo…</p>}
    <Pie pend={pend} cerrar={cerrar} error={error} texto={`Cargar ${vista?.filter(l => l.ok).length ?? 0}`} /></form>
}
