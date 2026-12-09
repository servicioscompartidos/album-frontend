import type { UseFormSetError } from 'react-hook-form';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import {
  conflictoCampoDataSchema,
  importEnCursoDataSchema,
  requiereConfirmacionDataSchema,
} from '@/schemas/contacts/contacts.schema';
import type { ContactFormValues } from '@/types/contacts/contacts.type';

/**
 * 409 "Identidad repetida" (alta y edición): el `data` trae `path: ['identidad']`, así que el
 * mensaje va junto al campo. Devuelve `true` si lo pudo poner.
 */
export function applyIdentityConflict(
  error: unknown,
  setError: UseFormSetError<ContactFormValues>,
): boolean {
  const info = getApiErrorInfo(error);
  if (info.kind !== 'server' || info.status !== 409) return false;
  const data = conflictoCampoDataSchema.safeParse(info.data);
  if (!data.success || !data.data.path.includes('identidad')) return false;
  setError('identidad', { type: 'server', message: info.message });
  return true;
}

/** 409 "Confirmación necesaria" al reactivar a un ganador (el motivo viene en el `data`). */
export function isReactivateConfirmationRequired(error: unknown): boolean {
  const info = getApiErrorInfo(error);
  return info.status === 409 && requiereConfirmacionDataSchema.safeParse(info.data).success;
}

/** Id de la importación en curso si el error es el 409 "Importación en curso". */
export function getImportInProgressId(error: unknown): string | null {
  const info = getApiErrorInfo(error);
  if (info.status !== 409) return null;
  const data = importEnCursoDataSchema.safeParse(info.data);
  return data.success ? data.data.importacion.id : null;
}
