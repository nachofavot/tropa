'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useCarga, type TipoCarga } from './CargaContext'
import { Icono } from '@/components/Icono'
import { CATEGORIAS } from '@/domain/tipos'
import * as A from './acciones'
import type { Resultado } from './datos'
import { FormMovimiento } from '@/features/finanzas/FormMovimiento'
import { FormLluvia, FormBalanceado, FormEscrita } from './FormsExtra'

type Datos = Awaited<ReturnType<typeof A.datosCarga>>

const MENU: [TipoCarga, string, string, string][] = [
  ['nacimiento', 'heart', 'Nacimiento', 'Parto de una vaca'],
  ['pesada', 'scale', 'Pesada', 'Un animal'],
  ['sanidad', 'shield', 'Vacuna o tratamiento', 'Uno o muchos animales'],
  ['potrero', 'map', 'Cambio de potrero', 'Mover animales'],
  ['tacto', 'heart', 'Tacto', 'Preñada o vacía'],
  ['destete', 'leaf', 'Destete', 'Terneros al pie'],
  ['compra', 'plus', 'Compra', 'Hacienda nueva'],
  ['venta', 'dollar', 'Venta', 'Con DT-e y comisión'],
  ['baja', 'alert', 'Baja', 'Muerte, robo o extravío'],
  ['movimiento', 'file', 'Gasto o ingreso', 'Movimiento de plata'],
  ['balanceado', 'box', 'Entrega de balanceado', 'Al encierre'],
  ['lluvia', 'rain', 'Lluvia', 'Milímetros'],
  ['escrita', 'spark', 'Cargar escribiendo', 'Como en un mensaje'],
]
const ACCION: Partial<Record<TipoCarga, (fd: FormData) => Promise<Resultado>>> = {
  nacimiento: A.accionNacimiento, pesada: A.accionPesada, sanidad: A.accionSanidad, potrero: A.accionPotrero, tacto: A.accionTacto,
  destete: A.accionDestete, compra: A.accionCompra, venta: A.accionVenta, baja: A.accionBaja, caravana: A.accionCaravana,
}

