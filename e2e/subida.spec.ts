import { deflateSync } from 'node:zlib';

import { expect, test, type Page, type Response } from '@playwright/test';

import {
  addParticipantByApi,
  createEventByApi,
  deleteEventWithParticipants,
  deletePhotosByApi,
  type TestEvent,
} from './helpers/cleanup';

/**
 * Subida de fotos en `/evento/<slug>/subir` contra la API real (backend en localhost:3000, ver
 * README), en el teléfono (390 px). Cada prueba crea su evento por la API del Admin, agrega a una
 * persona con una identidad nueva y, al terminar, aunque falle, borra primero las fotos que se
 * subieron (una foto impide quitar a su autora de la lista y borrar el evento), después la lista y
 * el evento. Las personas no tienen endpoint de borrado: las identidades aleatorias quedan en la base.
 *
 * Las credenciales del Admin salen de E2E_ADMIN_USERNAME y E2E_ADMIN_PASSWORD (no van en el código).
 * Corre solo en móvil: es el flujo del invitado y cada corrida suma registros (el backend da 429
 * con más de 20 por minuto por IP).
 */
test.skip(({ isMobile }) => !isMobile, 'La subida se prueba en el teléfono (390 px).');

/** 13 dígitos al azar (empieza con 9 para no chocar con las identidades de ejemplo). */
function randomIdentidad(): string {
  let digits = '9';
  for (let index = 0; index < 12; index += 1) digits += Math.floor(Math.random() * 10);
  return digits;
}

/** Palabra de 8 letras al azar (los nombres de persona no llevan números). */
function randomWord(): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  let word = '';
  for (let index = 0; index < 8; index += 1) word += letters[Math.floor(Math.random() * 26)];
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// --- Imágenes de prueba: un PNG de color sólido armado a mano (sin dependencias) ----------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** PNG RGB de `width` x `height` de un solo color: lo bastante real para que el navegador y el servidor lo decodifiquen. */
function makePng(width: number, height: number, [r, g, b]: [number, number, number]): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits por canal
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(width).fill([r, g, b]).flat())]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function png(name: string, color: [number, number, number]) {
  return { name, mimeType: 'image/png', buffer: makePng(96, 64, color) };
}

// --- Pasos comunes -------------------------------------------------------------------------------

interface PhotoRecord {
  id: string;
  descripcion: string | null;
}

/** Anota las fotos que devuelven el `POST` (201/200) y el `PATCH` del álbum, para limpiarlas y revisarlas. */
function trackPhotos(page: Page): PhotoRecord[] {
  const records: PhotoRecord[] = [];
  page.on('response', (response: Response) => {
    const request = response.request();
    const isAlbumPhoto = /\/api\/album\/[^/]+\/fotos/.test(response.url());
    if (!isAlbumPhoto || !['POST', 'PATCH'].includes(request.method()) || !response.ok()) return;
    void response
      .json()
      .then((body: { data: { foto: PhotoRecord } }) => {
        records.push({ id: body.data.foto.id, descripcion: body.data.foto.descripcion });
      })
      .catch(() => undefined);
  });
  return records;
}

