import type { UseFormSetError } from 'react-hook-form';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import {
  conflictoCampoDataSchema,
  importEnCursoDataSchema,
} from '@/schemas/participants/event-participants.schema';
import type { ParticipantFormValues } from '@/types/participants/event-participants.type';

/**
 * 409 "Ya está en la lista" (alta) o "Identidad repetida" (edición): el `data` trae
 * `path: ['identidad']`, así que el mensaje va junto al campo. Devuelve `true` si lo pudo poner.
 */
export function applyIdentityConflict(
  error: unknown,
  setError: UseFormSetError<ParticipantFormValues>,
): boolean {
  const info = getApiErrorInfo(error);
  if (info.kind !== 'server' || info.status !== 409) return false;
  const data = conflictoCampoDataSchema.safeParse(info.data);
  if (!data.success || !data.data.path.includes('identidad')) return false;
  setError('identidad', { type: 'server', message: info.message });
  return true;
}

/** La importación a la que engancharse si el error es el 409 "Importación en curso". */
export function getImportInProgress(error: unknown): { id: string; eventoId: string } | null {
  const info = getApiErrorInfo(error);
  if (info.status !== 409) return null;
  const data = importEnCursoDataSchema.safeParse(info.data);
  return data.success ? data.data.importacion : null;
}
