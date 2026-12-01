import { test, expect, type Page } from '@playwright/test'
import postgres from 'postgres'
import { registrarYCrearCampo } from './util'
import { sembrarRodeo } from '../db/semillas'

async function campoConRodeo(page: Page) {
  const email = await registrarYCrearCampo(page)
  const sql = postgres('postgres://postgres:postgres@localhost:5432/tropa_e2e', { onnotice: () => {} })
  const [{ est }] = await sql`select m.establecimiento_id as est from miembros m join auth.users u on u.id = m.usuario_id where u.email = ${email}`
  await sql.begin(async tx => { await sembrarRodeo(tx, est); await tx`insert into potreros(establecimiento_id, nombre, uso, hectareas) values (${est}, 'Potrero 3', 'Verdeo', 18)` })
  await sql.end()
}

test('marcar terneros y moverlos al Potrero 3 desde la lista', async ({ page }) => {
  await campoConRodeo(page)
  await page.goto('/ganaderia?cat=Ternera')
  const filas = page.locator('tbody tr')
  const n = await filas.count()
  for (let i = 0; i < n; i++) await filas.nth(i).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Mover' }).click()
  await page.locator('#dlg select[name=potreroId]').selectOption({ label: 'Potrero 3 · Verdeo' })
  await page.locator('#dlg').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#toast')).toContainText(`${n} animales movidos a Potrero 3`)
  await expect(page.locator('tbody tr td:nth-child(9)').first()).toHaveText('Potrero 3')
})

test('cargar un nacimiento desde el botón Cargar y verlo en las crías de la madre', async ({ page }) => {
  await campoConRodeo(page)
  await page.goto('/ganaderia')
  await page.getByRole('button', { name: 'Cargar datos' }).click()
  await page.locator('#dlg').getByRole('button', { name: /Nacimiento/ }).click()
  await page.locator('#dlg input[name=madre]').fill('0177')
  await page.locator('#dlg input[name=caravana]').fill('0700')
  await page.locator('#dlg').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#toast')).toContainText('Nacimiento cargado: 0700')
  await page.locator('tr[data-caravana="0177"] td').nth(2).click()
  await page.getByRole('tab', { name: 'Crías' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('0700')
})

test('un error de carga se muestra en el formulario sin cerrarlo', async ({ page }) => {
  await campoConRodeo(page)
  await page.goto('/ganaderia')
  await page.getByRole('button', { name: 'Cargar datos' }).click()
  await page.locator('#dlg').getByRole('button', { name: /Pesada/ }).click()
  await page.locator('#dlg input[name=caravana]').fill('9999')
  await page.locator('#dlg input[name=kg]').fill('200')
  await page.locator('#dlg').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#dlg [role=alert]')).toHaveText('La caravana 9999 no está en el rodeo')
})
