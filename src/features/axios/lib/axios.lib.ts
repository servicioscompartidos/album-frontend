import Axios, { isAxiosError } from 'axios';

import { API_BASE_URL, API_TIMEOUT } from '@/features/axios/constants/axios.constants';
import { getApiErrorInfo, readBlobError } from '@/features/axios/helpers/api-error.helper';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';
import { useParticipantStore } from '@/store/participant.store';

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

/** Header con el token de dispositivo del participante. */
export const DEVICE_TOKEN_HEADER = 'X-Device-Token';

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

/**
 * Endpoints del participante (se autentican con el token de dispositivo): el registro y la
 * entrada al evento, y el álbum (subir y editar fotos).
 */
const PARTICIPANT_PATH_PREFIXES = ['/participantes', '/album'];

function isParticipantPath(path: string): boolean {
  return PARTICIPANT_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/** Ruta del request si el error es un 401; `null` si no lo es. */
function unauthorizedPath(error: unknown): string | null {
  if (!isAxiosError(error) || error.response?.status !== 401) return null;
  return requestPath(error.config?.url);
}

/** ¿Este 401 significa que el token de dispositivo del participante ya no vale? */
export function isParticipantTokenRejected(error: unknown): boolean {
  const path = unauthorizedPath(error);
  return path !== null && isParticipantPath(path);
}

/** ¿Este 401 significa que venció la sesión del Admin? (solo endpoints de gestión) */
export function isAdminSessionExpired(error: unknown): boolean {
  const path = unauthorizedPath(error);
  return path !== null && !SESSION_PROBE_PATHS.includes(path) && !isParticipantPath(path);
}

// Token de dispositivo del participante, si el teléfono está registrado. Nunca se loguea.
api.interceptors.request.use((config) => {
  const token = useParticipantStore.getState().token;
  if (token) config.headers.set(DEVICE_TOKEN_HEADER, token);
  return config;
});

// - Un 401 de un endpoint de gestión abre el modal "Sesión expirada" (con el title y message del
//   backend). Las redirecciones al login las hacen los `beforeLoad` de las rutas, no este interceptor.
// - Un 401 de un endpoint del participante borra el registro del teléfono (sin el modal del Admin):
//   la ruta `/` vuelve a mostrar el formulario.
api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    // Un error de un request `blob` (el QR) trae su cuerpo JSON como Blob: se lee antes de decidir.
    await readBlobError(error);
    if (isParticipantTokenRejected(error)) {
      useParticipantStore.getState().clear();
    } else if (isAdminSessionExpired(error)) {
      const { title, message } = getApiErrorInfo(error);
      useModalUnauthorizedStore.getState().openModalUnauthorized({ title, message });
    }
    return Promise.reject(error);
  },
);
