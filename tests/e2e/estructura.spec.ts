import { test, expect } from '@playwright/test'

test('estructura: menú y botón Cargar visibles', async ({ page }) => {
  await page.goto('/ganaderia')
  await expect(page.getByRole('link', { name: 'Ganadería' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cargar datos' })).toBeVisible()
})

test('en celular no hay desborde horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 })
  await page.goto('/ganaderia')
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(ancho).toBeLessThanOrEqual(390)
})
