import { test, expect } from '@playwright/test'
import { registrarYCrearCampo } from './util'

test('sin sesión, ganadería redirige a ingresar', async ({ page }) => {
  await page.goto('/ganaderia')
  await expect(page).toHaveURL(/\/ingresar/)
})

test('registrarse y crear el campo deja al usuario en ganadería con el nombre del campo', async ({ page }) => {
  await registrarYCrearCampo(page, 'La Esperanza')
  await expect(page.locator('#side .side-foot')).toContainText('La Esperanza')
})

test('salir y volver a entrar con la misma cuenta', async ({ page }) => {
  const email = await registrarYCrearCampo(page, 'El Ombú')
  await page.getByRole('button', { name: 'Salir' }).click()
  await page.waitForURL('**/ingresar')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('una-clave-segura')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/ganaderia')
  await expect(page.locator('#side .side-foot')).toContainText('El Ombú')
})
