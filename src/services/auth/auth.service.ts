import { z } from 'zod';

import { parseApiData } from '@/features/axios/helpers/api-response.helper';
import { api } from '@/features/axios/lib/axios.lib';
import { authSessionDataSchema } from '@/schemas/auth/auth.schema';
import type { AuthSessionData, LoginBody } from '@/types/auth/auth.type';

/** POST /api/auth/login: si las credenciales son correctas, el backend pone la cookie de sesión. */
export async function login(body: LoginBody): Promise<AuthSessionData> {
  const response = await api.post<unknown>('/auth/login', body);
  return parseApiData(authSessionDataSchema, response);
}

/** POST /api/auth/logout: borra la cookie. Responde 200 siempre, haya sesión o no. */
export async function logout(): Promise<null> {
  const response = await api.post<unknown>('/auth/logout');
  return parseApiData(z.null(), response);
}

/** GET /api/auth/me: el Admin con sesión, o 401 "Sesión no iniciada". */
export async function me(signal?: AbortSignal): Promise<AuthSessionData> {
  const response = await api.get<unknown>('/auth/me', { signal });
  return parseApiData(authSessionDataSchema, response);
}
