import { queryOptions } from '@tanstack/react-query';

import { getHealth, getHealthLive } from '@/services/core/health.service';

/** Query keys del health (único lugar donde se definen). */
export const healthKeys = {
  all: ['core', 'health'] as const,
  health: () => [...healthKeys.all] as const,
  live: () => [...healthKeys.all, 'live'] as const,
};

/**
 * Las consultas de health no se reintentan ni muestran toast: la pantalla /estado informa el
 * estado del momento (un 503 de base caída es un estado, no un fallo pasajero), con el error
 * dentro de su tarjeta y su botón "Actualizar".
 */
export function healthLiveOptions() {
  return queryOptions({
    queryKey: healthKeys.live(),
    queryFn: ({ signal }) => getHealthLive(signal),
    retry: false,
    staleTime: 0,
    meta: { showToast: false },
  });
}

export function healthOptions() {
  return queryOptions({
    queryKey: healthKeys.health(),
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    staleTime: 0,
    meta: { showToast: false },
  });
}
