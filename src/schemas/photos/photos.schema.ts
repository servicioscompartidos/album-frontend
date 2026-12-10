/**
 * Esquemas de la subida de fotos (módulo Photos), copiados de `album-backend/docs/api/contratos.md`,
 * sección "Feature 3, fase 1: subida de fotos" (que copia textual `src/modules/photos/validators.ts`
 * del backend). Si el contrato cambia, se actualiza esta copia (y los mocks de
 * src/mocks/handlers/photos.handlers.ts).
 */
import { z } from 'zod';

export const UPLOAD_ID_MESSAGE = 'El ID de subida no es válido.';
export const DESCRIPTION_MAX = 300;
export const DESCRIPTION_MESSAGE = 'La descripción admite hasta 300 caracteres.';

/** Campo `uploadId` del multipart de POST /api/album/:slug/fotos. */
export const uploadIdSchema = z.uuid({ message: UPLOAD_ID_MESSAGE });

/** Descripción: sin espacios en los extremos, hasta 300 caracteres; vacía se guarda como `null`. */
export const descripcionSchema = z
  .string()
  .trim()
  .max(DESCRIPTION_MAX, { message: DESCRIPTION_MESSAGE })
  .transform((value) => (value === '' ? null : value));

/** Body de PATCH /api/album/:slug/fotos/:fotoId */
export const descripcionBodySchema = z.object({
  descripcion: descripcionSchema.nullable(),
});

/** `data` de GET /api/album/config */
export const albumConfigDataSchema = z.object({
  maxFotosPorSubida: z.number().int().min(1),
  maxMbPorFoto: z.number().int().min(1),
  formatos: z.array(z.string()),
});

/** La foto de las respuestas (un solo serializador del backend). */
export const fotoSchema = z.object({
  id: z.uuid(),
  descripcion: z.string().nullable(),
  ancho: z.number().int(),
  alto: z.number().int(),
  autor: z.object({ nombre: z.string() }),
  createdAt: z.iso.datetime(),
  urls: z.object({ imagen: z.string(), miniatura: z.string() }),
});

/** `data` de POST /api/album/:slug/fotos (201, o 200 si es un reintento) y de PATCH .../:fotoId */
export const fotoDataSchema = z.object({ foto: fotoSchema });
