import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { registrarYCrearCampo } from './util'
import { libroCon } from '../domain/libro'

/**
 * Prueba de humo. Local corre en modo prueba; contra la página publicada se usa así:
 *   BASE_URL=https://tropa.vercel.app HUMO_EMAIL=... HUMO_CLAVE=... npx playwright test humo
 * con una cuenta de prueba (no la del campo real). Se puede correr muchas veces: no duplica nada.
 */
test('humo: ingresar, tener campo, cargar un animal, verlo y exportar', async ({ page }) => {
  const email = process.env.HUMO_EMAIL, clave = process.env.HUMO_CLAVE
  if (process.env.BASE_URL && (!email || !clave)) throw new Error('Contra la página publicada hacen falta HUMO_EMAIL y HUMO_CLAVE')
  if (email && clave) {
    await page.goto('/ingresar')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Contraseña').fill(clave)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.waitForURL(/\/(ganaderia|bienvenida)/)
    if (page.url().includes('/bienvenida')) {
      await page.getByLabel('Nombre del campo').fill('Campo de prueba')
      await page.getByRole('button', { name: 'Crear el campo' }).click()
      await page.waitForURL('**/ganaderia')
    }
  } else await registrarYCrearCampo(page, 'Campo de prueba')

  writeFileSync('/tmp/humo.xlsx', Buffer.from(await libroCon({ Animales: [['H001', 'H', 'Angus', '01/09/2024', 'NO', '', '', 32, 'nacido', 'activo', 'Potrero de prueba']] })))
  await page.goto('/configuracion/importar')
  await page.getByLabel('Planilla completa').setInputFiles('/tmp/humo.xlsx')
  await expect(page.getByRole('button', { name: 'Importar', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.locator('#toast')).toContainText('Importados')
  await page.goto('/ganaderia')
  await expect(page.locator('tr[data-caravana="H001"]')).toBeVisible()
  await page.goto('/configuracion/exportar')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Bajar Excel completo' }).click()])
  expect(d.suggestedFilename()).toMatch(/\.xlsx$/)
})
