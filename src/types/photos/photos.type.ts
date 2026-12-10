import type { z } from 'zod';

import type {
  albumConfigDataSchema,
  descripcionBodySchema,
  fotoDataSchema,
  fotoSchema,
} from '@/schemas/photos/photos.schema';

export type AlbumConfig = z.infer<typeof albumConfigDataSchema>;
export type Foto = z.infer<typeof fotoSchema>;
export type FotoData = z.infer<typeof fotoDataSchema>;
/** Body de PATCH /api/album/:slug/fotos/:fotoId (la descripción ya normalizada). */
export type DescripcionBody = z.output<typeof descripcionBodySchema>;

/** Lo que necesita `upload`. */
export interface UploadPhotoInput {
  slug: string;
  uploadId: string;
  file: Blob;
  /** Descripción ya recortada; vacía o ausente = sin descripción. */
  descripcion?: string;
  signal?: AbortSignal;
  /** Avance de la subida, de 0 a 100. */
  onProgress?: (percent: number) => void;
}
