import { http, HttpResponse } from 'msw';

import {
  headers,
  listedEvents,
  NOT_LISTED_EVENT_SLUG,
  PAST_EVENT_SLUG,
  TODAY_EVENT_SLUG,
  notListedBody,
  participanteMeUnauthorizedBody,
  participanteOfRequest,
  eventNotAvailableBody,
} from '@/mocks/handlers/participants.handlers';
import type { AlbumConfig, Foto } from '@/types/photos/photos.type';

/**
 * Handlers de la subida de fotos, con los ejemplos de
 * `docs/api/contratos.md#feature-3-fase-1-subida-de-fotos`. Todo en memoria:
 * - `GET /album/config`: máximo 4 fotos por vez.
 * - `POST /album/:slug/fotos`: `201` con la foto; el mismo `uploadId` de la misma persona da `200`
 *   (reintento) con la misma foto; el de otra persona, `409`. `403` si la persona no está en la
 *   lista del evento, `404` si no existe, `401` sin token.
 * - `PATCH /album/:slug/fotos/:fotoId`: `200`; `403 No es tu foto` con `FOREIGN_PHOTO_ID`.
 * - `DELETE /fotos/:fotoId` (Admin): `200`.
 * Los errores `413`, `415`, `429` y el `503` que se recupera se prenden en cada prueba con los
 * handlers exportados (`uploadTooLargeHandler`, etc.).
 */

export const albumConfig: AlbumConfig = {
  maxFotosPorSubida: 4,
  maxMbPorFoto: 15,
  formatos: ['image/jpeg', 'image/png', 'image/webp'],
};

/** Foto de otro participante: el `PATCH` sobre ella da `403`. */
export const FOREIGN_PHOTO_ID = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

export const tooLargeBody = {
  message: 'La foto supera los 15 MB.',
  data: null,
  title: 'Foto muy pesada',
  success: false,
  statusCode: 413,
} as const;

export const unsupportedFormatBody = {
  message: 'Solo se pueden subir fotos JPEG, PNG o WebP.',
  data: null,
  title: 'Formato no soportado',
  success: false,
  statusCode: 415,
} as const;

export const tooManyPhotosBody = {
  message: 'Esperá un minuto y volvé a probar.',
  data: null,
  title: 'Demasiadas fotos',
  success: false,
  statusCode: 429,
} as const;

export const repeatedUploadIdBody = {
  message: 'Generá un ID nuevo para esta foto.',
  data: null,
  title: 'ID de subida repetido',
  success: false,
  statusCode: 409,
} as const;

export const notYourPhotoBody = {
  message: 'Solo quien subió la foto puede cambiar la descripción.',
  data: null,
  title: 'No es tu foto',
  success: false,
  statusCode: 403,
} as const;

export const photoNotFoundBody = {
  message: 'Puede que la hayan eliminado.',
  data: null,
  title: 'Foto no encontrada',
  success: false,
  statusCode: 404,
} as const;

export const unavailableBody = {
  message: 'No pudimos procesar la foto. Intentá de nuevo.',
  data: null,
  title: 'Servicio no disponible',
  success: false,
  statusCode: 503,
} as const;

// --- Estado simulado ---------------------------------------------------------

interface StoredPhoto {
  foto: Foto;
  /** Identidad de quien la subió. */
  identidad: string;
  slug: string;
}

let byUploadId = new Map<string, StoredPhoto>();
let byId = new Map<string, StoredPhoto>();
/** Cuántas subidas llegaron en total (las pruebas lo leen). */
let receivedUploads: Array<{ uploadId: string; descripcion: string | null; slug: string }> = [];

/** Vuelve al estado inicial (sin fotos). */
export function resetPhotosMock(): void {
  byUploadId = new Map();
  byId = new Map();
  receivedUploads = [];
}

/** Los `POST` que llegaron al mock, en orden (con el `uploadId` y la descripción que viajaron). */
export function getReceivedUploads() {
  return receivedUploads;
}

function photoFor(
  nombre: string,
  descripcion: string | null,
  identidad: string,
  slug: string,
): StoredPhoto {
  const id = crypto.randomUUID();
  return {
    identidad,
    slug,
    foto: {
      id,
      descripcion,
      ancho: 1920,
      alto: 1280,
      autor: { nombre },
      createdAt: '2026-12-20T20:15:42.123Z',
      urls: { imagen: `/api/fotos/${id}/imagen`, miniatura: `/api/fotos/${id}/miniatura` },
    },
  };
}

function ok(statusCode: number, title: string, message: string, data: unknown) {
  return HttpResponse.json(
    { statusCode, title, message, success: true, data },
    { status: statusCode, headers },
  );
}

/** El orden del backend: 401 → 404 (slug sin evento) → 403 (no está en la lista) → el resto. */
function checkAccess(request: Request, slug: string) {
  const participante = participanteOfRequest(request);
  if (!participante) {
    return { error: HttpResponse.json(participanteMeUnauthorizedBody, { status: 401, headers }) };
  }
  const listed = listedEvents(participante.identidad).some((evento) => evento.slug === slug);
  if (!listed) {
    const known: string[] = [TODAY_EVENT_SLUG, PAST_EVENT_SLUG, NOT_LISTED_EVENT_SLUG];
    const exists = known.includes(slug);
    return {
      error: exists
        ? HttpResponse.json(notListedBody, { status: 403, headers })
        : HttpResponse.json(eventNotAvailableBody, { status: 404, headers }),
    };
  }
  return { participante };
}

