import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { registrarYCrearCampo } from './util'

test('importar el mismo CSV de GastosBot dos veces deja un solo movimiento', async ({ page }) => {
  await registrarYCrearCampo(page)
  writeFileSync('/tmp/gb.csv', 'fecha;tipo;categoria;monto;descripcion\n05/11/2026;egreso;Alimento;"1.250.000,00";Rollos\n')
  for (const esperado of ['Se importaron 1 movimientos', 'Se importaron 0 movimientos (1 ya estaban cargados)']) {
    await page.goto('/configuracion/importar')
    await page.getByLabel('Archivo CSV de GastosBot').setInputFiles('/tmp/gb.csv')
    await page.getByRole('button', { name: 'Importar 1 movimientos' }).click()
    await expect(page.locator('#toast')).toContainText(esperado)
  }
  await page.goto('/finanzas?tab=movimientos')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('Rollos')
})

test('cargar un gasto desde el botón Cargar y editarlo', async ({ page }) => {
  await registrarYCrearCampo(page)
  await page.goto('/finanzas?tab=movimientos')
  await page.getByRole('button', { name: 'Cargar datos' }).click()
  await page.locator('#dlg').getByRole('button', { name: /Gasto o ingreso/ }).click()
  await page.locator('#dlg select[name=categoria]').selectOption('Combustible')
  await page.locator('#dlg input[name=concepto]').fill('Gasoil')
  await page.locator('#dlg input[name=monto]').fill('200000')
  await page.locator('#dlg').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('#toast')).toContainText('Movimiento guardado')
  await page.getByRole('button', { name: 'Editar' }).first().click()
  await page.locator('dialog.modal input[name=concepto]').fill('Gasoil 300 litros')
  await page.locator('dialog.modal').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Gasoil 300 litros')
})
