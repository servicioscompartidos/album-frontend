import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { validationIssueSchema } from '@/features/axios/helpers/api-response.helper';

const validationIssuesSchema = z.array(validationIssueSchema);

/**
 * Vuelca los errores de un 400 de validación (`data: [{ path, message }]`) en los campos
 * de React Hook Form. Los `path` vacíos (problemas del objeto entero) no se mapean.
 * Devuelve `true` si pudo mapear al menos un campo. Es el único lugar que traduce un 400.
 */
export function applyValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
): boolean {
  const info = getApiErrorInfo(error);
  if (info.kind !== 'server' || info.status !== 400) return false;

  const issues = validationIssuesSchema.safeParse(info.data);
  if (!issues.success) return false;

  let mapped = false;
  for (const issue of issues.data) {
    if (issue.path === '') continue;
    setError(issue.path as Path<TFieldValues>, { type: 'server', message: issue.message });
    mapped = true;
  }
  return mapped;
}
