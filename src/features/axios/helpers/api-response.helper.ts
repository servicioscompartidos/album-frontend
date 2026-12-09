import type { AxiosResponse } from 'axios';
import { z } from 'zod';

import type { ApiResponse } from '@/features/axios/types/axios.type';

/** Sobre de un éxito de la API; `data` se valida después con el esquema del contrato. */
const apiSuccessBodySchema = z.object({
  statusCode: z.number().int(),
  title: z.string(),
  message: z.string(),
  success: z.literal(true),
  data: z.unknown(),
  warnings: z.array(z.unknown()).optional(),
});

/** Cuerpo de un error de la API (`ApiError.getResponse()` o un `ApiResponse` con `success: false`). */
export const apiErrorBodySchema = z.object({
  statusCode: z.number().int(),
  title: z.string(),
  message: z.string(),
  success: z.literal(false),
  data: z.unknown(),
});

export const validationIssueSchema = z.object({ path: z.string(), message: z.string() });

/** La respuesta llegó, pero no cumple la convención `ApiResponse` o el esquema del contrato. */
export class UnexpectedResponseError extends Error {
  readonly status: number;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'UnexpectedResponseError';
    this.status = status;
  }
}

export function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  return apiSuccessBodySchema.safeParse(value).success;
}

function describe(response: AxiosResponse): string {
  return `${response.config.method?.toUpperCase() ?? 'GET'} ${response.config.url ?? ''}`;
}

function logInDev(message: string, detail: unknown): void {
  if (import.meta.env.DEV) console.error(`[api] ${message}`, detail);
}

/**
 * Devuelve el `data` de un `ApiResponse` validado con el esquema zod del contrato.
 * Si la respuesta no cumple la convención o el esquema, lanza `UnexpectedResponseError`
 * (y en desarrollo deja el detalle en la consola).
 */
export function parseApiData<TSchema extends z.ZodType>(
  schema: TSchema,
  response: AxiosResponse<unknown>,
): z.infer<TSchema> {
  const envelope = apiSuccessBodySchema.safeParse(response.data);
  if (!envelope.success) {
    const detail = `${describe(response)} no sigue la convención ApiResponse`;
    logInDev(detail, { body: response.data, issues: envelope.error.issues });
    throw new UnexpectedResponseError(response.status, detail);
  }
  const data = schema.safeParse(envelope.data.data);
  if (!data.success) {
    const detail = `${describe(response)}: data no cumple el contrato`;
    logInDev(detail, { body: response.data, issues: data.error.issues });
    throw new UnexpectedResponseError(response.status, detail);
  }
  return data.data;
}

/** El `ApiResponse` completo de un éxito, con `data` validado (para quien necesita `message` o `warnings`). */
export interface ParsedApiResponse<T> {
  statusCode: number;
  title: string;
  message: string;
  data: T;
  warnings: unknown[];
}

/**
 * Como `parseApiData`, pero devuelve también `title`, `message` y `warnings` del sobre
 * (por ejemplo, el resultado de una importación con sus avisos).
 */
export function parseApiResponse<TSchema extends z.ZodType>(
  schema: TSchema,
  response: AxiosResponse<unknown>,
): ParsedApiResponse<z.infer<TSchema>> {
  const data = parseApiData(schema, response);
  const envelope = apiSuccessBodySchema.parse(response.data);
  return {
    statusCode: envelope.statusCode,
    title: envelope.title,
    message: envelope.message,
    data,
    warnings: envelope.warnings ?? [],
  };
}
