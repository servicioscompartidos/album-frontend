import { expect, test, type Page } from '@playwright/test';

/**
 * Registro del invitado en `/` contra la API real (backend en localhost:3000, ver README).
 * Cada prueba usa una identidad aleatoria válida (un contacto nuevo por corrida).
 *
 * Cada corrida (dos proyectos) hace 4 registros: el backend da 429 con más de 20 por minuto
 * por IP, así que no la repitas más de cuatro veces por minuto.
 */

/** 13 dígitos al azar (empieza con 9 para no chocar con las identidades de ejemplo). */
function randomIdentidad(): string {
  let digits = '9';
  for (let index = 0; index < 12; index += 1) digits += Math.floor(Math.random() * 10);
  return digits;
}

async function register(page: Page, name: string, identidad: string): Promise<void> {
  await page.getByLabel('Nombre', { exact: true }).fill(name);
  await page.getByLabel('Identidad', { exact: true }).fill(identidad);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('registro en /: formulario, error, entrar, listado y recargar', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Registrate' })).toBeVisible();
  await expect(
    page.getByText('Las fotos que compartas serán visibles para los asistentes de los eventos.'),
  ).toBeVisible();

  // Identidad incompleta: el error junto al campo.
  await register(page, 'Ana Prueba', '0801-1997');
  await expect(page.getByText('Escribí una identidad válida (0000-0000-00000).')).toBeVisible();

  // La máscara pone los guiones; registrarse muestra el listado con el nombre.
  const identidad = randomIdentidad();
  await page.getByLabel('Identidad', { exact: true }).fill(identidad);
  await expect(page.getByLabel('Identidad', { exact: true })).toHaveValue(
    `${identidad.slice(0, 4)}-${identidad.slice(4, 8)}-${identidad.slice(8)}`,
  );
  await page.getByRole('button', { name: 'Entrar' }).click();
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
  await page.goto('/e/demo/album');
  await expect(page).toHaveURL(/\/\?redirect=%2Fe%2Fdemo%2Falbum$/);
  await expect(page.getByRole('heading', { name: 'Registrate' })).toBeVisible();

  await register(page, 'Beto Prueba', randomIdentidad());
  await expect(page).toHaveURL(/\/e\/demo\/album$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Álbum' })).toBeVisible();
});
