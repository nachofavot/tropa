import ExcelJS from 'exceljs'
import type { Tx } from '@/lib/db'
import { HOJAS, type Hoja } from '@/features/importar/plantilla'
import { textoEvento } from '@/features/animales/eventos'

const iso = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d))
const ddmm = (d: unknown) => { const [y, m, dd] = iso(d).split('-'); return `${dd}/${m}/${y}` }
const SANIDAD = ['vacuna', 'tratamiento', 'antiparasitario']
const EN_PLANILLA = new Set(['nacimiento', 'parto', 'pesada', 'venta', 'baja', ...SANIDAD])

/**
 * Exporta todo el campo a un Excel con las mismas hojas que la planilla modelo
 * (se puede volver a importar) más Potreros, Movimientos y Otros eventos.
 */
export async function exportarTodo(tx: Tx, est: string): Promise<ArrayBuffer> {
  const animales = await tx`select a.id, a.caravana, a.sexo, a.raza, a.nacimiento, a.nacimiento_aprox, a.madre_id, a.padre_id, a.padre_texto, a.peso_nacer, a.origen, a.estado, p.nombre as potrero
    from animales a left join potreros p on p.id = a.potrero_id
    where a.establecimiento_id = ${est} and a.borrado_en is null order by (a.estado = 'activo') desc, a.nacimiento, a.caravana`
  // etiqueta única por animal: la caravana, o una variante si se repite entre animales que ya salieron
  const etiqueta = new Map<string, string>(), usadas = new Set<string>()
  for (const a of animales) {
    const base = a.caravana || `SC-${String(a.id).slice(0, 6)}`
    let e = base, n = 2
    while (usadas.has(e)) e = `${base} (${n++})`
    usadas.add(e); etiqueta.set(a.id, e)
  }
  const eventos = await tx`select animal_id, tipo, fecha, datos from eventos where establecimiento_id = ${est} and borrado_en is null and animal_id is not null order by fecha, creado_en`

  const wb = new ExcelJS.Workbook(); wb.creator = 'Tropa'
  const hoja = (nombre: string, cols: readonly string[], filas: unknown[][]) => {
    const ws = wb.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.addRow([...cols]); ws.getRow(1).font = { bold: true }
    cols.forEach((c, i) => { ws.getColumn(i + 1).width = Math.max(14, c.length + 4) })
    filas.forEach(f => ws.addRow(f))
  }
  const info = wb.addWorksheet('Instrucciones'); info.getColumn(1).width = 100
  info.getCell('A1').value = `Respaldo completo exportado de Tropa el ${ddmm(new Date())}`; info.getCell('A1').font = { bold: true, size: 14 }
  info.getCell('A3').value = 'Las hojas Animales, Partos, Pesadas, Sanidad, Ventas y Bajas tienen el formato de la planilla modelo: este archivo se puede volver a importar.'
  info.getCell('A4').value = 'Potreros, Movimientos y Otros eventos son solo de consulta.'

  const filas: Record<Hoja, unknown[][]> = { Animales: [], Partos: [], Pesadas: [], Sanidad: [], Ventas: [], Bajas: [] }
  const nacimientos = new Set<string>()
  for (const a of animales) {
    if (a.madre_id) nacimientos.add(`${a.madre_id}:${iso(a.nacimiento)}`)
    filas.Animales.push([etiqueta.get(a.id), a.sexo, a.raza ?? '', ddmm(a.nacimiento), a.nacimiento_aprox ? 'SI' : 'NO',
      a.madre_id ? etiqueta.get(a.madre_id) ?? '' : '', a.padre_id ? etiqueta.get(a.padre_id) ?? '' : a.padre_texto ?? '',
      a.peso_nacer != null ? Number(a.peso_nacer) : '', a.origen === 'comprado' ? 'comprado' : 'nacido', a.estado, a.potrero ?? ''])
  }
  const otros: unknown[][] = []
  for (const e of eventos) {
    const c = etiqueta.get(e.animal_id); if (!c) continue
    const d = (e.datos || {}) as Record<string, unknown>, f = ddmm(e.fecha)
    if (e.tipo === 'parto') {
      if (nacimientos.has(`${e.animal_id}:${iso(e.fecha)}`)) continue // ya sale de la cría en Animales
      filas.Partos.push([c, f, d.cria_id ? etiqueta.get(String(d.cria_id)) ?? '' : d.cria_caravana ?? ''])
    } else if (e.tipo === 'pesada' && d.kg != null) filas.Pesadas.push([c, f, Number(d.kg)])
    else if (SANIDAD.includes(e.tipo) && d.producto) filas.Sanidad.push([c, f, d.producto, e.tipo])
    else if (e.tipo === 'venta') filas.Ventas.push([c, f, d.kg != null ? Number(d.kg) : '', d.precio_kg != null ? Number(d.precio_kg) : '', d.contraparte ?? '', d.dte ?? ''])
    else if (e.tipo === 'baja') filas.Bajas.push([c, f, d.causa ?? ''])
    else if (!EN_PLANILLA.has(e.tipo)) { const t = textoEvento({ tipo: e.tipo, datos: d as never }); otros.push([c, f, t.titulo, t.detalle]) }
  }
  for (const h of Object.keys(HOJAS) as Hoja[]) hoja(h, HOJAS[h], filas[h])

  const potreros = await tx`select p.nombre, p.uso, p.recurso, p.hectareas, (select count(*)::int from animales a where a.potrero_id = p.id and a.estado = 'activo' and a.borrado_en is null) as cabezas
    from potreros p where p.establecimiento_id = ${est} and p.borrado_en is null order by p.orden, p.nombre`
  hoja('Potreros', ['nombre', 'uso', 'recurso', 'hectareas', 'cabezas'], potreros.map(p => [p.nombre, p.uso, p.recurso ?? '', Number(p.hectareas), p.cabezas]))
  const movs = await tx`select m.fecha, m.tipo, c.nombre as categoria, m.concepto, m.monto, m.origen from movimientos_financieros m join categorias_fin c on c.id = m.categoria_id
    where m.establecimiento_id = ${est} and m.borrado_en is null order by m.fecha`
  hoja('Movimientos', ['fecha', 'tipo', 'categoria', 'concepto', 'monto', 'origen'], movs.map(m => [ddmm(m.fecha), m.tipo === 'in' ? 'ingreso' : 'egreso', m.categoria, m.concepto, Number(m.monto), m.origen]))
  hoja('Otros eventos', ['caravana', 'fecha', 'evento', 'detalle'], otros)
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
