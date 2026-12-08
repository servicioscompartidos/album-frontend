import { parseApiData } from '@/features/axios/helpers/api-response.helper';
import { api } from '@/features/axios/lib/axios.lib';
import {
  participanteMeDataSchema,
  registroDataSchema,
} from '@/schemas/participants/participants.schema';
import type {
  ParticipanteMeData,
  RegistroBody,
  RegistroData,
} from '@/types/participants/participants.type';

/**
 * POST /api/participantes/registro: crea (201) o reutiliza (200) el contacto por su identidad
 * y devuelve el token del dispositivo.
 */
export async function register(body: RegistroBody): Promise<RegistroData> {
  const response = await api.post<unknown>('/participantes/registro', body);
  return parseApiData(registroDataSchema, response);
}

/** GET /api/participantes/me: el participante del token (`X-Device-Token`), o 401. */
export async function me(signal?: AbortSignal): Promise<ParticipanteMeData> {
  const response = await api.get<unknown>('/participantes/me', { signal });
  return parseApiData(participanteMeDataSchema, response);
}
