import type { Page } from '@playwright/test'

/** Registra un usuario de prueba y crea su campo. Devuelve el email. */
export async function registrarYCrearCampo(page: Page, nombre = 'La Esperanza') {
  const email = `p${Date.now()}${Math.random().toString(36).slice(2, 6)}@prueba.ar`
  await page.goto('/ingresar')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('una-clave-segura')
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click()
  await page.waitForURL('**/bienvenida')
  await page.getByLabel('Nombre del campo').fill(nombre)
  await page.getByRole('button', { name: 'Crear el campo' }).click()
  await page.waitForURL('**/ganaderia')
  return email
}
