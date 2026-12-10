import { parseApiData } from '@/features/axios/helpers/api-response.helper';
import { api } from '@/features/axios/lib/axios.lib';
import {
  albumConfigDataSchema,
  albumPageDataSchema,
  fotoDataSchema,
  fotoDetalleDataSchema,
} from '@/schemas/photos/photos.schema';
import type {
  AlbumConfig,
  AlbumPage,
  DescripcionBody,
  Foto,
  FotoDetalle,
  UploadPhotoInput,
} from '@/types/photos/photos.type';

/**
 * Timeout de la subida de una foto: mucho más largo que los 10 s por defecto (con poca señal,
 * 1-2 MB tardan minutos). Si vence, es un error de red y la cola reintenta.
 */
export const UPLOAD_TIMEOUT = 180_000;

/** GET /api/album/config (público): máximo de fotos por vez, peso máximo y formatos. */
export async function getConfig(signal?: AbortSignal): Promise<AlbumConfig> {
  const response = await api.get<unknown>('/album/config', { signal });
  return parseApiData(albumConfigDataSchema, response);
}

/**
 * POST /api/album/:slug/fotos (multipart: `foto`, `uploadId`, `descripcion`). Una foto por request.
 * `201` la crea y `200` es un reintento con el mismo `uploadId` (devuelve la misma foto): para
 * quien llama es lo mismo. 4xx definitivos: 400, 403, 404, 409, 413, 415; reintentables: 408,
 * 429, 5xx y los errores de red.
 */
export async function upload(input: UploadPhotoInput): Promise<Foto> {
  const form = new FormData();
  form.append('uploadId', input.uploadId);
  if (input.descripcion) form.append('descripcion', input.descripcion);
  form.append('foto', input.file, 'foto.jpg');
  const response = await api.post<unknown>(`/album/${encodeURIComponent(input.slug)}/fotos`, form, {
    timeout: UPLOAD_TIMEOUT,
    // Sin esto, Axios manda el FormData como JSON (la instancia tiene `application/json` por
    // defecto). Con `multipart/form-data` lo deja tal cual y el navegador agrega el `boundary`.
    headers: { 'Content-Type': 'multipart/form-data' },
    signal: input.signal,
    onUploadProgress: (event) => {
      if (event.total)
        input.onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    },
  });
  return parseApiData(fotoDataSchema, response).foto;
}

/** PATCH /api/album/:slug/fotos/:fotoId: cambia la descripción (solo su autor; 403 si no). */
export async function updateDescription(
  slug: string,
  fotoId: string,
  body: DescripcionBody,
): Promise<Foto> {
  const response = await api.patch<unknown>(
    `/album/${encodeURIComponent(slug)}/fotos/${encodeURIComponent(fotoId)}`,
    body,
  );
  return parseApiData(fotoDataSchema, response).foto;
}

/** GET /api/album/:slug/fotos: una página de fotos visibles, de la más nueva a la más vieja. */
export async function listAlbum(
  slug: string,
  params: { cursor?: string | null; limite?: number },
  signal?: AbortSignal,
): Promise<AlbumPage> {
  const response = await api.get<unknown>(`/album/${encodeURIComponent(slug)}/fotos`, {
    params: { cursor: params.cursor ?? undefined, limite: params.limite },
    signal,
  });
  return parseApiData(albumPageDataSchema, response);
}

/** GET /api/fotos/:fotoId: el detalle con las fotos vecinas (404 si no existe u oculta). */
export async function getPhoto(fotoId: string, signal?: AbortSignal): Promise<FotoDetalle> {
  const response = await api.get<unknown>(`/fotos/${encodeURIComponent(fotoId)}`, { signal });
  return parseApiData(fotoDetalleDataSchema, response);
}