// --- Handlers ------------------------------------------------------------------

export const albumConfigHandler = http.get('/api/album/config', () =>
  ok(200, 'Configuración del álbum', 'Límites de la subida de fotos.', albumConfig),
);

export const uploadPhotoHandler = http.post(
  '/api/album/:slug/fotos',
  async ({ request, params }) => {
    const slug = String(params.slug);
    const access = checkAccess(request, slug);
    if (access.error) return access.error;
    const { participante } = access;

    const form = await request.formData().catch(() => null);
    const uploadId = form?.get('uploadId');
    const file = form?.get('foto');
    const rawDescription = form?.get('descripcion');
    const descripcion =
      typeof rawDescription === 'string' && rawDescription.trim() !== ''
        ? rawDescription.trim()
        : null;
    if (typeof uploadId !== 'string' || !file) {
      return HttpResponse.json(
        {
          message: 'Revisa los campos marcados.',
          data: [
            file
              ? { path: 'uploadId', message: 'El ID de subida no es válido.' }
              : { path: 'foto', message: 'Elegí una foto para subir.' },
          ],
          title: 'Datos inválidos',
          success: false,
          statusCode: 400,
        },
        { status: 400, headers },
      );
    }
    receivedUploads.push({ uploadId, descripcion, slug });

    const existing = byUploadId.get(uploadId);
    if (existing) {
      if (existing.identidad !== participante.identidad || existing.slug !== slug) {
        return HttpResponse.json(repeatedUploadIdBody, { status: 409, headers });
      }
      return ok(200, 'Foto compartida', 'Tu foto ya está en el álbum.', { foto: existing.foto });
    }
    const stored = photoFor(participante.name, descripcion, participante.identidad, slug);
    byUploadId.set(uploadId, stored);
    byId.set(stored.foto.id, stored);
    return ok(201, 'Foto compartida', 'Tu foto ya está en el álbum.', { foto: stored.foto });
  },
);

export const updatePhotoDescriptionHandler = http.patch(
  '/api/album/:slug/fotos/:fotoId',
  async ({ request, params }) => {
    const slug = String(params.slug);
    const access = checkAccess(request, slug);
    if (access.error) return access.error;
    const fotoId = String(params.fotoId);
    if (fotoId === FOREIGN_PHOTO_ID) {
      return HttpResponse.json(notYourPhotoBody, { status: 403, headers });
    }
    const stored = byId.get(fotoId);
    if (!stored || stored.slug !== slug) {
      return HttpResponse.json(photoNotFoundBody, { status: 404, headers });
    }
    const body = (await request.json().catch(() => null)) as { descripcion?: unknown } | null;
    const raw = body?.descripcion;
    const descripcion = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
    stored.foto = { ...stored.foto, descripcion };
    return ok(200, 'Descripción guardada', 'Guardamos la descripción de tu foto.', {
      foto: stored.foto,
    });
  },
);

export const deletePhotoHandler = http.delete('/api/fotos/:fotoId', ({ params }) => {
  const fotoId = String(params.fotoId);
  const stored = byId.get(fotoId);
  if (!stored) return HttpResponse.json(photoNotFoundBody, { status: 404, headers });
  byId.delete(fotoId);
  for (const [uploadId, item] of byUploadId) if (item === stored) byUploadId.delete(uploadId);
  return ok(200, 'Foto eliminada', 'La foto se eliminó del álbum.', null);
});

// --- Overrides para pruebas ----------------------------------------------------

/** `413 Foto muy pesada` en la subida. */
export const uploadTooLargeHandler = http.post('/api/album/:slug/fotos', () =>
  HttpResponse.json(tooLargeBody, { status: 413, headers }),
);

/** `415 Formato no soportado` en la subida. */
export const uploadUnsupportedHandler = http.post('/api/album/:slug/fotos', () =>
  HttpResponse.json(unsupportedFormatBody, { status: 415, headers }),
);

/** `403 No estás en la lista` en la subida. */
export const uploadForbiddenHandler = http.post('/api/album/:slug/fotos', () =>
  HttpResponse.json(notListedBody, { status: 403, headers }),
);

/** `429 Demasiadas fotos` con `Retry-After`. */
export const uploadRateLimitedHandler = (retryAfterSeconds: number) =>
  http.post('/api/album/:slug/fotos', () =>
    HttpResponse.json(tooManyPhotosBody, {
      status: 429,
      headers: { ...headers, 'Retry-After': String(retryAfterSeconds) },
    }),
  );

/**
 * `503` en los primeros `failures` intentos y después sigue el handler normal de la subida: un
 * error de servidor que se recupera solo (la cola reintenta con el mismo `uploadId`).
 */
export const flakyUploadHandler = (failures: number) => {
  let remaining = failures;
  return http.post('/api/album/:slug/fotos', () => {
    if (remaining > 0) {
      remaining -= 1;
      return HttpResponse.json(unavailableBody, { status: 503, headers });
    }
    return undefined;
  });
};

export const photosHandlers = [
  albumConfigHandler,
  uploadPhotoHandler,
  updatePhotoDescriptionHandler,
  deletePhotoHandler,
];
