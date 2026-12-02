import { test, expect } from '@playwright/test'
import { registrarYCrearCampo } from './util'

test('un empleado no ve Finanzas ni Configuración y no puede entrar por URL', async ({ page }) => {
  await registrarYCrearCampo(page)
  const empleado = `e${Date.now()}@prueba.ar`
  await page.goto('/configuracion/usuarios')
  await page.getByLabel('Nombre').fill('Ramón')
  await page.getByLabel('Email').fill(empleado)
  await page.getByRole('button', { name: 'Invitar' }).click()
  await expect(page.locator('#toast')).toContainText(`Invitación enviada a ${empleado}`)
  await expect(page.getByRole('cell', { name: empleado })).toBeVisible()

  await page.getByRole('button', { name: 'Salir' }).click()
  await page.waitForURL('**/ingresar')
  await page.getByLabel('Email').fill(empleado)
  await page.getByLabel('Contraseña').fill('cualquiera')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/inicio')
  const menu = page.locator('nav')
  await expect(menu.getByRole('link', { name: 'Ganadería' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Finanzas' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Configuración' })).toHaveCount(0)
  for (const url of ['/finanzas', '/finanzas?tab=cheques', '/reportes', '/configuracion/usuarios', '/configuracion/precios']) {
    await page.goto(url)
    await page.waitForURL('**/inicio')
  }
  expect((await page.request.get('/api/exportar', { maxRedirects: 0 })).status()).toBe(403)
})

test('el admin exporta todo a Excel y ve la actividad', async ({ page }) => {
  await registrarYCrearCampo(page)
  await page.goto('/configuracion/exportar')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Bajar Excel completo' }).click()])
  expect(d.suggestedFilename()).toMatch(/^tropa-\d{4}-\d{2}-\d{2}\.xlsx$/)
  await page.goto('/configuracion/establecimiento')
  await page.getByLabel('Localidad').fill('Esperanza, Santa Fe')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#toast')).toContainText('Datos del campo guardados')
  await page.goto('/configuracion/actividad')
  await expect(page.getByRole('cell', { name: 'editó los datos del campo' })).toBeVisible()
})
