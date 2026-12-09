import { expect, test, type Page } from '@playwright/test';

import { deleteContactsByIdentidad } from './helpers/cleanup';

/**
 * Participantes del Admin contra la API real (backend en localhost:3000, ver README).
 * Las credenciales del admin de desarrollo NO van en el código: se leen de E2E_ADMIN_USERNAME y
 * E2E_ADMIN_PASSWORD (las del .env del backend). Cada prueba usa identidades y nombres aleatorios
 * (únicos por corrida) y borra al terminar lo que creó.
 *
 * El backend procesa una importación a la vez: la prueba de importar corre solo en escritorio
 * (los dos proyectos corren en paralelo y chocarían en el 409 "Importación en curso").
 */
const username = process.env.E2E_ADMIN_USERNAME ?? '';
const password = process.env.E2E_ADMIN_PASSWORD ?? '';

/** 13 dígitos al azar (empieza con 9 para no chocar con las identidades de ejemplo). */
function randomIdentidad(): string {
  let digits = '9';
  for (let index = 0; index < 12; index += 1) digits += Math.floor(Math.random() * 10);
  return digits;
}

function withDashes(digits: string): string {
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

/** Palabra de 8 letras al azar (los nombres de contacto no llevan números en los datos de prueba). */
function randomWord(): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  let word = '';
  for (let index = 0; index < 8; index += 1) word += letters[Math.floor(Math.random() * 26)];
  return word.charAt(0).toUpperCase() + word.slice(1);
}

async function loginAndOpenContacts(page: Page): Promise<void> {
  expect(
    username && password,
    'Faltan E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD (el admin de desarrollo del .env del backend)',
  ).toBeTruthy();
  await page.goto('/admin/participantes');
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel('Usuario', { exact: true }).fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin\/participantes$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Participantes' })).toBeVisible();
}

async function searchFor(page: Page, text: string): Promise<void> {
  await page.getByLabel('Buscar por nombre o identidad').fill(text);
  // Un texto de solo dígitos queda entre comillas en la URL (el router la lee como JSON).
  await expect(page).toHaveURL(
    (url) => url.searchParams.get('buscar')?.replace(/^"|"$/g, '') === text,
  );
}

async function openActions(page: Page, name: string, action: string): Promise<void> {
  await page.getByRole('button', { name: `Acciones de ${name}` }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

async function deleteContact(page: Page, name: string): Promise<void> {
  await openActions(page, name, 'Eliminar');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
}

test('participantes: agregar, buscar, editar, desactivar, reactivar y eliminar', async ({
  page,
}) => {
  const identidad = randomIdentidad();
  const name = `Prueba ${randomWord()}`;
  const edited = `${name} Editado`;
  try {
    await loginAndOpenContacts(page);

    // Alta: el formulario en línea (con la máscara) y el aviso.
    const alta = page
      .getByRole('button', { name: 'Agregar participante' })
      .locator('xpath=ancestor::form');
    await alta.getByLabel('Nombre').fill(name);
    await alta.getByLabel('Identidad').fill(identidad);
    await expect(alta.getByLabel('Identidad')).toHaveValue(withDashes(identidad));
    await alta.getByRole('button', { name: 'Agregar participante' }).click();
    await expect(page.getByText('Participante agregado').first()).toBeVisible();
    await expect(alta.getByLabel('Nombre')).toHaveValue('');

    // La misma identidad otra vez: 409 en el campo.
    await alta.getByLabel('Nombre').fill('Otra Persona');
    await alta.getByLabel('Identidad').fill(identidad);
    await alta.getByRole('button', { name: 'Agregar participante' }).click();
    await expect(alta.getByText(`Ya hay un contacto con esa identidad: ${name}.`)).toBeVisible();

    // Búsqueda (con debounce): queda en la URL y encuentra el contacto, también por la identidad parcial.
    await searchFor(page, name);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText(withDashes(identidad))).toBeVisible();
    await searchFor(page, identidad.slice(0, 9));
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await searchFor(page, name);

    // Editar.
    await openActions(page, name, 'Editar');
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre').fill(edited);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Participante actualizado').first()).toBeVisible();
    await expect(page.getByText(edited, { exact: true })).toBeVisible();

    // Desactivar (directo) y reactivar (sin confirmación: no ganó ningún premio).
    await page.getByRole('switch', { name: `Desactivar a ${edited}` }).click();
    await expect(page.getByText('Participante desactivado').first()).toBeVisible();
    await expect(page.getByText('Desactivado manualmente').first()).toBeVisible();
    await page.getByRole('switch', { name: `Activar a ${edited}` }).click();
    await expect(page.getByText('Participante reactivado').first()).toBeVisible();
    await expect(page.getByRole('switch', { name: `Desactivar a ${edited}` })).toBeChecked();
    await expect(page.getByText('Desactivado manualmente')).toHaveCount(0);

    // Eliminar: pide confirmación.
    await openActions(page, edited, 'Eliminar');
    await expect(page.getByRole('alertdialog')).toContainText(`¿Eliminar a ${edited}?`);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByText('Participante eliminado').first()).toBeVisible();
    await expect(page.getByText(edited, { exact: true })).toHaveCount(0);
  } finally {
    await deleteContactsByIdentidad([identidad]);
  }
});

test('participantes: importar un CSV con una fila inválida y una repetida', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'El backend procesa una importación a la vez: solo en escritorio.');

  const first = { name: `Importado ${randomWord()}`, identidad: randomIdentidad() };
  const second = { name: `Importado ${randomWord()}`, identidad: randomIdentidad() };
  const csv = [
    'Nombre,Identidad',
    `${first.name},${first.identidad}`,
    `Sin Identidad Valida,123`,
    `${second.name},${withDashes(second.identidad)}`,
    `${first.name} Repetido,${first.identidad}`,
  ].join('\n');
  try {
    await loginAndOpenContacts(page);

    await page.getByRole('button', { name: 'Importar' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: /Descargar plantilla/ })).toBeVisible();
    await dialog.getByLabel(/Archivo/).setInputFiles({
      name: 'lista.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf-8'),
    });
    await dialog.getByRole('button', { name: 'Importar' }).click();

    // El resultado: 2 agregados y 2 avisos (fila 3 inválida, fila 5 repetida de la 2).
    await expect(dialog.getByText('Se agregaron 2 contactos. 2 filas se saltearon.')).toBeVisible({
      timeout: 30_000,
    });
    await expect(dialog.getByText('Identidad inválida')).toBeVisible();
    await expect(dialog.getByText('Repetida en la fila 2')).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Descargar avisos \(CSV\)/ })).toBeVisible();
    await dialog.getByRole('button', { name: 'Listo' }).click();
    await expect(dialog).toHaveCount(0);

    // Los importados se encuentran con la búsqueda (y se borran al terminar).
    await searchFor(page, first.name);
    await expect(page.getByText(first.name, { exact: true })).toBeVisible();
    await deleteContact(page, first.name);

    await searchFor(page, second.name);
    await expect(page.getByText(second.name, { exact: true })).toBeVisible();
    await deleteContact(page, second.name);
  } finally {
    await deleteContactsByIdentidad([first.identidad, second.identidad]);
  }
});
