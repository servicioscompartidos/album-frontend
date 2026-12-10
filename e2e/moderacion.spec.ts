import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import {
  expect,
  request,
  test,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

import {
  addParticipantByApi,
  createEventByApi,
  deleteEventWithParticipants,
  deletePhotosByApi,
  type TestEvent,
} from './helpers/cleanup';
import { png, randomIdentidad, randomWord } from './helpers/random-data';

/**
 * Moderación y ZIP (`/admin/eventos/<id>/fotos`) contra la API real: un teléfono con el álbum
 * abierto y la pantalla del Admin en escritorio. Crea su evento y su persona por la API, sube las
 * fotos por la API (3 de una persona: lejos de las 60 por minuto) y limpia todo en un `finally`
 * (fotos, lista y evento). Un solo login del Admin por la interfaz (el límite es 5 fallidos por
 * minuto). Credenciales: E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD.
 */
test.skip(
  ({ isMobile }) => isMobile,
  'La moderación se prueba en escritorio; el teléfono se crea adentro.',
);

const BASE_URL = 'http://localhost:5173';
const STORAGE_KEY = 'album-participante';
const username = process.env.E2E_ADMIN_USERNAME ?? '';
const password = process.env.E2E_ADMIN_PASSWORD ?? '';

interface Phone {
  token: string;
  participante: { id: string; name: string; identidad: string };
}

async function newPhone(evento: TestEvent): Promise<Phone> {
  const identidad = randomIdentidad();
  const name = `Ana ${randomWord()}`;
  await addParticipantByApi(evento.id, name, identidad);
  const api = await request.newContext({ baseURL: BASE_URL });
  try {
    const response = await api.post('/api/participantes/registro', { data: { name, identidad } });
    if (!response.ok()) throw new Error(`No se pudo registrar a la persona: ${response.status()}`);
    const body = (await response.json()) as {
      data: { token: string; participante: Phone['participante'] };
    };
    return body.data;
  } finally {
    await api.dispose();
  }
}

async function openPhone(
  browser: Browser,
  phone: Phone,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'es-AR',
  });
  await context.addInitScript(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [
      STORAGE_KEY,
      JSON.stringify({
        state: { token: phone.token, participante: phone.participante },
        version: 0,
      }),
    ],
  );
  return { context, page: await context.newPage() };
}

async function uploadByApi(
  api: APIRequestContext,
  phone: Phone,
  slug: string,
  index: number,
): Promise<string> {
  const response = await api.post(`/api/album/${slug}/fotos`, {
    headers: { 'X-Device-Token': phone.token },
    multipart: {
      uploadId: randomUUID(),
      foto: png(`foto-${index}.png`, [(index * 60) % 256, 90, 160], [96 + index * 8, 64]),
      descripcion: `Foto ${index} ${randomWord()}`,
    },
  });
  if (!response.ok()) throw new Error(`La subida ${index} falló: ${response.status()}`);
  return ((await response.json()) as { data: { foto: { id: string } } }).data.foto.id;
}

const tile = (page: Page, id: string) => page.locator(`[data-foto-id="${id}"]`);
const adminRow = (page: Page, id: string) =>
  page.locator('tr', { has: page.locator(`[data-foto-id="${id}"]`) });

