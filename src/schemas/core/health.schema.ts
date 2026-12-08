/**
 * Esquemas del health (módulo Core), copiados de `album-backend/docs/api/contratos.md`,
 * sección "Fase 1: health" (#fase-1-health). Si el contrato cambia, se actualiza esta copia
 * (y los mocks de src/mocks).
 */
import { z } from 'zod';

/** `data` de GET /api/health/live */
export const healthLiveDataSchema = z.object({
  status: z.literal('live'),
  uptimeSeconds: z.number().int().nonnegative(),
});

/** Ambiente en el que corre el backend (`APP_ENV`). Desde la fase 2. */
export const appEnvSchema = z.enum(['local', 'pruebas', 'prod']);

/** `data` de GET /api/health (200 con la base arriba, 503 con la base caída) */
export const healthDataSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), db: z.literal('ok'), appEnv: appEnvSchema }),
  z.object({ status: z.literal('degraded'), db: z.literal('down'), appEnv: appEnvSchema }),
]);
