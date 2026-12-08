import { expect, test, type Page } from '@playwright/test';

/**
 * Login del Admin contra la API real (backend en localhost:3000, ver README).
 * Las credenciales del admin de desarrollo NO van en el código: se leen de
 * E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD (las del .env del backend).
 *
 * Cada corrida (dos proyectos) hace 2 logins fallidos: el backend da 429 con más de
 * 5 fallidos por minuto por IP, así que no la repitas más de dos veces por minuto.
 */
const username = process.env.E2E_ADMIN_USERNAME ?? '';
const password = process.env.E2E_ADMIN_PASSWORD ?? '';

async function openMenuIfMobile(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú' }).click();
}

test('login del Admin: guard, error, entrar, recargar y cerrar sesión', async ({
  page,
  isMobile,
}) => {
  expect(
    username && password,
    'Faltan E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD (el admin de desarrollo del .env del backend)',
  ).toBeTruthy();

  // Sin sesión, el panel manda al login con el redirect.
  await page.goto('/admin/eventos');
  await expect(page).toHaveURL(/\/admin\/login\?redirect=%2Fadmin%2Feventos$/);
  await expect(page.getByRole('heading', { name: 'Ingresar' })).toBeVisible();

  // Clave mala: la alerta de la API dentro de la tarjeta.
  await page.getByLabel('Usuario', { exact: true }).fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(`${password}-mala`);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('alert')).toContainText('Credenciales incorrectas');

  // Clave correcta: vuelve a /admin/eventos.
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin\/eventos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Eventos' })).toBeVisible();

  // Recargar mantiene la sesión (la cookie).
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Eventos' })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/eventos$/);

  // "Cerrar sesión" vuelve al login y el panel vuelve a pedirlo.
  await openMenuIfMobile(page, isMobile);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole('heading', { name: 'Ingresar' })).toBeVisible();

  await page.goto('/admin/eventos');
  await expect(page).toHaveURL(/\/admin\/login\?redirect=%2Fadmin%2Feventos$/);
});
