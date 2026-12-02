import { test, expect, type Page } from '@playwright/test'
import { registrarYCrearCampo } from './util'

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
