import { queryOptions } from '@tanstack/react-query';

import { getConfig } from '@/services/photos/photos.service';

/** Query keys de las fotos (único lugar donde se definen). */
export const photoKeys = {
  all: ['photos'] as const,
  config: () => [...photoKeys.all, 'config'] as const,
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