export function CargaDialog({ esAdmin }: { esAdmin: boolean }) {
  const { estado, abrir, cerrar, avisar } = useCarga()
  const ref = useRef<HTMLDialogElement>(null)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')
  const [pend, start] = useTransition()
  const router = useRouter()
  const tipo = estado.tipo

  useEffect(() => {
    const d = ref.current; if (!d) return
    if (tipo && !d.open) d.showModal()
    if (!tipo && d.open) d.close()
    setError('')
    if (tipo && !['menu', 'movimiento', 'lluvia', 'balanceado', 'escrita'].includes(tipo)) A.datosCarga(estado.ids).then(setDatos)
  }, [tipo, estado.ids])

  const enviar = (fd: FormData) => {
    const fn = tipo && ACCION[tipo]; if (!fn) return
    setError('')
    start(async () => {
      const r = await fn(fd)
      if (r.ok) { avisar(r.mensaje); cerrar(); router.refresh() } else setError(r.error)
    })
  }
  const pie = <><p className="warn" role="alert" style={{ margin: 0, minHeight: 1 }}>{error}</p><div className="right"><button type="button" onClick={cerrar}>Cancelar</button><button className="pri" disabled={pend}>{pend ? 'Guardando…' : 'Guardar'}</button></div></>
  const unoSolo = estado.ids.length === 1 ? datos?.seleccion[0]?.caravana ?? '' : ''

  return (
    <dialog ref={ref} id="dlg" onClose={cerrar} aria-label="Cargar">
      {tipo === 'menu' && (
        <div className="dlgc">
          <h2>¿Qué querés cargar?</h2>
          <div className="menu">{MENU.filter(([k]) => esAdmin || !['movimiento', 'compra', 'venta'].includes(k)).map(([k, i, t, d]) => <button type="button" key={k} onClick={() => abrir(k, estado.ids)}><i><Icono n={i} /></i><span><b>{t}</b><small>{d}</small></span></button>)}</div>
          <div className="right"><button type="button" onClick={cerrar}>Cerrar</button></div>
        </div>
      )}
      {tipo === 'movimiento' && <FormMovimiento cerrar={cerrar} />}
      {tipo === 'lluvia' && <FormLluvia cerrar={cerrar} avisar={avisar} />}
      {tipo === 'balanceado' && <FormBalanceado cerrar={cerrar} avisar={avisar} esAdmin={esAdmin} />}
      {tipo === 'escrita' && <FormEscrita cerrar={cerrar} avisar={avisar} />}
      {tipo && !['menu', 'movimiento', 'lluvia', 'balanceado', 'escrita'].includes(tipo) && !datos && <div className="dlgc"><p className="hint">Cargando…</p></div>}
      {tipo && !['menu', 'movimiento', 'lluvia', 'balanceado', 'escrita'].includes(tipo) && datos && (
        <form className="dlgc" action={enviar} key={tipo}>
          <Listas d={datos} />
          {tipo === 'nacimiento' && <>
            <h2>Nuevo nacimiento</h2>
            <label>Madre (caravana)<input name="madre" list="dl-madres" required autoComplete="off" defaultValue={unoSolo} placeholder="Ej.: 0177" /></label>
            <div className="two"><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label>
              <label>Sexo<select name="sexo"><option value="M">Macho</option><option value="H">Hembra</option></select></label></div>
            <div className="two"><label>Peso al nacer (kg)<input type="number" name="pesoNacer" min={10} max={70} defaultValue={33} required /></label>
              <label>Caravana del ternero<input name="caravana" placeholder="Vacío: provisoria" /></label></div>
            <div className="two"><label>Padre<select name="padreId"><option value="">Según el servicio de la madre</option>{datos.toros.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
              <label>Tipo de parto<select name="tipoParto"><option>Normal</option><option>Asistido</option><option>Cesárea</option></select></label></div>
            <label>Observaciones<input name="obs" placeholder="Opcional" /></label>
          </>}
          {tipo === 'pesada' && <>
            <h2>Pesada</h2>
            <label>Caravana<input name="caravana" list="dl-act" required autoComplete="off" defaultValue={unoSolo} /></label>
            <div className="two"><label>Peso (kg)<input type="number" name="kg" min={5} max={1500} step="0.5" required /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
          </>}
          {tipo === 'sanidad' && <>
            <h2>Vacuna o tratamiento</h2>
            <Selector d={datos} ids={estado.ids} def="categoria" />
            <div className="two"><label>Producto<input name="producto" list="dl-prod" required placeholder="Ej.: Aftosa" /></label>
              <label>Tipo<select name="tipo"><option value="vacuna">Vacuna</option><option value="tratamiento">Tratamiento</option><option value="antiparasitario">Antiparasitario</option></select></label></div>
            <div className="two"><label>Dosis (opcional)<input name="dosis" placeholder="Ej.: 5 ml" /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
          </>}
          {tipo === 'potrero' && <>
            <h2>Cambio de potrero</h2>
            <Selector d={datos} ids={estado.ids} def="potrero" />
            <div className="two"><label>Destino<select name="potreroId" required>{datos.potreros.map(p => <option key={p.id} value={p.id}>{p.nombre} · {p.uso}</option>)}</select></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
            {!datos.potreros.length && <p className="warn">Primero creá los potreros en Configuración.</p>}
          </>}
          {tipo === 'tacto' && <>
            <h2>Tacto</h2>
            <label>Caravana<input name="caravana" list="dl-hem" required autoComplete="off" defaultValue={unoSolo} /></label>
            <div className="two"><label>Resultado<select name="prenada"><option value="si">Preñada</option><option value="no">Vacía</option></select></label>
              <label>Condición corporal<select name="cc" defaultValue="3">{['2', '2.5', '3', '3.5', '4'].map(v => <option key={v} value={v}>{v.replace('.', ',')}</option>)}</select></label></div>
            <label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label>
          </>}
          {tipo === 'destete' && <>
            <h2>Destete</h2>
            <Selector d={datos} ids={estado.ids} def="categoria" categoriaDef="Ternero" />
            <div className="two"><label>Peso promedio (kg)<input type="number" name="kgPromedio" min={60} max={400} defaultValue={185} required /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
          </>}
          {tipo === 'compra' && <>
            <h2>Compra de hacienda</h2>
            <div className="two"><label>Cantidad<input type="number" name="cantidad" min={1} max={500} defaultValue={10} required /></label><label>Categoría<select name="categoria">{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select></label></div>
            <div className="two"><label>Peso promedio (kg)<input type="number" name="kgPromedio" min={30} max={1200} defaultValue={180} required /></label><label>Precio ($/kg)<input type="number" name="precioKg" min={1} required /></label></div>
            <div className="two"><label>Primera caravana<input name="primeraCaravana" required /></label><label>Potrero<select name="potreroId" required>{datos.potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label></div>
            <div className="two"><label>Raza<input name="raza" defaultValue="Angus negro" required /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
            <div className="two"><label>Vendedor<input name="vendedor" placeholder="Opcional" /></label><label>DT-e<input name="dte" placeholder="Opcional" /></label></div>
          </>}
          {tipo === 'venta' && <>
            <h2>Venta</h2>
            <Selector d={datos} ids={estado.ids} def="caravanas" />
            <div className="two"><label>Kg totales de la tropa<input type="number" name="kgTotal" min={1} placeholder="Vacío: último peso de cada uno" /></label><label>Precio ($/kg)<input type="number" name="precioKg" min={1} required /></label></div>
            <div className="two"><label>Comprador o consignataria<input name="contraparte" placeholder="Ej.: Consignataria del Litoral" /></label><label>Comisión (%)<input type="number" name="comisionPct" min={0} max={20} step="0.5" defaultValue={4} /></label></div>
            <div className="two"><label>DT-e<input name="dte" placeholder="Número de guía" /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
          </>}
          {tipo === 'baja' && <>
            <h2>Baja</h2>
            <label>Caravana<input name="caravana" list="dl-act" required autoComplete="off" defaultValue={unoSolo} /></label>
            <div className="two"><label>Motivo<select name="causa">{['Muerte por enfermedad', 'Muerte por accidente', 'Muerte en el parto', 'Muerte sin causa conocida', 'Robo', 'Extravío'].map(c => <option key={c}>{c}</option>)}</select></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
            <label>Detalle<input name="detalle" placeholder="Opcional" /></label>
          </>}
          {tipo === 'caravana' && <>
            <h2>Poner caravana · {unoSolo}</h2>
            <input type="hidden" name="animalId" value={estado.ids[0]} />
            <div className="two"><label>Caravana nueva<input name="caravana" required autoFocus /></label><label>Fecha<input type="date" name="fecha" defaultValue={datos.hoy} max={datos.hoy} required /></label></div>
          </>}
          {pie}
        </form>
      )}
    </dialog>
  )
}

function Listas({ d }: { d: Datos }) {
  return <>
    <datalist id="dl-act">{d.animales.filter(a => a.caravana).map(a => <option key={a.id} value={a.caravana!}>{a.categoria}{a.apodo ? ' ' + a.apodo : ''}</option>)}</datalist>
    <datalist id="dl-madres">{d.animales.filter(a => a.caravana && ['Vaca', 'Vaquillona'].includes(a.categoria)).map(a => <option key={a.id} value={a.caravana!}>{a.categoria}</option>)}</datalist>
    <datalist id="dl-hem">{d.animales.filter(a => a.caravana && ['Vaca', 'Vaquillona', 'Ternera'].includes(a.categoria)).map(a => <option key={a.id} value={a.caravana!}>{a.categoria}</option>)}</datalist>
    <datalist id="dl-prod">{['Aftosa', 'Brucelosis', 'Mancha y gangrena', 'Clostridiales', 'Ivermectina 1%', 'Doramectina', 'Vitaminas ADE', 'Antibiótico', 'Queratoconjuntivitis'].map(x => <option key={x} value={x} />)}</datalist>
  </>
}

/** Elegir animales por caravana, categoría o potrero (como en la v5). */
function Selector({ d, ids, def, categoriaDef }: { d: Datos; ids: string[]; def: 'caravanas' | 'categoria' | 'potrero'; categoriaDef?: string }) {
  const [modo, setModo] = useState<'ids' | 'caravanas' | 'categoria' | 'potrero'>(ids.length ? 'ids' : def)
  const [valor, setValor] = useState(ids.length ? ids.join(',') : '')
  const ops: [typeof modo, string][] = [...(ids.length ? [['ids', `Marcados (${ids.length})`] as [typeof modo, string]] : []), ['caravanas', 'Por caravana'], ['categoria', 'Por categoría'], ['potrero', 'Por potrero']]
  const cambiar = (m: typeof modo) => { setModo(m); setValor(m === 'ids' ? ids.join(',') : m === 'categoria' ? (categoriaDef || 'Vaca') : m === 'potrero' ? d.potreros[0]?.id ?? '' : '') }
  useEffect(() => { if (!ids.length && def !== 'caravanas') cambiar(def) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const cuenta = modo === 'categoria' ? d.animales.filter(a => a.categoria === valor).length : modo === 'potrero' ? d.animales.filter(a => a.potreroId === valor).length : null
  return <fieldset className="pk"><legend>Animales</legend>
    <div className="seg">{ops.map(([m, l]) => <label key={m}><input type="radio" name="sel_modo_ui" checked={modo === m} onChange={() => cambiar(m)} />{l}</label>)}</div>
    <input type="hidden" name="sel_modo" value={modo} />
    {modo === 'ids' && <><input type="hidden" name="sel_valor" value={valor} /><div className="chips">{d.seleccion.map(a => <span key={a.id} className="tag">{a.caravana}</span>)}</div></>}
    {modo === 'caravanas' && <input name="sel_valor" value={valor} onChange={e => setValor(e.target.value)} placeholder="Ej.: 0615, 0618, 0620" required autoComplete="off" />}
    {modo === 'categoria' && <select name="sel_valor" value={valor} onChange={e => setValor(e.target.value)}>{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select>}
    {modo === 'potrero' && <select name="sel_valor" value={valor} onChange={e => setValor(e.target.value)}>{d.potreros.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>}
    {cuenta != null && <p className="hint" style={{ margin: 0 }}>{cuenta} animales</p>}
  </fieldset>
}
