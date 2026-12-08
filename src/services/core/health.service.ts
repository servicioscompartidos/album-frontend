import { parseApiData } from '@/features/axios/helpers/api-response.helper';
import { api } from '@/features/axios/lib/axios.lib';
import { healthDataSchema, healthLiveDataSchema } from '@/schemas/core/health.schema';
import type { HealthData, HealthLiveData } from '@/types/core/health.type';

/** GET /api/health/live: el proceso está vivo (no toca la base). */
export async function getHealthLive(signal?: AbortSignal): Promise<HealthLiveData> {
  const response = await api.get<unknown>('/health/live', { signal });
  return parseApiData(healthLiveDataSchema, response);
}

/** GET /api/health: el servicio y la base. Con la base caída responde 503 (lanza el error). */
export async function getHealth(signal?: AbortSignal): Promise<HealthData> {
  const response = await api.get<unknown>('/health', { signal });
  return parseApiData(healthDataSchema, response);
}
