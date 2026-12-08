/** Rutas internas del evento: `/e/<algo>` o `/f/<algo>`. */
const INTERNAL_EVENT_ROUTE = /^\/(?:e|f)\/[^/?#]/;

/**
 * Devuelve la ruta a la que volver después del registro en `/`: el `redirect` de la URL solo si
 * es una página de un evento (`/e/…` o `/f/…`, nunca otro sitio); si no, `null` (se queda en `/`).
 */
export function resolveParticipantRedirect(redirect: string | undefined): string | null {
  if (!redirect) return null;
  // Barras invertidas o espacios (tab, salto de línea): los navegadores pueden leer "/\x" como "//x".
  if (/[\\\s]/.test(redirect)) return null;
  return INTERNAL_EVENT_ROUTE.test(redirect) ? redirect : null;
}
