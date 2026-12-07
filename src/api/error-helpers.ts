import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { isApiClientError, validationIssueSchema } from '@/api/client';

const validationIssuesSchema = z.array(validationIssueSchema);

/**
 * Vuelca los errores de un 400 de validación (`data: [{ path, message }]`) en los campos
 * de React Hook Form. Los `path` vacíos (problemas del objeto entero) no se mapean.
 * Devuelve `true` si pudo mapear al menos un campo.
 */
export function applyValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
): boolean {
  if (!isApiClientError(error) || error.statusCode !== 400) return false;

  const issues = validationIssuesSchema.safeParse(error.data);
  if (!issues.success) return false;

  let mapped = false;
  for (const issue of issues.data) {
    if (issue.path === '') continue;
    setError(issue.path as Path<TFieldValues>, { type: 'server', message: issue.message });
    mapped = true;
  }
  return mapped;
}

/** Muestra un error de la API con Sonner, usando su `title` y su `message`. */
export function toastApiError(error: unknown): void {
  if (isApiClientError(error)) {
    toast.error(error.title, { description: error.message });
    return;
  }
  toast.error('Algo salió mal', { description: 'Intenta de nuevo en unos segundos.' });
}
