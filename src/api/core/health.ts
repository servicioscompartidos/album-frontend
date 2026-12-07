import { queryOptions } from '@tanstack/react-query';

import { apiGet } from '@/api/client';
import { healthDataSchema, healthLiveDataSchema } from '@/api/contracts/core';
import { coreKeys } from '@/api/core/keys';

/**
 * Las consultas de health no se reintentan: la pantalla /estado informa el estado del momento
 * (un 503 de base caída es un estado, no un fallo pasajero) y tiene su botón "Actualizar".
 */
export const healthLiveQueryOptions = () =>
  queryOptions({
    queryKey: coreKeys.healthLive(),
    queryFn: ({ signal }) => apiGet('/api/health/live', healthLiveDataSchema, { signal }),
    retry: false,
  });

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: coreKeys.health(),
    queryFn: ({ signal }) => apiGet('/api/health', healthDataSchema, { signal }),
    retry: false,
  });
