import { z } from 'zod';

/**
 * Cliente HTTP único de la app. Es el ÚNICO archivo que usa `fetch`.
 *
 * - Pide siempre a rutas relativas `/api/...` (en desarrollo las atiende el proxy de Vite;
 *   en los ambientes desplegados, nginx), con `credentials: 'include'`.
 * - Entiende la convención `ApiResponse` / `ApiError` del backend:
 *   éxito `{ statusCode, title, message, success: true, data, warnings? }`,
 *   error `{ statusCode, title, message, success: false, data }`.
 * - Devuelve `data` validado con el esquema zod del contrato, o lanza `ApiClientError`.
 */

/** Tiempo máximo de espera de una respuesta antes de darla por perdida. */
export const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Origen del error:
 * - `server`: el servidor respondió con `success: false` (o con un 5xx sin cuerpo de la API).
 * - `network`: no hubo respuesta (red caída o timeout).
 * - `invalid-response`: hubo respuesta, pero no cumple la convención o el esquema del contrato.
 */
export type ApiClientErrorKind = 'server' | 'network' | 'invalid-response';

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly title: string;
  readonly data: unknown;
  readonly kind: ApiClientErrorKind;

  constructor(params: {
    statusCode: number;
    title: string;
    message: string;
    data?: unknown;
    kind: ApiClientErrorKind;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.statusCode = params.statusCode;
    this.title = params.title;
    this.data = params.data ?? null;
    this.kind = params.kind;
  }
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return error instanceof ApiClientError;
}

const NETWORK_ERROR = {
  statusCode: 0,
  title: 'Sin conexión',
  message: 'No pudimos comunicarnos con el servidor. Revisa tu conexión e intenta de nuevo.',
} as const;

const UNEXPECTED_RESPONSE_TITLE = 'Respuesta inesperada';
const UNEXPECTED_RESPONSE_MESSAGE =
  'El servidor respondió algo que no esperábamos. Intenta de nuevo y, si se repite, avisa al equipo.';

const UNAVAILABLE_TITLE = 'Servidor no disponible';
const UNAVAILABLE_MESSAGE =
  'El servidor no responde en este momento. Intenta de nuevo en unos minutos.';

/** Cuerpo de un error de la API (`ApiError.getResponse()` o un `ApiResponse` con `success: false`). */
const apiErrorBodySchema = z.object({
  statusCode: z.number().int(),
  title: z.string(),
  message: z.string(),
  success: z.literal(false),
  data: z.unknown(),
});

/** Sobre de un éxito de la API; `data` se valida después con el esquema del contrato. */
const apiSuccessBodySchema = z.object({
  statusCode: z.number().int(),
  title: z.string(),
  message: z.string(),
  success: z.literal(true),
  data: z.unknown(),
  warnings: z.array(z.unknown()).optional(),
});

/** Elemento de `data` en un 400 de validación. */
export const validationIssueSchema = z.object({
  path: z.string(),
  message: z.string(),
});
export type ValidationIssue = z.infer<typeof validationIssueSchema>;

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface RequestOptions {
  /** Señal para cancelar el request (la pasa TanStack Query). */
  signal?: AbortSignal;
}

function logInDev(message: string, detail: unknown): void {
  if (import.meta.env.DEV) {
    console.error(`[api] ${message}`, detail);
  }
}

function unexpectedResponse(statusCode: number, detail: unknown, context: string): ApiClientError {
  logInDev(`${UNEXPECTED_RESPONSE_TITLE}: ${context}`, detail);
  return new ApiClientError({
    statusCode,
    title: UNEXPECTED_RESPONSE_TITLE,
    message: UNEXPECTED_RESPONSE_MESSAGE,
    kind: 'invalid-response',
  });
}

/** Combina la señal de quien llama con el timeout del cliente. */
function withTimeout(signal: AbortSignal | undefined): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

