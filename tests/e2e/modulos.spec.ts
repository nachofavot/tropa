import { test, expect, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { registrarYCrearCampo } from './util'
import { libroCon } from '../domain/libro'

async function abrir(page: Page, url: string, titulo: string) {
  await page.goto(url)
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
  await expect(page.getByText('Application error')).toHaveCount(0)
}

test('todas las pantallas abren con un campo vacío', async ({ page }) => {
  await registrarYCrearCampo(page)
  await abrir(page, '/inicio', 'Inicio')
  for (const t of ['servicio', 'paricion', 'genetico', 'descarte', 'reposicion', 'toros', 'madres', 'campanias']) await abrir(page, `/reproduccion?tab=${t}`, 'Reproducción')
  for (const t of ['calendario', 'plan', 'insumos', 'mortandad']) await abrir(page, `/sanidad?tab=${t}`, 'Sanidad')
  await abrir(page, '/engorde', 'Engorde a corral')
  await abrir(page, '/avisos', 'Avisos')
  for (const t of ['mapa', 'lluvias', 'pasto']) await abrir(page, `/potreros?tab=${t}`, 'Potreros')
  for (const t of ['animales', 'movimientos', 'pesadas', 'recuento', 'existencias']) await abrir(page, `/ganaderia?tab=${t}`, 'Ganadería')
  await abrir(page, '/manga', 'Manga')
  for (const t of ['resumen', 'movimientos', 'campanias', 'presupuesto', 'cheques', 'contador']) await abrir(page, `/finanzas?tab=${t}`, 'Finanzas')
  await abrir(page, '/finanzas?tab=resumen&moneda=usd', 'Finanzas')
  await abrir(page, '/maquinaria', 'Maquinaria')
  for (const t of ['resumen', 'indicadores', 'tiempo', 'simulador', 'informe']) await abrir(page, `/reportes?tab=${t}`, 'Reportes')
  for (const t of ['precios', 'avisos']) await abrir(page, `/configuracion/${t}`, 'Configuración')
})

test('manga, carga escrita y catálogo público con un rodeo cargado', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await registrarYCrearCampo(page)
  const xlsx = '/tmp/rodeo-manga.xlsx'
  writeFileSync(xlsx, Buffer.from(await libroCon({ Animales: [
    ['0177', 'H', 'Angus', '23/08/2015', 'NO', '', '', 37, 'nacido', 'activo', 'Potrero 1'],
    ['0500', 'M', 'Angus', '10/09/2025', 'NO', '0177', '', 33, 'nacido', 'activo', 'Potrero 1'],
  ] })))
  await page.goto('/configuracion/importar')
  await page.getByLabel('Planilla completa').setInputFiles(xlsx)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.locator('#toast')).toContainText('Importados 2 animales')

  await page.goto('/engorde')
  await page.getByRole('button', { name: 'Crear tanda' }).click()
  await page.waitForURL(/\/engorde\/[0-9a-f-]+/)
  await page.getByRole('checkbox', { name: 'Elegir 0500' }).check()
  await page.getByRole('button', { name: 'Entrar los elegidos' }).click()
  await expect(page.locator('#toast')).toContainText('Entró 1 animal')
  await expect(page.getByRole('link', { name: '0500' })).toBeVisible()

  await page.goto('/manga')
  await page.getByLabel('Caravana').fill('0500')
  await expect(page.locator('#ficha-manga')).toContainText('Ternero')
  await page.getByLabel('Peso (kg)').fill('182')
  await page.getByRole('button', { name: 'Guardar y siguiente' }).click()
  await expect(page.getByText('0500 · Pesar · 182 kg')).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0)

  await page.goto('/inicio')
  await page.getByRole('button', { name: 'Cargar' }).click()
  await page.getByRole('button', { name: /Cargar escribiendo/ }).click()
  await page.getByLabel('Qué pasó').fill('pesé la 500 con 190 kg\nhola')
  await expect(page.getByText('✓ Pesada: 0500 con 190 kg')).toBeVisible()
  await expect(page.getByText('✗ No entendí: "hola"')).toBeVisible()
  await page.getByRole('button', { name: 'Cargar 1' }).click()
  await expect(page.locator('#toast')).toContainText('Se cargó 1 renglón')
  await page.goto('/ganaderia?tab=pesadas')
  await expect(page.getByRole('cell', { name: '190 kg' })).toBeVisible()

  await page.goto('/ganaderia')
  await page.locator('tr[data-caravana="0500"] input[type=checkbox]').check()
  page.once('dialog', d => d.accept('Terneros de prueba'))
  await page.getByRole('button', { name: 'Armar catálogo' }).click()
  await expect(page.locator('#toast')).toContainText('Catálogo creado')
  const url = await page.evaluate(() => navigator.clipboard.readText())
  const anon = await page.context().browser()!.newPage()
  await anon.goto(url)
  await expect(anon.getByRole('heading', { name: 'Terneros de prueba' })).toBeVisible()
  await expect(anon.getByRole('cell', { name: '0500' })).toBeVisible()
  await anon.close()
})

test('agendar un trabajo, crear el servicio y una tanda de encierre', async ({ page }) => {
  await registrarYCrearCampo(page)
  await page.goto('/sanidad?tab=calendario')
  await page.getByLabel('Qué hay que hacer').fill('Vacuna aftosa')
  await page.getByRole('button', { name: 'Agendar', exact: true }).click()
  await expect(page.locator('#toast')).toContainText('Trabajo agendado')
  await expect(page.getByText('Vacuna aftosa').first()).toBeVisible()

  await page.goto('/reproduccion')
  await page.getByLabel('Fin').fill('2027-01-31')
  await page.getByRole('button', { name: 'Crear servicio' }).click()
  await expect(page.locator('#toast')).toContainText('creado')

  await page.goto('/engorde')
  await page.getByRole('button', { name: 'Crear tanda' }).click()
  await page.waitForURL(/\/engorde\/[0-9a-f-]+/)
  await expect(page.getByRole('heading', { name: 'Entrega de balanceado' })).toBeVisible()
})
