import { http, HttpResponse } from 'msw';

import { loginBodySchema } from '@/schemas/auth/auth.schema';

/**
 * Handlers de autenticación, con los ejemplos de `docs/api/contratos.md#fase-3-autenticación`.
 * Simulan la cookie con una sesión en memoria (y en `sessionStorage` en el navegador, para que
 * recargar la mantenga). Login válido: `admin` / `clave-de-ejemplo` (el del contrato).
 * Como el backend, 5 intentos fallidos en un minuto dan `429` hasta que termina la ventana.
 */

export const MOCK_ADMIN_USERNAME = 'admin';
export const MOCK_ADMIN_PASSWORD = 'clave-de-ejemplo';

const SESSION_STORAGE_KEY = 'mocks:auth-session';
const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 60_000;

export const sessionData = {
  admin: { id: '0b8f6a52-3c1e-4d7a-9f2b-6e5d4c3b2a10', username: 'admin' },
  expiresAt: '2026-12-08T22:30:00.000Z',
} as const;

export const loginOkBody = {
  statusCode: 200,
  title: 'Sesión iniciada',
  message: 'Ingresaste correctamente.',
  success: true,
  data: sessionData,
} as const;

export const loginInvalidCredentialsBody = {
  message: 'El usuario o la contraseña no son correctos.',
  data: null,
  title: 'Credenciales incorrectas',
  success: false,
  statusCode: 401,
} as const;

export const loginTooManyAttemptsBody = {
  message: 'Esperá un minuto y volvé a probar.',
  data: null,
  title: 'Demasiados intentos',
  success: false,
  statusCode: 429,
} as const;

export const logoutOkBody = {
  statusCode: 200,
  title: 'Sesión cerrada',
  message: 'Cerraste sesión.',
  success: true,
  data: null,
} as const;

export const meOkBody = {
  statusCode: 200,
  title: 'Sesión activa',
  message: 'Tenés una sesión iniciada.',
  success: true,
  data: sessionData,
} as const;

export const meUnauthorizedBody = {
  message: 'Iniciá sesión para continuar.',
  data: null,
  title: 'Sesión no iniciada',
  success: false,
  statusCode: 401,
} as const;

/** El 401 de `requireAdmin` en cualquier ruta de gestión. */
export const sessionExpiredBody = {
  message: 'Tu sesión terminó. Iniciá sesión nuevamente.',
  data: null,
  title: 'Sesión expirada',
  success: false,
  statusCode: 401,
} as const;

// --- Estado simulado ---------------------------------------------------------

let memorySession = false;
let failedAttempts: { count: number; windowStart: number } = { count: 0, windowStart: 0 };

function readStoredSession(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(SESSION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function hasMockSession(): boolean {
  return memorySession || readStoredSession();
}

/** Prende o apaga la sesión simulada (las pruebas la usan para entrar sin pasar por el login). */
export function setMockSession(active: boolean): void {
  memorySession = active;
  try {
    if (active) globalThis.sessionStorage?.setItem(SESSION_STORAGE_KEY, '1');
    else globalThis.sessionStorage?.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Sin sessionStorage: queda solo en memoria.
  }
}

/** Vuelve al estado inicial: sin sesión y sin intentos fallidos. */
export function resetAuthMock(): void {
  setMockSession(false);
  failedAttempts = { count: 0, windowStart: 0 };
}

function isRateLimited(now: number): boolean {
  if (now - failedAttempts.windowStart >= WINDOW_MS) return false;
  return failedAttempts.count >= MAX_FAILED_ATTEMPTS;
}

function countFailedAttempt(now: number): void {
  if (now - failedAttempts.windowStart >= WINDOW_MS)
    failedAttempts = { count: 0, windowStart: now };
  failedAttempts.count += 1;
}

// --- Handlers ------------------------------------------------------------------

const headers = { 'x-request-id': '4f3c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f' };

export const loginHandler = http.post('/api/auth/login', async ({ request }) => {
  const now = Date.now();
  if (isRateLimited(now)) {
    const retryAfter = Math.ceil((failedAttempts.windowStart + WINDOW_MS - now) / 1000);
    return HttpResponse.json(loginTooManyAttemptsBody, {
      status: 429,
      headers: { ...headers, 'Retry-After': String(retryAfter) },
    });
  }

  const body: unknown = await request.json().catch(() => undefined);
  const parsed = loginBodySchema.safeParse(body);
  if (!parsed.success) {
    countFailedAttempt(now);
    return HttpResponse.json(
      {
        message: 'Revisa los campos marcados.',
        data: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
        title: 'Datos inválidos',
        success: false,
        statusCode: 400,
      },
      { status: 400, headers },
    );
  }

  const { username, password } = parsed.data;
  if (username !== MOCK_ADMIN_USERNAME || password !== MOCK_ADMIN_PASSWORD) {
    countFailedAttempt(now);
    return HttpResponse.json(loginInvalidCredentialsBody, { status: 401, headers });
  }

  setMockSession(true);
  return HttpResponse.json(loginOkBody, { status: 200, headers });
});

export const logoutHandler = http.post('/api/auth/logout', () => {
  setMockSession(false);
  return HttpResponse.json(logoutOkBody, { status: 200, headers });
});

export const meHandler = http.get('/api/auth/me', () =>
  hasMockSession()
    ? HttpResponse.json(meOkBody, { status: 200, headers })
    : HttpResponse.json(meUnauthorizedBody, { status: 401, headers }),
);

/** Override para pruebas: el login responde el 429 de "Demasiados intentos". */
export const loginTooManyAttemptsHandler = http.post('/api/auth/login', () =>
  HttpResponse.json(loginTooManyAttemptsBody, {
    status: 429,
    headers: { ...headers, 'Retry-After': '42' },
  }),
);

export const authHandlers = [loginHandler, logoutHandler, meHandler];
