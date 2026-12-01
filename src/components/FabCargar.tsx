'use client'
import { Icono } from './Icono'
import { useCarga } from '@/features/carga/CargaContext'

export function FabCargar() {
  const { abrir } = useCarga()
  return <button id="fab" className="fab" aria-label="Cargar datos" onClick={() => abrir('menu')}><Icono n="plus" size={20} />Cargar</button>
}
