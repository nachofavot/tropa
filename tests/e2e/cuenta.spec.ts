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

test('olvidé mi contraseña avisa que llega un email, y la página de nueva contraseña entra al campo', async ({ page }) => {
  const email = await registrarYCrearCampo(page)
  await page.getByRole('button', { name: 'Salir' }).click()
  await page.waitForURL('**/ingresar')
  await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Mandarme el email' }).click()
  await expect(page.getByText('Si el email está registrado, te llega un link para elegir una contraseña nueva')).toBeVisible()
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('cualquiera')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('**/ganaderia')
  await page.goto('/clave')
  await page.getByLabel('Contraseña nueva').fill('otra-clave-segura')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await page.waitForURL('**/ganaderia')
})

test('un link de confirmación inválido vuelve a ingresar con un aviso', async ({ page }) => {
  await page.goto('/auth/confirmar?token_hash=nada&type=invite')
  await page.waitForURL('**/ingresar?aviso=link')
  await expect(page.getByText('El link venció o ya se usó')).toBeVisible()
})
