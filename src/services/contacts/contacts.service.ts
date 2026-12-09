import { z } from 'zod';

import {
  parseApiData,
  parseApiResponse,
  type ParsedApiResponse,
} from '@/features/axios/helpers/api-response.helper';
import { api } from '@/features/axios/lib/axios.lib';
import {
  contactoDataSchema,
  contactosDataSchema,
  importAvisoSchema,
  importDataSchema,
  importIniciadaDataSchema,
} from '@/schemas/contacts/contacts.schema';
import type {
  ContactoBody,
  ContactoData,
  ContactoPatchBody,
  ContactosData,
  ContactosParams,
  ImportAviso,
  ImportBody,
  ImportData,
  ImportIniciadaData,
} from '@/types/contacts/contacts.type';

/** Avance de la subida (lo que entrega Axios en `onUploadProgress`). */
export interface UploadProgress {
  loaded: number;
  total?: number;
}

/** Timeout de la subida de la importación (hasta 10 MB de JSON): más largo que los 10 s por defecto. */
export const IMPORT_UPLOAD_TIMEOUT = 120_000;

/** GET /api/contactos: lista paginada con el resumen de toda la lista. */
export async function list(params: ContactosParams, signal?: AbortSignal): Promise<ContactosData> {
  const response = await api.get<unknown>('/contactos', {
    params: {
      buscar: params.buscar || undefined,
      estado: params.estado,
      pagina: params.pagina,
      porPagina: params.porPagina,
    },
    signal,
  });
  return parseApiData(contactosDataSchema, response);
}

/** POST /api/contactos: alta manual (201). 409 si la identidad ya existe. */
export async function create(body: ContactoBody): Promise<ContactoData> {
  const response = await api.post<unknown>('/contactos', body);
  return parseApiData(contactoDataSchema, response);
}

/** PATCH /api/contactos/:id */
export async function update(id: string, body: ContactoPatchBody): Promise<ContactoData> {
  const response = await api.patch<unknown>(`/contactos/${id}`, body);
  return parseApiData(contactoDataSchema, response);
}

/** POST /api/contactos/:id/desactivar */
export async function deactivate(id: string): Promise<ContactoData> {
  const response = await api.post<unknown>(`/contactos/${id}/desactivar`);
  return parseApiData(contactoDataSchema, response);
}

/** POST /api/contactos/:id/reactivar. A un ganador se le manda `confirmar: true`. */
export async function reactivate(id: string, confirmar?: boolean): Promise<ContactoData> {
  const response = await api.post<unknown>(
    `/contactos/${id}/reactivar`,
    confirmar ? { confirmar: true } : {},
  );
  return parseApiData(contactoDataSchema, response);
}

/** DELETE /api/contactos/:id. 409 si tiene un premio. */
export async function remove(id: string): Promise<void> {
  await api.delete<unknown>(`/contactos/${id}`);
}

/**
 * POST /api/contactos/importaciones: manda las filas ya leídas y devuelve `202` con el id de la
 * importación. El procesamiento sigue en el servidor (el avance llega por SSE).
 */
export async function startImport(
  body: ImportBody,
  onUploadProgress?: (event: UploadProgress) => void,
): Promise<ImportIniciadaData> {
  const response = await api.post<unknown>('/contactos/importaciones', body, {
    timeout: IMPORT_UPLOAD_TIMEOUT,
    onUploadProgress,
  });
  return parseApiData(importIniciadaDataSchema, response);
}

/** Estado de una importación (`GET /api/contactos/importaciones/:id`), con su mensaje y sus avisos. */
export interface ImportStatus {
  message: string;
  data: ImportData;
  warnings: ImportAviso[];
}

/** GET /api/contactos/importaciones/:id: lo usa el frontend si el stream se corta. */
export async function getImport(id: string): Promise<ImportStatus> {
  const response = await api.get<unknown>(`/contactos/importaciones/${id}`);
  const parsed: ParsedApiResponse<ImportData> = parseApiResponse(importDataSchema, response);
  const warnings = z.array(importAvisoSchema).safeParse(parsed.warnings);
  return {
    message: parsed.message,
    data: parsed.data,
    warnings: warnings.success ? warnings.data : [],
  };
}