async function register(page: Page, name: string, identidad: string): Promise<void> {
  await page.getByLabel('Número de identidad', { exact: true }).fill(identidad);
  await page.getByLabel('Nombre completo', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Registrarse' }).click();
}

/** Entra por el QR, se registra y abre "Subir fotos" desde el álbum. */
async function openUploadScreen(
  page: Page,
  evento: TestEvent,
  name: string,
  identidad: string,
): Promise<void> {
  await page.goto(`/evento/${evento.slug}`);
  await register(page, name, identidad);
  await expect(page).toHaveURL(new RegExp(`/evento/${evento.slug}/album$`));
  await page.getByRole('link', { name: 'Subir fotos' }).click();
  await expect(page).toHaveURL(new RegExp(`/evento/${evento.slug}/subir$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Subir fotos' })).toBeVisible();
}

async function cleanUp(evento: TestEvent, records: PhotoRecord[]): Promise<void> {
  await deletePhotosByApi([...new Set(records.map((record) => record.id))]);
  await deleteEventWithParticipants(evento.id);
}

test('subir dos fotos, una con descripción: Compartida, toast y miniatura JPEG', async ({
  page,
}, testInfo) => {
  const identidad = randomIdentidad();
  const name = `Ana ${randomWord()}`;
  const evento = await createEventByApi(`Evento subida ${randomWord()}`, '2031-05-10');
  const records = trackPhotos(page);
  try {
    await addParticipantByApi(evento.id, name, identidad);
    await openUploadScreen(page, evento, name, identidad);
    await expect(page.getByText('0 de 4 fotos')).toBeVisible();

    const firstUpload = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/album\/[^/]+\/fotos$/.test(response.url()),
    );
    await page
      .getByLabel('Elegir de la galería')
      .setInputFiles([png('rojo.png', [200, 40, 40]), png('azul.png', [30, 60, 200])]);
    await expect(page.getByText('2 de 4 fotos')).toBeVisible();
    await page.getByLabel(/Descripción \(opcional\) de rojo\.png/).fill('El brindis');

    // Las dos terminan, con el aviso y sin bloquear la pantalla.
    await expect(page.getByText('Compartida', { exact: true })).toHaveCount(2);
    await expect(page.getByText('2 fotos compartidas')).toBeVisible();
    // Captura para revisar el diseño a ojo (no se compara): queda en `test-results/`.
    await page.screenshot({ path: testInfo.outputPath('subir-movil.png') });

    // La primera subida devolvió la foto: su miniatura es un JPEG.
    const upload = await firstUpload;
    expect([200, 201]).toContain(upload.status());
    const body = (await upload.json()) as {
      data: { foto: { id: string; urls: { miniatura: string } } };
    };
    const miniatura = await page.request.get(body.data.foto.urls.miniatura);
    expect(miniatura.status()).toBe(200);
    expect(miniatura.headers()['content-type']).toContain('image/jpeg');

    // La descripción llegó al servidor (en el POST o, si se escribió después, en el PATCH).
    await expect
      .poll(() => records.some((record) => record.descripcion === 'El brindis'))
      .toBe(true);

    // "Subir otras fotos" limpia el lote; "Listo, volver al álbum" vuelve.
    await page.getByRole('button', { name: 'Subir otras fotos' }).click();
    await expect(page.getByText('0 de 4 fotos')).toBeVisible();
    await page.getByRole('link', { name: 'Listo, volver al álbum' }).click();
    await expect(page).toHaveURL(new RegExp(`/evento/${evento.slug}/album$`));
  } finally {
    await cleanUp(evento, records);
  }
});

test('sin señal a mitad de la subida: reintenta sola con el mismo ID y no duplica la foto', async ({
  page,
  context,
}) => {
  const identidad = randomIdentidad();
  const name = `Beto ${randomWord()}`;
  const evento = await createEventByApi(`Evento subida ${randomWord()}`, '2031-05-11');
  const records = trackPhotos(page);
  const attempts: Array<{ uploadId: string; status: number | null; fotoId: string | null }> = [];
  try {
    await addParticipantByApi(evento.id, name, identidad);
    await openUploadScreen(page, evento, name, identidad);

    // El primer intento llega al servidor (la foto se guarda) pero la red se corta antes de que
    // la respuesta vuelva: el teléfono no sabe si se subió. El segundo pasa normal.
    let first = true;
    await page.route(/\/api\/album\/[^/]+\/fotos$/, async (route) => {
      const uploadId = /name="uploadId"\r\n\r\n([0-9a-f-]{36})/.exec(
        route.request().postData() ?? '',
      )?.[1];
      if (first) {
        first = false;
        const real = await route.fetch();
        const saved = (await real.json()) as { data: { foto: { id: string } } };
        attempts.push({
          uploadId: uploadId ?? '',
          status: real.status(),
          fotoId: saved.data.foto.id,
        });
        records.push({ id: saved.data.foto.id, descripcion: null });
        await context.setOffline(true);
        await route.abort('connectionreset');
        return;
      }
      const real = await route.fetch();
      const saved = (await real.json()) as { data: { foto: { id: string } } };
      attempts.push({
        uploadId: uploadId ?? '',
        status: real.status(),
        fotoId: saved.data.foto.id,
      });
      await route.fulfill({ response: real });
    });

    await page.getByLabel('Elegir de la galería').setInputFiles(png('verde.png', [30, 160, 60]));
    await expect(page.getByText('Sin señal · se reintentará sola')).toBeVisible();

    // Vuelve la señal: el evento `online` reintenta de inmediato.
    await context.setOffline(false);
    await expect(page.getByText('Compartida', { exact: true })).toBeVisible();

    expect(attempts).toHaveLength(2);
    expect(attempts[0]?.uploadId).toMatch(/^[0-9a-f-]{36}$/);
    expect(attempts[1]?.uploadId).toBe(attempts[0]?.uploadId);
    expect(attempts[0]?.status).toBe(201);
    // El reintento con el mismo `uploadId` da `200` y la MISMA foto: no se duplicó.
    expect(attempts[1]?.status).toBe(200);
    expect(attempts[1]?.fotoId).toBe(attempts[0]?.fotoId);
  } finally {
    await context.setOffline(false);
    await cleanUp(evento, records);
  }
});
