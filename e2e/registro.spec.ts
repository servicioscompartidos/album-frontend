import { expect, test, type Page, type TestInfo } from '@playwright/test';

import { deleteContactsByIdentidad } from './helpers/cleanup';

/**
 * Registro del invitado en `/` contra la API real (backend en localhost:3000, ver README).
 * Cada prueba usa una identidad aleatoria válida (un participante nuevo por corrida).
 *
 * Cada corrida (dos proyectos) hace 4 registros: el backend da 429 con más de 20 por minuto
 * por IP, así que no la repitas más de cuatro veces por minuto.
 */

/** Identidades registradas por las pruebas de este archivo (se borran por API al terminar). */
const created: string[] = [];

test.afterEach(async () => {
  await deleteContactsByIdentidad(created.splice(0));
});

/** 13 dígitos al azar (empieza con 9 para no chocar con las identidades de ejemplo). */
function randomIdentidad(): string {
  let digits = '9';
  for (let index = 0; index < 12; index += 1) digits += Math.floor(Math.random() * 10);
  return digits;
}

async function register(page: Page, name: string, identidad: string): Promise<void> {
  await page.getByLabel('Número de identidad', { exact: true }).fill(identidad);
  await page.getByLabel('Nombre completo', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Registrarse' }).click();
}

/** Captura para revisar el diseño a ojo (no se compara): queda en `test-results/`. */
async function captureDesign(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await page.screenshot({ path: testInfo.outputPath(`${name}-${testInfo.project.name}.png`) });
}

test('diseño de la pantalla de registro (captura en móvil y escritorio)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Registro' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'UNO' })).toBeVisible();
  await expect(page.getByLabel('Número de identidad', { exact: true })).toBeEditable();
  await expect(page.getByLabel('Nombre completo', { exact: true })).toBeEditable();

  // Al terminar la animación de entrada (la más larga, ~1.6 s), la captura.
  await page.waitForTimeout(2000);

  // La pantalla entra justa: sin scroll vertical (los e2e no tienen los tipos del DOM).
  const overflow = Number(
    await page.evaluate(
      'document.documentElement.scrollHeight - document.documentElement.clientHeight',
    ),
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await captureDesign(page, testInfo, 'registro');
});

test('registro en /: formulario, error, entrar, listado y recargar', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Registro' })).toBeVisible();
  await expect(
    page.getByText('Las fotos que compartas serán visibles para los asistentes de los eventos.'),
  ).toBeVisible();

  // Identidad incompleta y una sola palabra en el nombre: el error junto a cada campo.
  await register(page, 'Ana', '0801-1997');
  await expect(page.getByText('Escribí una identidad válida (0000-0000-00000).')).toBeVisible();
  await expect(page.getByText('Escribí tu nombre y apellido.')).toBeVisible();

  // El nombre deja solo letras y espacios.
  const nombre = page.getByLabel('Nombre completo', { exact: true });
  await nombre.fill('');
  await nombre.pressSequentially('Ana2 Prueba!');
  await expect(nombre).toHaveValue('Ana Prueba');

  // La máscara pone los guiones; registrarse muestra el listado con el nombre.
  const identidad = randomIdentidad();
  created.push(identidad);
  await page.getByLabel('Número de identidad', { exact: true }).fill(identidad);
  await expect(page.getByLabel('Número de identidad', { exact: true })).toHaveValue(
    `${identidad.slice(0, 4)}-${identidad.slice(4, 8)}-${identidad.slice(8)}`,
  );
  await page.getByRole('button', { name: 'Registrarse' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Álbumes' })).toBeVisible();
  await expect(page.getByText('Hola, Ana')).toBeVisible();
  await expect(
    page.getByText('Todavía no hay álbumes. Cuando haya un evento, aparece acá.'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // Recargar mantiene el registro (localStorage + GET /api/participantes/me).
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Álbumes' })).toBeVisible();
  await expect(page.getByText('Hola, Ana')).toBeVisible();
});

test('una página del evento sin registro lleva a / y, al registrarse, vuelve', async ({ page }) => {
  await page.goto('/evento/demo/album');
  await expect(page).toHaveURL(/\/\?redirect=%2Fevento%2Fdemo%2Falbum$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Registro' })).toBeVisible();

  const identidad = randomIdentidad();
  created.push(identidad);
  await register(page, 'Beto Prueba', identidad);
  await expect(page).toHaveURL(/\/evento\/demo\/album$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Álbum' })).toBeVisible();
});
