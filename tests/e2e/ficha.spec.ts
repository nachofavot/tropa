import { test, expect } from '@playwright/test'
import postgres from 'postgres'
import { registrarYCrearCampo } from './util'
import { sembrarRodeo } from '../db/semillas'

test('tocar una fila abre la ficha con pestañas y padres como enlaces', async ({ page }) => {
  const email = await registrarYCrearCampo(page)
  const sql = postgres('postgres://postgres:postgres@localhost:5432/tropa_e2e', { onnotice: () => {} })
  const [{ est }] = await sql`select m.establecimiento_id as est from miembros m join auth.users u on u.id = m.usuario_id where u.email = ${email}`
  await sql.begin(tx => sembrarRodeo(tx, est))
  await sql.end()
  await page.goto('/ganaderia')
  await page.locator('tr[data-caravana="0177"] td').nth(2).click()
  await page.waitForURL(/\/animal\//)
  await expect(page.getByRole('heading', { name: /Vaca 0177/ })).toBeVisible()
  for (const t of ['Resumen', 'Crías', 'Árbol genealógico', 'Historial']) await expect(page.getByRole('tab', { name: t })).toBeVisible()
  await expect(page.locator('.facts').getByRole('link', { name: '0105' })).toBeVisible()
  await expect(page.locator('.facts').getByRole('link', { name: '0090' })).toBeVisible()
  await page.getByRole('tab', { name: 'Crías' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(11)
  await page.getByRole('tab', { name: 'Historial' }).click()
  page.once('dialog', d => d.accept())
  const antes = await page.locator('.tl li').count()
  await page.locator('.tl li').first().getByRole('button', { name: 'Borrar este registro' }).click()
  await expect(page.locator('.tl li')).toHaveCount(antes - 1)
})

test('configurar potreros: agregar uno y verlo en la lista', async ({ page }) => {
  await registrarYCrearCampo(page)
  await page.goto('/configuracion/potreros')
  await page.getByRole('button', { name: 'Agregar potrero' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#toast')).toContainText('Potrero guardado')
  await expect(page.locator('tbody tr')).toHaveCount(1)
})
