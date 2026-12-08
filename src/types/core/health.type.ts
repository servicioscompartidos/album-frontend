import type { z } from 'zod';

import type {
  appEnvSchema,
  healthDataSchema,
  healthLiveDataSchema,
} from '@/schemas/core/health.schema';

export type HealthLiveData = z.infer<typeof healthLiveDataSchema>;
export type BackendAppEnv = z.infer<typeof appEnvSchema>;
export type HealthData = z.infer<typeof healthDataSchema>;