test('el Admin oculta, muestra y elimina; el teléfono lo ve sin recargar; el ZIP baja las visibles', async ({
  browser,
  page,
}) => {
  test.slow();
  expect(username && password, 'Faltan E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD').toBeTruthy();
  const evento = await createEventByApi(`Evento moderacion ${randomWord()}`, '2031-07-01');
  const photoIds: string[] = [];
  const contexts: BrowserContext[] = [];
  const api = await request.newContext({ baseURL: BASE_URL });
  try {
    const phone = await newPhone(evento);
    for (let index = 0; index < 3; index += 1)
      photoIds.push(await uploadByApi(api, phone, evento.slug, index));
    const [oldest, middle, newest] = photoIds as [string, string, string];

    const mobile = await openPhone(browser, phone);
    contexts.push(mobile.context);
    await mobile.page.goto(`/evento/${evento.slug}/album`);
    await expect(mobile.page.getByTestId('album-total')).toHaveText('3 fotos');
    await expect(mobile.page.getByTestId('live-indicator')).toHaveAttribute(
      'data-status',
      'en-vivo',
    );

    // El Admin entra (un solo login) directo a la moderación del evento.
    await page.goto(`/admin/eventos/${evento.id}/fotos`);
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.getByLabel('Usuario', { exact: true }).fill(username);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByRole('heading', { level: 1, name: evento.name })).toBeVisible();
    await page.addStyleTag({ content: '[data-sonner-toast] { pointer-events: none !important; }' });
    await expect(page.getByTestId('moderation-eyebrow')).toHaveText('Moderación · 3 fotos');
    await expect(page.getByTestId('live-indicator')).toHaveAttribute('data-status', 'en-vivo');
    await expect(page.getByRole('radio', { name: 'Todas · 3' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Ocultas · 0' })).toBeVisible();

    // Ocultar: desaparece del teléfono sin recargar y queda como "Oculta" en el Admin.
    await adminRow(page, middle).getByRole('button', { name: 'Ocultar' }).click();
    await expect(tile(mobile.page, middle)).toHaveCount(0);
    await expect(mobile.page.getByTestId('album-total')).toHaveText('2 fotos');
    await expect(adminRow(page, middle).getByText('Oculta', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Ocultas · 1' }).click();
    await expect(page).toHaveURL(/estado=ocultas/);
    await expect(adminRow(page, middle)).toBeVisible();
    await expect(adminRow(page, newest)).toHaveCount(0);
    // La oculta se ve en grande para el Admin.
    await adminRow(page, middle)
      .getByRole('button', { name: /Ver la foto de/ })
      .click();
    const preview = page.getByRole('dialog');
    await expect(preview.getByRole('img')).toHaveAttribute('src', `/api/fotos/${middle}/imagen`);
    await expect
      .poll(() =>
        preview.getByRole('img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await page.keyboard.press('Escape');

    // Mostrar: vuelve al teléfono (y sale de "Ocultas" en el Admin).
    await adminRow(page, middle).getByRole('button', { name: 'Mostrar' }).click();
    await expect(tile(mobile.page, middle)).toBeVisible();
    await expect(page.getByText('No hay fotos ocultas.')).toBeVisible();
    await page.getByRole('radio', { name: /^Todas/ }).click();
    await expect(adminRow(page, middle)).toBeVisible();

    // Eliminar (con confirmación): desaparece de los dos.
    await adminRow(page, oldest)
      .getByRole('button', { name: /Eliminar la foto de/ })
      .click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('para todos. No se puede deshacer.');
    await dialog.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(adminRow(page, oldest)).toHaveCount(0);
    await expect(tile(mobile.page, oldest)).toHaveCount(0);
    await expect(page.getByTestId('moderation-eyebrow')).toHaveText('Moderación · 2 fotos');

    // Una foto que sube el teléfono aparece sola en el Admin (está arriba de todo).
    const fresh = await uploadByApi(api, phone, evento.slug, 3);
    photoIds.push(fresh);
    await expect(adminRow(page, fresh)).toBeVisible();
    await expect(page.getByTestId('moderation-eyebrow')).toHaveText('Moderación · 3 fotos');

    // ZIP: 3 visibles = 3 imágenes + fotos.csv (cada entrada empieza con la firma PK\3\4).
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: /Descargar todo \(ZIP\)/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`${evento.slug}-fotos.zip`);
    const zip = readFileSync(await file.path());
    const entries = zip.toString('latin1').split('PK\u0003\u0004').length - 1;
    expect(entries).toBe(4);
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
    await api.dispose();
    await deletePhotosByApi([...new Set(photoIds)]);
    await deleteEventWithParticipants(evento.id);
  }
});
