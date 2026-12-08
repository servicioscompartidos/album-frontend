/**
 * Formato de las respuestas del backend (clases `ApiResponse` / `ApiError`).
 * Éxito: `success: true`; error: `success: false` (con `data` del error, por ejemplo los
 * `ValidationIssue` de un 400).
 */
export interface ApiResponse<T = null> {
  statusCode: number;
  title: string;
  message: string;
  success: boolean;
  data: T;
  warnings?: unknown[];
}

/** Elemento de `data` en un 400 de validación. */
export type ValidationIssue = { path: string; message: string };

/**
 * Origen de un error al hablar con la API:
 * - `server`: el servidor respondió con un error (`success: false`, o un 502/503/504 del proxy).
 * - `network`: no hubo respuesta (red caída o timeout).
 * - `invalid-response`: hubo respuesta, pero no cumple la convención o el esquema del contrato.
 * - `unknown`: cualquier otro error (un bug).
 */
export type ApiErrorKind = 'server' | 'network' | 'invalid-response' | 'unknown';

/** Lo que la UI necesita para mostrar un error: siempre tiene `title` y `message`. */
export interface ApiErrorInfo {
  /** Status HTTP; 0 si no hubo respuesta. */
  status: number;
  title: string;
  message: string;
  /** `data` del `ApiError` (por ejemplo, los `ValidationIssue` de un 400). */
  data: unknown;
  kind: ApiErrorKind;
}
