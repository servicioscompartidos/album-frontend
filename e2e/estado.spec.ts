import { expect, test } from '@playwright/test';

// Smoke contra la API real: requiere el backend corriendo (ver README).
test('/estado muestra "API en línea" contra el backend real', async ({ page }) => {
  await page.goto('/estado');
  await expect(page.getByRole('heading', { name: 'Estado del sistema' })).toBeVisible();
  await expect(page.getByText('API en línea')).toBeVisible();
  await expect(page.getByText('ok', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Actualizar' }).click();
  await expect(page.getByText('API en línea')).toBeVisible();
});
