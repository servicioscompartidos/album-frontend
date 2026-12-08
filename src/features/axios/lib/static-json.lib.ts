import { z } from 'zod';

import { API_TIMEOUT } from '@/features/axios/constants/axios.constants';

/**
 * Lee un archivo JSON estático del mismo origen (`/config.json`), que no sigue la convención
 * `ApiResponse` ni pasa por `/api`. Es el único `fetch` de la app. Devuelve `null` si no carga
 * o no cumple el esquema.
 */
export async function getStaticJson<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
): Promise<z.infer<TSchema> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT);
  try {
    const response = await fetch(path, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      if (import.meta.env.DEV) {
        console.error(`[config] ${path} no cumple el esquema`, parsed.error.issues);
      }
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
