import type { z } from 'zod';

import type {
  albumConfigDataSchema,
  albumFotoEventSchema,
  albumIdEventSchema,
  albumPageDataSchema,
  fotoDetalleDataSchema,
  descripcionBodySchema,
  fotoDataSchema,
  fotoSchema,
} from '@/schemas/photos/photos.schema';

export type AlbumConfig = z.infer<typeof albumConfigDataSchema>;
export type Foto = z.infer<typeof fotoSchema>;
export type FotoData = z.infer<typeof fotoDataSchema>;
export type AlbumPage = z.infer<typeof albumPageDataSchema>;
export type FotoDetalle = z.infer<typeof fotoDetalleDataSchema>;
export type AlbumFotoEvent = z.infer<typeof albumFotoEventSchema>;
export type AlbumIdEvent = z.infer<typeof albumIdEventSchema>;
/** Un cambio del álbum ya validado, listo para aplicar a la caché. */
export type AlbumFotoChange =
  | ({ type: 'foto-nueva' } & AlbumFotoEvent)
  | ({ type: 'foto-actualizada' } & AlbumFotoEvent)
  | ({ type: 'foto-visible' } & AlbumFotoEvent);
export type AlbumIdChange =
  ({ type: 'foto-oculta' } & AlbumIdEvent) | ({ type: 'foto-eliminada' } & AlbumIdEvent);
export type AlbumChange = AlbumFotoChange | AlbumIdChange;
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
