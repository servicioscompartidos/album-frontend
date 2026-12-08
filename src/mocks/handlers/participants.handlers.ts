import { http, HttpResponse } from 'msw';

import { registroBodySchema } from '@/schemas/participants/participants.schema';
import type { Participante } from '@/types/participants/participants.type';

/**
 * Handlers del registro del invitado, con los ejemplos de
 * `docs/api/contratos.md#fase-4-registro-del-invitado`.
 * Guardan los registros en memoria por identidad (y en `localStorage` en el navegador, para que
 * recargar los mantenga): una identidad nueva responde 201; una ya registrada (de entrada,
 * `0801-1997-04643` / María López), 200 con el nombre guardado y un token nuevo.
 * `GET /me` responde 200 con un token que emitió el mock y 401 sin token o con uno desconocido.
 * Como el backend, el 21.º intento de registro en un minuto da 429.
 */

const STORAGE_KEY = 'mocks:participantes';
const MAX_ATTEMPTS = 20;
const WINDOW_MS = 60_000;

export const existingParticipante: Participante = {
  id: '6a1f0c3e-2b4d-4e8f-9a7c-1d2e3f4a5b6c',
  name: 'María López',
  identidad: '0801-1997-04643',
};

/** Token del contacto existente: las pruebas lo usan para entrar con un registro guardado. */
export const EXISTING_PARTICIPANT_TOKEN = 'q3V9mXr2LkT8wZp0Yb4NcHd6Js1Ue7Gf5Ai2Ro9Ql8M';

export const registroTooManyAttemptsBody = {
  message: 'Esperá un minuto y volvé a probar.',
  data: null,
  title: 'Demasiados intentos',
  success: false,
  statusCode: 429,
} as const;

export const participanteMeUnauthorizedBody = {
  message: 'Registrate para continuar.',
  data: null,
  title: 'Registro no encontrado',
  success: false,
  statusCode: 401,
} as const;

// --- Estado simulado ---------------------------------------------------------

interface MockRegistry {
  /** Contactos por identidad (con guiones). */
  participantes: Record<string, Participante>;
  /** Identidad del contacto de cada token emitido. */
  tokens: Record<string, string>;
}

function initialRegistry(): MockRegistry {
  return {
    participantes: { [existingParticipante.identidad]: existingParticipante },
    tokens: { [EXISTING_PARTICIPANT_TOKEN]: existingParticipante.identidad },
  };
}

let registry: MockRegistry = initialRegistry();
let attempts: { count: number; windowStart: number } = { count: 0, windowStart: 0 };

function loadRegistry(): MockRegistry {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored) as MockRegistry;
  } catch {
    // Sin localStorage o con basura: queda el de memoria.
  }
  return registry;
}

function saveRegistry(next: MockRegistry): void {
  registry = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Sin localStorage: queda solo en memoria.
  }
}

/** Vuelve al estado inicial: solo el contacto existente y sin intentos. */
export function resetParticipantsMock(): void {
  registry = initialRegistry();
  attempts = { count: 0, windowStart: 0 };
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Sin localStorage.
  }
}

/** Cuenta el intento y dice si se pasó del límite (ventana fija de 60 s, como el backend). */
function countAttempt(now: number): { limited: boolean; retryAfter: number } {
  if (now - attempts.windowStart >= WINDOW_MS) attempts = { count: 0, windowStart: now };
  attempts.count += 1;
  const retryAfter = Math.ceil((attempts.windowStart + WINDOW_MS - now) / 1000);
  return { limited: attempts.count > MAX_ATTEMPTS, retryAfter };
}

/** Token opaco como el del backend: 32 bytes en base64url (43 caracteres). */
function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

// --- Handlers ------------------------------------------------------------------

const headers = { 'x-request-id': '4f3c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f' };

export const registroHandler = http.post('/api/participantes/registro', async ({ request }) => {
  const { limited, retryAfter } = countAttempt(Date.now());
  if (limited) {
    return HttpResponse.json(registroTooManyAttemptsBody, {
      status: 429,
      headers: { ...headers, 'Retry-After': String(retryAfter) },
    });
  }

  const body: unknown = await request.json().catch(() => undefined);
  const parsed = registroBodySchema.safeParse(body);
  if (!parsed.success) {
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

  const current = loadRegistry();
  const existing = current.participantes[parsed.data.identidad];
  const participante: Participante = existing ?? {
    id: crypto.randomUUID(),
    name: parsed.data.name,
    identidad: parsed.data.identidad,
  };
  const token = newToken();
  saveRegistry({
    participantes: { ...current.participantes, [participante.identidad]: participante },
    tokens: { ...current.tokens, [token]: participante.identidad },
  });

  return HttpResponse.json(
    {
      statusCode: existing ? 200 : 201,
      title: 'Registro listo',
      message: existing ? 'Recuperamos tu registro.' : 'Te registraste correctamente.',
      success: true,
      data: { participante, token },
    },
    { status: existing ? 200 : 201, headers },
  );
});

export const participanteMeHandler = http.get('/api/participantes/me', ({ request }) => {
  const token = request.headers.get('x-device-token') ?? '';
  const current = loadRegistry();
  const identidad = token ? current.tokens[token] : undefined;
  const participante = identidad ? current.participantes[identidad] : undefined;
  if (!participante) {
    return HttpResponse.json(participanteMeUnauthorizedBody, { status: 401, headers });
  }
  return HttpResponse.json(
    {
      statusCode: 200,
      title: 'Registro activo',
      message: 'Este teléfono está registrado.',
      success: true,
      data: { participante },
    },
    { status: 200, headers },
  );
});

/** Override para pruebas: el registro responde el 429 de "Demasiados intentos". */
export const registroTooManyAttemptsHandler = http.post('/api/participantes/registro', () =>
  HttpResponse.json(registroTooManyAttemptsBody, {
    status: 429,
    headers: { ...headers, 'Retry-After': '37' },
  }),
);

export const participantsHandlers = [registroHandler, participanteMeHandler];
