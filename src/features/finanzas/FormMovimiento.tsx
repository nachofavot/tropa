'use client'
import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { guardarMovimientoAccion, borrarMovimientoAccion, categoriasAccion } from './acciones'
import { useCarga } from '@/features/carga/CargaContext'
import { hoyCliente } from '@/lib/hoyCliente'

export interface MovEditable { id?: string; fecha: string; tipo: 'in' | 'out'; categoria: string; concepto: string; monto: number }

export function FormMovimiento({ cerrar, inicial }: { cerrar: () => void; inicial?: MovEditable }) {
  const [cats, setCats] = useState<{ nombre: string; tipo: 'in' | 'out' }[]>([])
  const [tipo, setTipo] = useState<'in' | 'out'>(inicial?.tipo ?? 'out')
  const [error, setError] = useState('')
  const [pend, start] = useTransition()
  const { avisar } = useCarga()
  const router = useRouter()
  useEffect(() => { categoriasAccion().then(setCats).catch(() => setError('Solo un administrador puede cargar plata')) }, [])
  const enviar = (fd: FormData) => start(async () => { const r = await guardarMovimientoAccion(fd); if (r.ok) { avisar(r.mensaje); cerrar(); router.refresh() } else setError(r.error) })
  const borrar = () => { if (!inicial?.id || !confirm('¿Eliminar este movimiento?')) return; start(async () => { const r = await borrarMovimientoAccion(inicial.id!); avisar(r.ok ? r.mensaje : r.error); cerrar(); router.refresh() }) }
  return (
    <form className="dlgc" action={enviar}>
      <h2>{inicial?.id ? 'Editar movimiento' : 'Gasto o ingreso'}</h2>
      {inicial?.id && <input type="hidden" name="id" value={inicial.id} />}
      <div className="two">
        <label>Tipo<select name="tipo" value={tipo} onChange={e => setTipo(e.target.value as 'in' | 'out')}><option value="out">Egreso</option><option value="in">Ingreso</option></select></label>
        <label>Categoría<select name="categoria" defaultValue={inicial?.categoria} key={tipo + cats.length}>{cats.filter(c => c.tipo === tipo).map(c => <option key={c.nombre}>{c.nombre}</option>)}</select></label>
      </div>
      <label>Concepto<input name="concepto" required defaultValue={inicial?.concepto} placeholder="Ej.: 30 rollos de alfalfa" /></label>
      <div className="two">
        <label>Monto ($)<input name="monto" type="number" min={1} step="0.01" required defaultValue={inicial?.monto} inputMode="decimal" /></label>
        <label>Fecha<input type="date" name="fecha" required defaultValue={inicial?.fecha ?? hoyCliente()} /></label>
      </div>
      <p className="warn" role="alert" style={{ margin: 0 }}>{error}</p>
      <div className="right">{inicial?.id && <button type="button" onClick={borrar} style={{ marginRight: 'auto' }}>Eliminar</button>}<button type="button" onClick={cerrar}>Cancelar</button><button className="pri" disabled={pend}>Guardar</button></div>
    </form>
  )
}
