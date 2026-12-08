import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { isApiResponse } from '@/features/axios/helpers/api-response.helper';

/** `meta` de queries y mutaciones: `showToast: false` silencia el toast global. */
interface AppQueryMeta extends Record<string, unknown> {
  showToast?: boolean;
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: AppQueryMeta;
    mutationMeta: AppQueryMeta;
  }
}

/** Tiempo en que un dato se considera fresco (5 min). */
export const STALE_TIME = 5 * 60 * 1000;

/** Máximo de reintentos para errores de red y 5xx. */
export const MAX_RETRIES = 3;

/**
 * Decide si un error se reintenta:
 * - 4xx: nunca (el request está mal o no está permitido; repetirlo da lo mismo).
 * - Red caída / timeout y 5xx: hasta 3 veces.
 * - Respuesta que no cumple el contrato u otros errores: nunca.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const { kind, status } = getApiErrorInfo(error);
  const retriable = kind === 'network' || (kind === 'server' && status >= 500);
  return retriable && failureCount < MAX_RETRIES;
}

/** Espera creciente entre reintentos: 1 s, 2 s, 4 s… con tope de 30 s. */
export function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

/**
 * Toast global de un error con su `title` y su `message`. Un 401 no muestra toast: la sesión
 * vencida la avisa el modal "Sesión expirada" y las rutas protegidas redirigen al login.
 */
export function toastApiError(error: unknown): void {
  const info = getApiErrorInfo(error);
  if (info.status === 401) return;
  toast.error(info.title, { description: info.message });
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.showToast === false) return;
        toastApiError(error);
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: (data, _variables, _onMutateResult, mutation) => {
        if (mutation.meta?.showToast === false) return;
        if (isApiResponse(data)) toast.success(data.title, { description: data.message });
      },
      onError: (error, _variables, _onMutateResult, mutation) => {
        if (mutation.meta?.showToast === false) return;
        toastApiError(error);
      },
    }),
    defaultOptions: {
      queries: { staleTime: STALE_TIME, retry: shouldRetry, retryDelay },
      mutations: { retry: false },
    },
  });
}
