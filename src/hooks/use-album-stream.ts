import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { acquireAlbumStream } from '@/features/album/album-stream';

/**
 * Mantiene abierta la conexión en vivo del evento mientras la página está montada. Es una sola
 * conexión por evento (la comparten el álbum y el detalle): se abre con el primero que la pide y
 * se cierra cuando ya nadie la usa. El álbum la pide recién cuando tiene su primera página (arranca
 * desde su `ultimoCambio`: sin hueco entre la lista y el canal).
 */
export function useAlbumStream(slug: string, enabled = true): void {
  const queryClient = useQueryClient();
  useEffect(
    () => (enabled ? acquireAlbumStream(queryClient, slug) : undefined),
    [queryClient, slug, enabled],
  );
}
