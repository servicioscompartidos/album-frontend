import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { ALBUM_PAGE_LIMIT } from '@/schemas/photos/photos.schema';
import { getConfig, getPhoto, listAlbum } from '@/services/photos/photos.service';

/** Query keys de las fotos (único lugar donde se definen). */
export const photoKeys = {
  all: ['photos'] as const,
  config: () => [...photoKeys.all, 'config'] as const,
  album: (slug: string) => [...photoKeys.all, 'album', slug] as const,
  detail: (fotoId: string) => [...photoKeys.all, 'detail', fotoId] as const,
};

/** Configuración del álbum (máximo de fotos por vez, formatos). Casi nunca cambia. Sin toast: la pantalla usa valores por defecto si falla. */
export function albumConfigOptions() {
  return queryOptions({
    queryKey: photoKeys.config(),
    queryFn: ({ signal }) => getConfig(signal),
    staleTime: 60 * 60 * 1000,
    meta: { showToast: false },
  });
}

/**
 * El álbum del evento con cursor. Nunca se refresca solo (el tiempo real lo mantiene al día y
 * `reset` lo recarga): refrescar páginas en segundo plano movería las fotos ya puestas.
 */
export function albumOptions(slug: string) {
  return infiniteQueryOptions({
    queryKey: photoKeys.album(slug),
    queryFn: ({ pageParam, signal }) =>
      listAlbum(slug, { cursor: pageParam, limite: ALBUM_PAGE_LIMIT }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.siguienteCursor,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    meta: { showToast: false },
  });
}

/** El detalle de una foto (con anteriorId/siguienteId). Sin toast: la pantalla muestra su error. */
export function photoDetailOptions(fotoId: string) {
  return queryOptions({
    queryKey: photoKeys.detail(fotoId),
    queryFn: ({ signal }) => getPhoto(fotoId, signal),
    staleTime: 30_000,
    retry: false,
    meta: { showToast: false },
  });
}
