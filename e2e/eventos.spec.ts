import { expect, test, type Page } from '@playwright/test';

import { deleteEventsByName } from './helpers/cleanup';

/**
 * Eventos del Admin contra la API real (backend en localhost:3000, ver README).
 * Las credenciales del admin de desarrollo NO van en el código: se leen de E2E_ADMIN_USERNAME y
 * E2E_ADMIN_PASSWORD (las del .env del backend). Cada prueba usa un nombre aleatorio (único por
 * corrida) y borra al terminar el evento que creó.
 */
const username = process.env.E2E_ADMIN_USERNAME ?? '';
const password = process.env.E2E_ADMIN_PASSWORD ?? '';

/** Palabra de 8 letras al azar. */
function randomWord(): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  let word = '';
  for (let index = 0; index < 8; index += 1) word += letters[Math.floor(Math.random() * 26)];
  return word;
}

async function loginAndOpenEvents(page: Page): Promise<void> {
  expect(
    username && password,
    'Faltan E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD (el admin de desarrollo del .env del backend)',
  ).toBeTruthy();
  await page.goto('/admin/eventos');
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel('Usuario', { exact: true }).fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin\/eventos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Eventos' })).toBeVisible();
}

async function openMenu(page: Page, name: string, action: string): Promise<void> {
  await page.getByRole('button', { name: `Más acciones de ${name}` }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

/** La tarjeta del evento (su `li` en la cuadrícula). */
function cardOf(page: Page, name: string) {
  return page.getByRole('listitem').filter({ hasText: name });
}

test('eventos: crear, ver en la lista, abrir el QR y descargar el PNG, editar la fecha y eliminar', async ({
  page,
  isMobile,
}) => {
  // Los dos proyectos corren en paralelo: cada uno usa sus propios días para no confundir las fechas.
  const day = isMobile ? 12 : 10;
  const editedDay = isMobile ? 13 : 11;
  const word = randomWord();
  const name = `Evento prueba ${word}`;
  const slug = `evento-prueba-${word}`;
  try {
    await loginAndOpenEvents(page);

    // Crear: la vista previa muestra la dirección que se generaría.
    await page.getByRole('button', { name: 'Nuevo evento' }).click();
    const form = page.getByRole('dialog', { name: 'Nuevo evento' });
    await form.getByLabel('Nombre').fill(name);
    await expect(form.getByTestId('slug-preview')).toContainText(`/evento/${slug}`);
    await form.getByLabel('Fecha').fill(`2027-03-${day}`);
    await form.getByLabel('Descripción (opcional)').fill('Prueba e2e');
    await form.getByRole('button', { name: 'Crear evento' }).click();
    await expect(page.getByText('Evento creado').first()).toBeVisible();

    // En la lista, con la fecha en español y la dirección pública.
    const item = page.getByText(name, { exact: true });
    await expect(item).toBeVisible();
    await expect(page.getByText(`/evento/${slug}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`${day} de marzo de 2027`)).toBeVisible();

    // La misma dirección otra vez: 409 en el campo.
    await page.getByRole('button', { name: 'Nuevo evento' }).click();
    const again = page.getByRole('dialog', { name: 'Nuevo evento' });
    await again.getByLabel('Nombre').fill(`Otro ${word}`);
    await again.getByLabel('Fecha').fill('2027-03-11');
    await again.getByLabel(/Enlace/).fill(slug);
    await again.getByRole('button', { name: 'Crear evento' }).click();
    await expect(again.getByText('Ya hay un evento con esa dirección. Elegí otra.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(again).toHaveCount(0);

    // QR: la imagen y la descarga del PNG.
    await cardOf(page, name).getByRole('button', { name: 'Ver QR' }).click();
    const qr = page.getByRole('dialog', { name: 'QR del evento' });
    const image = qr.getByRole('img', { name: /Código QR/ });
    await expect(image).toBeVisible();
    await expect
      .poll(() =>
        image.evaluate((element) => (element as unknown as { naturalWidth: number }).naturalWidth),
      )
      .toBeGreaterThan(0);
    const downloadPromise = page.waitForEvent('download');
    await qr.getByRole('button', { name: 'Descargar PNG' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.png$/);
    await page.keyboard.press('Escape');
    await expect(qr).toHaveCount(0);

    // Editar la fecha.
    await page.getByRole('button', { name: `Editar ${name}` }).click();
    const edit = page.getByRole('dialog', { name: 'Editar evento' });
    await edit.getByLabel('Fecha').fill(`2027-04-${editedDay}`);
    await edit.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Evento actualizado').first()).toBeVisible();
    await expect(page.getByText(`${editedDay} de abril de 2027`)).toBeVisible();

    // Eliminar: pide confirmación.
    await openMenu(page, name, 'Eliminar');
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText(`¿Eliminar «${name}»?`);
    await confirm.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByText('Evento eliminado').first()).toBeVisible();
    await expect(item).toHaveCount(0);
  } finally {
    await deleteEventsByName([name]);
  }
});
