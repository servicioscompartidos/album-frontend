import Axios, { isAxiosError } from 'axios';

import { API_BASE_URL, API_TIMEOUT } from '@/features/axios/constants/axios.constants';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';

/**
 * Única instancia de Axios de la app. Solo la usan los `services`.
 * - `baseURL: '/api'`: mismo origen (proxy de Vite en desarrollo, nginx en los ambientes desplegados).
 * - `withCredentials`: viaja la cookie `httpOnly` de sesión del Admin (el frontend nunca ve el token).
 */
export const api = Axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
});

/**
 * Endpoints cuyo 401 NO es una sesión vencida: el login (credenciales incorrectas) y
 * `/auth/me` (la forma normal de preguntar si hay sesión).
 */
const SESSION_PROBE_PATHS = ['/auth/login', '/auth/me'];

/** Ruta del request relativa a `/api`, sin query string (`/auth/me?x=1` → `/auth/me`). */
function requestPath(url: string | undefined): string {
  const path = (url ?? '').split(/[?#]/)[0] ?? '';
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.startsWith(`${API_BASE_URL}/`)
    ? withSlash.slice(API_BASE_URL.length)
    : withSlash;
}

/** ¿Este 401 significa que venció la sesión del Admin? */
export function isAdminSessionExpired(error: unknown): boolean {
  if (!isAxiosError(error) || error.response?.status !== 401) return false;
  return !SESSION_PROBE_PATHS.includes(requestPath(error.config?.url));
}

// Un 401 de un endpoint de gestión abre el modal "Sesión expirada" (con el title y message del
// backend). Las redirecciones al login las hacen los `beforeLoad` de las rutas, no este interceptor.
api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAdminSessionExpired(error)) {
      const { title, message } = getApiErrorInfo(error);
      useModalUnauthorizedStore.getState().openModalUnauthorized({ title, message });
    }
    return Promise.reject(error);
  },
);
