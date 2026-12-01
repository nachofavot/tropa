import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { registrarYCrearCampo } from './util'
import { libroCon } from '../domain/libro'

test('bajar la planilla modelo y subir el historial', async ({ page }) => {
  await registrarYCrearCampo(page)
  await page.goto('/configuracion/importar')
  const [desc] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Bajar planilla modelo' }).click()])
  expect(desc.suggestedFilename()).toBe('tropa-planilla-historial.xlsx')

  writeFileSync('/tmp/mal.xlsx', Buffer.from(await libroCon({ Animales: [['0501', 'H', 'Angus', '10/09/2021', 'NO', '0999', '', 33, 'nacido', 'activo', '']] })))
  await page.getByLabel('Planilla completa').setInputFiles('/tmp/mal.xlsx')
  await expect(page.getByRole('cell', { name: 'La madre 0999 no existe en la planilla ni en el sistema' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Importar', exact: true })).toBeDisabled()

  writeFileSync('/tmp/bien.xlsx', Buffer.from(await libroCon({
    Animales: [['0500', 'H', 'Angus', '10/09/2020', 'NO', '0177', 'Don Pedro', 33, 'nacido', 'activo', 'Potrero 1'], ['0177', 'H', 'Angus', '23/08/2015', 'NO', '', '', 37, 'nacido', 'activo', 'Potrero 1']],
    Pesadas: [['0500', '05/03/2021', 182]],
  })))
  await page.getByLabel('Planilla completa').setInputFiles('/tmp/bien.xlsx')
  await expect(page.getByText('2 animales nuevos')).toBeVisible()
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.locator('#toast')).toContainText('Importados 2 animales')
  await page.goto('/ganaderia')
  await expect(page.locator('tr[data-caravana="0500"]')).toBeVisible()
})
