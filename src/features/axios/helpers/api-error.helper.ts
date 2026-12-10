import { isAxiosError, isCancel } from 'axios';

import {
  apiErrorBodySchema,
  UnexpectedResponseError,
} from '@/features/axios/helpers/api-response.helper';
import type { ApiErrorInfo } from '@/features/axios/types/axios.type';

export const NETWORK_ERROR_TITLE = 'Sin conexión';
export const NETWORK_ERROR_MESSAGE =
  'No pudimos comunicarnos con el servidor. Revisa tu conexión e intenta de nuevo.';

const UNEXPECTED_RESPONSE_TITLE = 'Respuesta inesperada';
const UNEXPECTED_RESPONSE_MESSAGE =
  'El servidor respondió algo que no esperábamos. Intenta de nuevo y, si se repite, avisa al equipo.';

const UNAVAILABLE_TITLE = 'Servidor no disponible';
const UNAVAILABLE_MESSAGE =
  'El servidor no responde en este momento. Intenta de nuevo en unos minutos.';

const UNKNOWN_TITLE = 'Algo salió mal';
const UNKNOWN_MESSAGE = 'Intenta de nuevo en unos segundos.';

/**
 * Traduce cualquier error de una llamada a la API a `{ status, title, message, data, kind }`.
 * Es el único lugar que sabe leer un `AxiosError`: la UI muestra siempre `title` y `message`.
 */
export function getApiErrorInfo(error: unknown): ApiErrorInfo {
  if (error instanceof UnexpectedResponseError) {
    return {
      status: error.status,
      title: UNEXPECTED_RESPONSE_TITLE,
      message: UNEXPECTED_RESPONSE_MESSAGE,
      data: null,
      kind: 'invalid-response',
    };
  }

  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      return {
        status: 0,
        title: NETWORK_ERROR_TITLE,
        message: NETWORK_ERROR_MESSAGE,
        data: null,
        kind: 'network',
      };
    }
    const body = apiErrorBodySchema.safeParse(response.data);
    if (body.success) {
      return {
        status: response.status,
        title: body.data.title,
        message: body.data.message,
        data: body.data.data,
        kind: 'server',
      };
    }
    // Sin cuerpo de la API: un 502/503/504 del proxy significa que el backend no está.
    if (response.status >= 502 && response.status <= 504) {
      return {
        status: response.status,
        title: UNAVAILABLE_TITLE,
        message: UNAVAILABLE_MESSAGE,
        data: null,
        kind: 'server',
      };
    }
    return {
      status: response.status,
      title: UNEXPECTED_RESPONSE_TITLE,
      message: UNEXPECTED_RESPONSE_MESSAGE,
      data: null,
      kind: 'invalid-response',
    };
  }

  return { status: 0, title: UNKNOWN_TITLE, message: UNKNOWN_MESSAGE, data: null, kind: 'unknown' };
}

/** Status HTTP de un error de la API (0 si no hubo respuesta o no es un error HTTP). */
export function getErrorStatus(error: unknown): number {
  return isAxiosError(error) ? (error.response?.status ?? 0) : 0;
}

/**
 * Un request con `responseType: 'blob'` recibe también el cuerpo de un error como `Blob`. Lo lee
 * de vuelta como JSON (el `ApiError`) para que `getApiErrorInfo` y el interceptor lo vean igual
 * que cualquier otro error. Devuelve el mismo error.
 */
export async function readBlobError(error: unknown): Promise<unknown> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await error.response.data.text()) as unknown;
    } catch {
      // No era JSON: queda como estaba.
    }
  }
  return error;
}

/** ¿El request se canceló a propósito (`AbortController`)? */
export function isRequestCancelled(error: unknown): boolean {
  return isCancel(error);
}

/** Tope de lo que se le hace caso a `Retry-After` (una respuesta rara no deja dormida a la cola). */
const MAX_RETRY_AFTER_MS = 120_000;

/** Espera que pide el header `Retry-After` (forma numérica, en segundos) en milisegundos, o `null`. */
export function getRetryAfterMs(error: unknown): number | null {
  if (!isAxiosError(error)) return null;
  const raw: unknown = error.response?.headers?.['retry-after'];
  const seconds = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : Number.NaN;
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
}
