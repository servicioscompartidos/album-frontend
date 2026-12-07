import { QueryClient } from '@tanstack/react-query';

import { isApiClientError } from '@/api/client';

/** Máximo de reintentos para errores de red y 5xx. */
export const MAX_RETRIES = 3;

/**
 * Decide si un error se reintenta:
 * - 4xx: nunca (el request está mal o no está permitido; repetirlo da lo mismo).
 * - Red caída / timeout (statusCode 0) y 5xx: hasta 3 veces.
 * - Respuesta que no cumple el contrato u otros errores: nunca.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (!isApiClientError(error)) return false;
  const retriable =
    error.kind === 'network' || (error.kind === 'server' && error.statusCode >= 500);
  return retriable && failureCount < MAX_RETRIES;
}

/** Espera creciente entre reintentos: 1 s, 2 s, 4 s… con tope de 30 s. */
export function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, retryDelay },
      mutations: { retry: shouldRetry, retryDelay },
    },
  });
}
