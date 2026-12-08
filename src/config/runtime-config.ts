import { z } from 'zod';

import { getStaticJson } from '@/features/axios/lib/static-json.lib';

/**
 * Configuración de ambiente en tiempo de ejecución, leída de `/config.json` al arrancar.
 * En desarrollo la sirve `public/config.json`; en los ambientes desplegados, nginx.
 */
export const appEnvSchema = z.enum(['local', 'pruebas', 'prod']);
export type AppEnv = z.infer<typeof appEnvSchema>;

export const runtimeConfigSchema = z.object({ env: appEnvSchema });
export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

/** Si `/config.json` no carga (o no cumple el esquema), la app funciona como `prod`. */
export const FALLBACK_RUNTIME_CONFIG: RuntimeConfig = { env: 'prod' };

export const ENV_LABELS: Record<AppEnv, string> = {
  local: 'Local',
  pruebas: 'Pruebas',
  prod: 'Producción',
};

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  const config = await getStaticJson('/config.json', runtimeConfigSchema);
  return config ?? FALLBACK_RUNTIME_CONFIG;
}
