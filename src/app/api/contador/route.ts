import ExcelJS from 'exceljs'
import { conUsuario } from '@/lib/db'
import { adminParaRuta } from '@/lib/rutas'
import { listarMovimientos } from '@/features/finanzas/datos'
import { listarCheques } from '@/features/finanzas/avanzadas'

/** Excel para el contador: movimientos del período, totales por categoría y cheques. */
export async function GET(req: Request) {
  const c = await adminParaRuta(); if (c instanceof Response) return c
  const u = new URL(req.url), desde = u.searchParams.get('desde') || '1900-01-01', hasta = u.searchParams.get('hasta') || '2999-12-31'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return new Response('Fechas inválidas', { status: 400 })
  const { movs, cheques } = await conUsuario(c.usuario.id, async tx => ({ movs: await listarMovimientos(tx, c.establecimiento.id, { desde, hasta }), cheques: await listarCheques(tx, c.establecimiento.id) }))
  const wb = new ExcelJS.Workbook(); wb.creator = 'Tropa'
  const dd = (f: string) => f.split('-').reverse().join('/')
  const m = wb.addWorksheet('Movimientos', { views: [{ state: 'frozen', ySplit: 1 }] })
  m.columns = [{ header: 'Fecha', width: 12 }, { header: 'Tipo', width: 10 }, { header: 'Categoría', width: 24 }, { header: 'Concepto', width: 44 }, { header: 'Monto', width: 16, style: { numFmt: '#,##0.00' } }, { header: 'Origen', width: 12 }]
  m.getRow(1).font = { bold: true }
  movs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach(x => m.addRow([dd(x.fecha), x.tipo === 'in' ? 'Ingreso' : 'Egreso', x.categoria, x.concepto, x.tipo === 'in' ? x.monto : -x.monto, x.origen]))
  const t = wb.addWorksheet('Por categoría')
  t.columns = [{ header: 'Categoría', width: 26 }, { header: 'Ingresos', width: 16, style: { numFmt: '#,##0.00' } }, { header: 'Egresos', width: 16, style: { numFmt: '#,##0.00' } }]
  t.getRow(1).font = { bold: true }
  for (const k of [...new Set(movs.map(x => x.categoria))].sort()) t.addRow([k, movs.filter(x => x.categoria === k && x.tipo === 'in').reduce((s, x) => s + x.monto, 0), movs.filter(x => x.categoria === k && x.tipo === 'out').reduce((s, x) => s + x.monto, 0)])
  const tot = t.addRow(['Total', movs.filter(x => x.tipo === 'in').reduce((s, x) => s + x.monto, 0), movs.filter(x => x.tipo === 'out').reduce((s, x) => s + x.monto, 0)]); tot.font = { bold: true }
  const ch = wb.addWorksheet('Cheques')
  ch.columns = [{ header: 'Vence', width: 12 }, { header: 'Tipo', width: 12 }, { header: 'Tercero', width: 24 }, { header: 'Banco', width: 16 }, { header: 'Número', width: 14 }, { header: 'Monto', width: 16, style: { numFmt: '#,##0.00' } }, { header: 'Estado', width: 12 }]
  ch.getRow(1).font = { bold: true }
  cheques.forEach(x => ch.addRow([dd(x.vencimiento), x.tipo === 'recibido' ? 'A cobrar' : 'A pagar', x.tercero, x.banco, x.numero, x.monto, x.estado]))
  return new Response(await wb.xlsx.writeBuffer(), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="tropa-contador-${desde}-a-${hasta}.xlsx"` } })
}
