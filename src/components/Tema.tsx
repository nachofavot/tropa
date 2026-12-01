'use client'
import { useEffect, useState } from 'react'
import { Icono } from './Icono'

type Modo = 'claro' | 'oscuro' | 'sistema'
const CLAVE = 'tropa-tema'

function aplicar(m: Modo) {
  const oscuro = m === 'oscuro' || (m === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = oscuro ? 'dark' : 'light'
}

/** Se corre antes de pintar la página, para que no parpadee en blanco. */
export const SCRIPT_TEMA = `try{var m=localStorage.getItem('${CLAVE}')||'sistema';var o=m==='oscuro'||(m==='sistema'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=o?'dark':'light'}catch(e){}`

export function BotonTema() {
  const [modo, setModo] = useState<Modo>('sistema')
  useEffect(() => {
    let m: Modo = 'sistema'
    try { m = (localStorage.getItem(CLAVE) as Modo) || 'sistema' } catch { /* sin almacenamiento */ }
    setModo(m)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const cambio = () => { try { if ((localStorage.getItem(CLAVE) || 'sistema') === 'sistema') aplicar('sistema') } catch { /* nada */ } }
    mq.addEventListener('change', cambio)
    return () => mq.removeEventListener('change', cambio)
  }, [])
  const elegir = (m: Modo) => { setModo(m); try { localStorage.setItem(CLAVE, m) } catch { /* nada */ } aplicar(m) }
  return <div className="tema" role="radiogroup" aria-label="Apariencia">
    {([['claro', 'sun', 'Claro'], ['oscuro', 'moon', 'Oscuro'], ['sistema', 'monitor', 'Automático']] as const).map(([m, ic, t]) =>
      <button key={m} type="button" role="radio" aria-checked={modo === m} className={modo === m ? 'on' : ''} title={t} aria-label={`Modo ${t.toLowerCase()}`} onClick={() => elegir(m)}><Icono n={ic} /></button>)}
  </div>
}
