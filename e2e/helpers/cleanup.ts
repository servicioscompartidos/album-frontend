import { request, type APIRequestContext } from '@playwright/test';

/**
 * Limpieza por API de lo que crean las pruebas e2e (se llama desde `finally`, aunque la prueba
 * falle). Solo borra lo que la prueba creó (por identidad o por nombre aleatorio): los datos que ya
 * están en la base de desarrollo no se tocan. Si faltan las credenciales o algo falla, no lanza:
 * limpiar nunca tapa el resultado de la prueba.
 */
const BASE_URL = 'http://localhost:5173';

interface ApiEnvelope<T> {
  data: T;
}

async function adminContext(): Promise<APIRequestContext | null> {
  const username = process.env.E2E_ADMIN_USERNAME;
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!username || !password) return null;
  const context = await request.newContext({ baseURL: BASE_URL });
  const response = await context.post('/api/auth/login', { data: { username, password } });
  if (!response.ok()) {
    await context.dispose();
    return null;
  }
  return context;
}

async function withAdmin(action: (api: APIRequestContext) => Promise<void>): Promise<void> {
  let api: APIRequestContext | null = null;
  try {
    api = await adminContext();
    if (api) await action(api);
  } catch {
    // La limpieza es de mejor esfuerzo.
  } finally {
    await api?.dispose();
  }
}

interface ContactRow {
  id: string;
  name: string;
  identidad: string;
}

async function deleteContactsMatching(
  api: APIRequestContext,
  search: string,
  matches: (row: ContactRow) => boolean,
): Promise<void> {
  const response = await api.get('/api/contactos', { params: { buscar: search } });
  if (!response.ok()) return;
  const body = (await response.json()) as ApiEnvelope<{ contactos: ContactRow[] }>;
  for (const row of body.data.contactos.filter(matches)) {
    await api.delete(`/api/contactos/${row.id}`);
  }
}

/** Borra los participantes con esas identidades (13 dígitos, con o sin guiones). */
export async function deleteContactsByIdentidad(identidades: string[]): Promise<void> {
  await withAdmin(async (api) => {
    for (const identidad of identidades) {
      const digits = identidad.replace(/\D/g, '');
      await deleteContactsMatching(
        api,
        digits,
        (row) => row.identidad.replace(/\D/g, '') === digits,
      );
    }
  });
}

/** Borra los participantes cuyo nombre empieza con alguno de esos prefijos (aleatorios de la prueba). */
export async function deleteContactsByName(names: string[]): Promise<void> {
  await withAdmin(async (api) => {
    for (const name of names) {
      await deleteContactsMatching(api, name, (row) => row.name.startsWith(name));
    }
  });
}

/** Borra los eventos con esos nombres exactos. */
export async function deleteEventsByName(names: string[]): Promise<void> {
  await withAdmin(async (api) => {
    const response = await api.get('/api/eventos');
    if (!response.ok()) return;
    const body = (await response.json()) as ApiEnvelope<{
      eventos: { id: string; name: string }[];
    }>;
    for (const evento of body.data.eventos.filter((item) => names.includes(item.name))) {
      await api.delete(`/api/eventos/${evento.id}`);
    }
  });
}
