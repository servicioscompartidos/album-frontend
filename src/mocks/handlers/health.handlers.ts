import { http, HttpResponse } from 'msw';

/**
 * Handlers del health, con los ejemplos de `docs/api/contratos.md#fase-1-health`.
 * Escenario por defecto: todo ok. Para ver el 503 de base caída en el navegador:
 *   localStorage.setItem('mocks:health', 'base-caida')  (y recargar)
 */

const REQUEST_ID = '4f3c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f';
const headers = { 'x-request-id': REQUEST_ID };

export const healthLiveOkBody = {
  statusCode: 200,
  title: 'Servicio activo',
  message: 'El servicio está en funcionamiento.',
  success: true,
  data: { status: 'live', uptimeSeconds: 42 },
} as const;

export const healthOkBody = {
  statusCode: 200,
  title: 'Servicio operativo',
  message: 'El servicio y la base de datos responden correctamente.',
  success: true,
  data: { status: 'ok', db: 'ok', appEnv: 'local' },
} as const;

export const healthDbDownBody = {
  statusCode: 503,
  title: 'Servicio degradado',
  message: 'La base de datos no responde. Algunas funciones no están disponibles.',
  success: false,
  data: { status: 'degraded', db: 'down', appEnv: 'local' },
} as const;

export const notFoundBody = {
  message: 'No existe la ruta GET /api/no-existe.',
  data: null,
  title: 'No encontrado',
  success: false,
  statusCode: 404,
} as const;

function isDbDownScenario(): boolean {
  try {
    return globalThis.localStorage?.getItem('mocks:health') === 'base-caida';
  } catch {
    return false;
  }
}

export const healthLiveHandler = http.get('/api/health/live', () =>
  HttpResponse.json(healthLiveOkBody, { status: 200, headers }),
);

export const healthHandler = http.get('/api/health', () =>
  isDbDownScenario()
    ? HttpResponse.json(healthDbDownBody, { status: 503, headers })
    : HttpResponse.json(healthOkBody, { status: 200, headers }),
);

/** Override para pruebas: GET /api/health responde el 503 de base caída. */
export const healthDbDownHandler = http.get('/api/health', () =>
  HttpResponse.json(healthDbDownBody, { status: 503, headers }),
);

export const healthHandlers = [healthLiveHandler, healthHandler];
