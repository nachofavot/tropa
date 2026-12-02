'use client'
import { createContext, useCallback, useContext, useState } from 'react'

export type TipoCarga = 'menu' | 'nacimiento' | 'pesada' | 'sanidad' | 'potrero' | 'tacto' | 'destete' | 'compra' | 'venta' | 'baja' | 'movimiento' | 'caravana' | 'lluvia' | 'balanceado' | 'escrita'
interface Estado { tipo: TipoCarga | null; ids: string[] }
interface Ctx { estado: Estado; abrir: (tipo?: TipoCarga, ids?: string[]) => void; cerrar: () => void; avisar: (t: string) => void }

const C = createContext<Ctx | null>(null)
export const useCarga = () => { const c = useContext(C); if (!c) throw new Error('useCarga fuera de CargaProvider'); return c }

export function CargaProvider({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ tipo: null, ids: [] })
  const abrir = useCallback((tipo: TipoCarga = 'menu', ids: string[] = []) => setEstado({ tipo, ids }), [])
  const cerrar = useCallback(() => setEstado({ tipo: null, ids: [] }), [])
  const avisar = useCallback((t: string) => {
    const el = document.getElementById('toast'); if (!el) return
    el.textContent = t; el.classList.add('on'); window.clearTimeout((el as HTMLElement & { _t?: number })._t)
    ;(el as HTMLElement & { _t?: number })._t = window.setTimeout(() => el.classList.remove('on'), 3200)
  }, [])
  return <C.Provider value={{ estado, abrir, cerrar, avisar }}>{children}</C.Provider>
}
