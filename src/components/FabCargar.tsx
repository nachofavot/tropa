'use client'
import { Icono } from './Icono'

export function FabCargar({ onAbrir }: { onAbrir?: () => void }) {
  return <button id="fab" className="fab" aria-label="Cargar datos" onClick={onAbrir}><Icono n="plus" size={20} />Cargar</button>
}