function assertApiPath(path: string): void {
  if (!path.startsWith('/api/')) {
    throw new Error(`El cliente HTTP solo pide rutas relativas /api/... (recibió "${path}").`);
  }
}

async function request<TSchema extends z.ZodType>(
  method: HttpMethod,
  path: string,
  dataSchema: TSchema,
  body: unknown,
  options: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  assertApiPath(path);

  const headers: Record<string, string> = { Accept: 'application/json' };
  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const { signal, cleanup } = withTimeout(options.signal);
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: requestBody,
      credentials: 'include',
      signal,
    });
  } catch (error) {
    // Si quien llama canceló el request, se propaga la cancelación tal cual.
    if (options.signal?.aborted) throw error;
    throw new ApiClientError({ ...NETWORK_ERROR, kind: 'network' });
  } finally {
    cleanup();
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch (error) {
    // Sin cuerpo JSON: un 502/503/504 del proxy significa que el backend no está.
    if (response.status >= 502 && response.status <= 504) {
      throw new ApiClientError({
        statusCode: response.status,
        title: UNAVAILABLE_TITLE,
        message: UNAVAILABLE_MESSAGE,
        kind: 'server',
      });
    }
    throw unexpectedResponse(response.status, error, `${method} ${path} no devolvió JSON`);
  }

  const errorBody = apiErrorBodySchema.safeParse(json);
  if (errorBody.success) {
    throw new ApiClientError({
      statusCode: errorBody.data.statusCode,
      title: errorBody.data.title,
      message: errorBody.data.message,
      data: errorBody.data.data,
      kind: 'server',
    });
  }

  const successBody = apiSuccessBodySchema.safeParse(json);
  if (!successBody.success) {
    throw unexpectedResponse(
      response.status,
      { body: json, issues: successBody.error.issues },
      `${method} ${path} no sigue la convención ApiResponse`,
    );
  }

  const data = dataSchema.safeParse(successBody.data.data);
  if (!data.success) {
    throw unexpectedResponse(
      response.status,
      { body: json, issues: data.error.issues },
      `${method} ${path}: data no cumple el contrato`,
    );
  }
  return data.data;
}

export function apiGet<TSchema extends z.ZodType>(
  path: string,
  dataSchema: TSchema,
  options?: RequestOptions,
): Promise<z.infer<TSchema>> {
  return request('GET', path, dataSchema, undefined, options);
}

export function apiPost<TSchema extends z.ZodType>(
  path: string,
  body: unknown,
  dataSchema: TSchema,
  options?: RequestOptions,
): Promise<z.infer<TSchema>> {
  return request('POST', path, dataSchema, body, options);
}

export function apiPatch<TSchema extends z.ZodType>(
  path: string,
  body: unknown,
  dataSchema: TSchema,
  options?: RequestOptions,
): Promise<z.infer<TSchema>> {
  return request('PATCH', path, dataSchema, body, options);
}

export function apiPut<TSchema extends z.ZodType>(
  path: string,
  body: unknown,
  dataSchema: TSchema,
  options?: RequestOptions,
): Promise<z.infer<TSchema>> {
  return request('PUT', path, dataSchema, body, options);
}

export function apiDelete<TSchema extends z.ZodType>(
  path: string,
  dataSchema: TSchema,
  options?: RequestOptions & { body?: unknown },
): Promise<z.infer<TSchema>> {
  return request('DELETE', path, dataSchema, options?.body, options);
}

/**
 * Lee un archivo JSON estático del mismo origen (por ejemplo `/config.json`), que no sigue
 * la convención `ApiResponse`. Devuelve `null` si no carga o no cumple el esquema.
 */
export async function getStaticJson<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
): Promise<z.infer<TSchema> | null> {
  const { signal, cleanup } = withTimeout(undefined);
  try {
    const response = await fetch(path, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    });
    if (!response.ok) return null;
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      logInDev(`${path} no cumple el esquema`, parsed.error.issues);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  } finally {
    cleanup();
  }
}
