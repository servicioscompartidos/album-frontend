/**
 * Esquemas del módulo Core, copiados de `album-backend/docs/api/contratos.md`.
 * Si el contrato cambia, se actualiza esta copia (y los mocks de src/mocks).
 */
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Sección "Fase 1: health" (docs/api/contratos.md#fase-1-health)
// ---------------------------------------------------------------------------

/** `data` de GET /api/health/live */
export const healthLiveDataSchema = z.object({
  status: z.literal('live'),
  uptimeSeconds: z.number().int().nonnegative(),
});
export type HealthLiveData = z.infer<typeof healthLiveDataSchema>;

/** Ambiente en el que corre el backend (`APP_ENV`). Desde la fase 2. */
export const appEnvSchema = z.enum(['local', 'pruebas', 'prod']);
export type AppEnv = z.infer<typeof appEnvSchema>;

/** `data` de GET /api/health (200 con la base arriba, 503 con la base caída) */
export const healthDataSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), db: z.literal('ok'), appEnv: appEnvSchema }),
  z.object({ status: z.literal('degraded'), db: z.literal('down'), appEnv: appEnvSchema }),
]);
export type HealthData = z.infer<typeof healthDataSchema>;
