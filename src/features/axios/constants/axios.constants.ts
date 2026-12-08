/** Tiempo máximo de espera de una respuesta (10 s). Las subidas de fotos pasan su propio timeout. */
export const API_TIMEOUT = 10_000;

/** Prefijo de la API: mismo origen (proxy de Vite en desarrollo, nginx en los ambientes desplegados). */
export const API_BASE_URL = '/api';
