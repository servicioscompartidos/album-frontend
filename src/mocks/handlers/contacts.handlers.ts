import { http, HttpResponse, delay } from 'msw';
import { sse } from 'msw/sse';

import {
  contactoBodySchema,
  contactoPatchBodySchema,
  contactosQuerySchema,
  importBodySchema,
  reactivarBodySchema,
} from '@/schemas/contacts/contacts.schema';
import { buildImportMessage } from '@/lib/import-message';
import { identidadSchema } from '@/schemas/participants/participants.schema';
import type {
  Contacto,
  ImportAviso,
  ImportBody,
  Importacion,
} from '@/types/contacts/contacts.type';

/**
 * Handlers de los contactos del Admin, con los ejemplos de
 * `docs/api/contratos.md#fase-5-contactos-del-admin`. Todo en memoria: lista con búsqueda (sin
 * tildes, por nombre o identidad sin guiones), filtro y paginación; alta, edición, desactivar,
 * reactivar (con confirmación para un ganador) y eliminar (409 si tiene premio); la importación
 * `202` / `409` y su stream SSE con varios `progreso` y un `fin`.
 * Exigen la sesión del Admin como el backend (`requireAdmin`): sin ella, 401.
 */

const headers = { 'x-request-id': '4f3c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f' };
const NOW = '2026-12-08T15:30:00.000Z';

// --- Estado simulado ---------------------------------------------------------

function contact(
  n: number,
  name: string,
  identidad: string,
  extra: Partial<Contacto> = {},
): Contacto {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    name,
    identidad,
    status: 'activo',
    deactivationKind: null,
    deactivationReason: null,
    deactivatedAt: null,
    origin: 'manual',
    createdAt: NOW,
    ...extra,
  };
}

export const MOCK_PRIZE_CONTACT_ID = '00000000-0000-4000-8000-000000000003';
export const MOCK_MANUAL_OFF_CONTACT_ID = '00000000-0000-4000-8000-000000000002';

function initialContacts(): Contacto[] {
  return [
    contact(1, 'Ana Torres', '0801-1990-01234'),
    contact(2, 'Beto Mejía', '0801-1985-05678', {
      status: 'desactivado',
      deactivationKind: 'manual',
      deactivationReason: 'Desactivado manualmente',
      deactivatedAt: NOW,
    }),
    contact(3, 'Ana Pérez', '0801-1992-09876', {
      status: 'desactivado',
      deactivationKind: 'premio',
      deactivationReason: 'Smart TV 55" · Bloque 1',
      deactivatedAt: NOW,
      origin: 'registro',
    }),
    contact(4, 'José Ramírez', '0801-1988-02468', { origin: 'importacion' }),
    contact(5, 'María López', '0801-1997-04643', { origin: 'registro' }),
  ];
}

let contacts: Contacto[] = initialContacts();
let nextId = 1000;
let sessionOpen = true;

interface MockImport extends Importacion {
  warnings: ImportAviso[];
  /** `true` hasta que el stream llega al `fin`. */
  running: boolean;
}

let imports = new Map<string, MockImport>();
let runningImportId: string | null = null;

/** Vuelve al estado inicial (sin contactos extra ni importaciones). */
export function resetContactsMock(): void {
  contacts = initialContacts();
  nextId = 1000;
  imports = new Map();
  runningImportId = null;
  sessionOpen = true;
}

/** Cambia los contactos del mock (las pruebas arman la lista que necesitan). */
export function setContactsMock(next: Contacto[]): void {
  contacts = next;
}

/** Agrega `count` contactos activos (para probar la paginación). */
export function addManyContactsMock(count: number): void {
  const extra = Array.from({ length: count }, (_, index) =>
    contact(
      10_000 + index,
      `Contacto ${String(index + 1).padStart(3, '0')}`,
      `0901-2000-${String(index).padStart(5, '0')}`,
    ),
  );
  contacts = [...contacts, ...extra];
}

/** Marca una importación como "en curso" para probar el 409 (devuelve su id). */
export function setRunningImportMock(id: string, total = 100): void {
  imports.set(id, {
    id,
    nombreArchivo: 'contactos.csv',
    avisosOmitidos: 0,
    estado: 'procesando',
    total,
    procesadas: 0,
    creadas: 0,
    yaExistian: 0,
    invalidas: 0,
    repetidas: 0,
    warnings: [],
    running: true,
  });
  runningImportId = id;
}

/** Simula que venció la sesión del Admin: todas las rutas responden 401. */
export function setContactsSessionOpen(open: boolean): void {
  sessionOpen = open;
}

// --- Utilidades ----------------------------------------------------------------

const unauthorizedBody = {
  message: 'Tu sesión terminó. Iniciá sesión nuevamente.',
  data: null,
  title: 'Sesión expirada',
  success: false,
  statusCode: 401,
} as const;

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function ok(status: number, title: string, message: string, data: unknown, warnings?: unknown[]) {
  return HttpResponse.json(
    { statusCode: status, title, message, success: true, data, ...(warnings ? { warnings } : {}) },
    { status, headers },
  );
}

function fail(status: number, title: string, message: string, data: unknown = null) {
  return HttpResponse.json(
    { statusCode: status, title, message, success: false, data },
    { status, headers },
  );
}

function validationFail(issues: { path: PropertyKey[]; message: string }[]) {
  return fail(
    400,
    'Datos inválidos',
    'Revisa los campos marcados.',
    issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message })),
  );
}

function notFound() {
  return fail(404, 'Contacto no encontrado', 'Puede que lo hayan eliminado. Actualizá la lista.');
}

function duplicate(owner: Contacto) {
  return fail(409, 'Identidad repetida', `Ya hay un contacto con esa identidad: ${owner.name}.`, {
    path: ['identidad'],
  });
}

function summary() {
  const desactivados = contacts.filter((item) => item.status === 'desactivado');
  return {
    total: contacts.length,
    activos: contacts.length - desactivados.length,
    desactivados: desactivados.length,
    desactivadosPorPremio: desactivados.filter((item) => item.deactivationKind === 'premio').length,
  };
}

// --- Handlers ------------------------------------------------------------------

export const listContactsHandler = http.get('/api/contactos', ({ request }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = contactosQuerySchema.safeParse({
    ...params,
    pagina: params.pagina === undefined ? undefined : Number(params.pagina),
    porPagina: params.porPagina === undefined ? undefined : Number(params.porPagina),
  });
  if (!query.success) return validationFail(query.error.issues);
  const { buscar, estado, pagina, porPagina } = query.data;

  const needle = fold(buscar ?? '');
  const digits = (buscar ?? '').replace(/\D/g, '');
  const filtered = contacts
    .filter((item) => estado === 'todos' || (estado === 'activos') === (item.status === 'activo'))
    .filter(
      (item) =>
        !needle ||
        fold(item.name).includes(needle) ||
        (digits !== '' && item.identidad.replaceAll('-', '').includes(digits)),
    )
    .sort((a, b) => fold(a.name).localeCompare(fold(b.name)) || a.id.localeCompare(b.id));

  const totalPaginas = Math.ceil(filtered.length / porPagina);
  return ok(200, 'Contactos', 'Lista de contactos.', {
    contactos: filtered.slice((pagina - 1) * porPagina, pagina * porPagina),
    paginacion: { pagina, porPagina, total: filtered.length, totalPaginas },
    resumen: summary(),
  });
});

export const createContactHandler = http.post('/api/contactos', async ({ request }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = contactoBodySchema.safeParse(body);
  if (!parsed.success) return validationFail(parsed.error.issues);
  const owner = contacts.find((item) => item.identidad === parsed.data.identidad);
  if (owner) return duplicate(owner);

  nextId += 1;
  const created = contact(nextId, parsed.data.name, parsed.data.identidad, {
    createdAt: new Date().toISOString(),
  });
  contacts = [...contacts, created];
  return ok(201, 'Contacto agregado', 'Contacto agregado.', { contacto: created });
});

export const updateContactHandler = http.patch(
  '/api/contactos/:id',
  async ({ request, params }) => {
    if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
    const target = contacts.find((item) => item.id === params.id);
    if (!target) return notFound();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = contactoPatchBodySchema.safeParse(body);
    if (!parsed.success) return validationFail(parsed.error.issues);
    const owner = contacts.find(
      (item) => item.id !== target.id && item.identidad === parsed.data.identidad,
    );
    if (owner) return duplicate(owner);

    const updated: Contacto = { ...target, ...parsed.data };
    contacts = contacts.map((item) => (item.id === target.id ? updated : item));
    return ok(200, 'Contacto actualizado', 'Contacto actualizado.', { contacto: updated });
  },
);

export const deactivateContactHandler = http.post('/api/contactos/:id/desactivar', ({ params }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  const target = contacts.find((item) => item.id === params.id);
  if (!target) return notFound();
  if (target.status === 'desactivado') {
    return fail(409, 'Ya está desactivado', 'Este contacto ya estaba desactivado.');
  }
  const updated: Contacto = {
    ...target,
    status: 'desactivado',
    deactivationKind: 'manual',
    deactivationReason: 'Desactivado manualmente',
    deactivatedAt: new Date().toISOString(),
  };
  contacts = contacts.map((item) => (item.id === target.id ? updated : item));
  return ok(200, 'Contacto desactivado', 'Contacto desactivado.', {
    contacto: updated,
  });
});

export const reactivateContactHandler = http.post(
  '/api/contactos/:id/reactivar',
  async ({ request, params }) => {
    if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
    const target = contacts.find((item) => item.id === params.id);
    if (!target) return notFound();
    const body: unknown = await request.json().catch(() => ({}));
    const parsed = reactivarBodySchema.safeParse(body ?? {});
    if (!parsed.success) return validationFail(parsed.error.issues);
    if (target.status === 'activo')
      return fail(409, 'Ya está activo', 'Este contacto ya estaba activo.');
    if (target.deactivationKind === 'premio' && parsed.data.confirmar !== true) {
      return fail(
        409,
        'Confirmación necesaria',
        `${target.name} ganó un premio. Si lo reactivás, vuelve a entrar en los sorteos.`,
        { requiereConfirmacion: true, motivo: target.deactivationReason },
      );
    }
    const updated: Contacto = {
      ...target,
      status: 'activo',
      deactivationKind: null,
      deactivationReason: null,
      deactivatedAt: null,
    };
    contacts = contacts.map((item) => (item.id === target.id ? updated : item));
    return ok(200, 'Contacto reactivado', 'Contacto reactivado.', {
      contacto: updated,
    });
  },
);

export const deleteContactHandler = http.delete('/api/contactos/:id', ({ params }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  const target = contacts.find((item) => item.id === params.id);
  if (!target) return notFound();
  // Con un premio asignado (kind `premio`) la FK de ganadores lo rechaza.
  if (target.deactivationKind === 'premio') {
    return fail(
      409,
      'No se puede eliminar',
      'Este contacto tiene un premio asignado. Desactivalo en su lugar.',
    );
  }
  contacts = contacts.filter((item) => item.id !== target.id);
  return ok(200, 'Contacto eliminado', 'Contacto eliminado.', null);
});

// --- Importación -----------------------------------------------------------------

const MAX_WARNINGS = 1000;

function processImport(body: ImportBody): MockImport {
  const seen = new Map<string, number>();
  const warnings: ImportAviso[] = [];
  let creadas = 0;
  let yaExistian = 0;
  let invalidas = 0;
  let repetidas = 0;

  for (const row of body.filas) {
    const identidad = identidadSchema.safeParse(row.identidad);
    if (!identidad.success || row.name.trim().length < 2) {
      invalidas += 1;
      warnings.push({
        fila: row.fila,
        identidad: row.identidad,
        motivo: identidad.success ? 'Nombre vacío o muy corto' : 'Identidad inválida',
      });
      continue;
    }
    const firstRow = seen.get(identidad.data);
    if (firstRow !== undefined) {
      repetidas += 1;
      warnings.push({
        fila: row.fila,
        identidad: row.identidad,
        motivo: `Repetida en la fila ${firstRow}`,
      });
      continue;
    }
    seen.set(identidad.data, row.fila);
    if (contacts.some((item) => item.identidad === identidad.data)) {
      yaExistian += 1;
      continue;
    }
    nextId += 1;
    contacts = [
      ...contacts,
      contact(nextId, row.name.trim(), identidad.data, { origin: 'importacion' }),
    ];
    creadas += 1;
  }

  return {
    id: `imp-${nextId}`,
    nombreArchivo: body.nombreArchivo,
    estado: 'terminada',
    total: body.filas.length,
    procesadas: body.filas.length,
    creadas,
    yaExistian,
    invalidas,
    repetidas,
    // Como el backend: hasta 1.000 avisos y el resto se cuenta.
    warnings: warnings.slice(0, MAX_WARNINGS),
    avisosOmitidos: Math.max(0, warnings.length - MAX_WARNINGS),
    running: true,
  };
}

/** `data` de los eventos `progreso`. */
function progressPayload(item: Importacion, processed: number) {
  const { id, total, creadas, yaExistian, invalidas, repetidas } = item;
  return {
    importacion: {
      id,
      estado: 'procesando',
      total,
      procesadas: processed,
      creadas,
      yaExistian,
      invalidas,
      repetidas,
    },
  };
}

/** `data` de `fin` y de GET /importaciones/:id. */
function fullPayload(item: Importacion, extra: Partial<Importacion> = {}) {
  const { warnings: _warnings, running: _running, ...importacion } = item as MockImport;
  return { importacion: { ...importacion, ...extra } };
}

export const startImportHandler = http.post('/api/contactos/importaciones', async ({ request }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  if (runningImportId && imports.get(runningImportId)?.running) {
    return fail(409, 'Importación en curso', 'Esperá a que termine la importación anterior.', {
      importacion: { id: runningImportId },
    });
  }
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = importBodySchema.safeParse(body);
  if (!parsed.success) return validationFail(parsed.error.issues);

  const item = processImport(parsed.data);
  imports.set(item.id, item);
  runningImportId = item.id;
  return ok(202, 'Importación iniciada', 'Importación iniciada.', {
    importacion: { id: item.id, total: item.total },
  });
});

export const getImportHandler = http.get('/api/contactos/importaciones/:id', ({ params }) => {
  if (!sessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
  const item = imports.get(String(params.id));
  if (!item) {
    return fail(
      404,
      'Importación no encontrada',
      'Puede que haya vencido o que el servidor se haya reiniciado.',
    );
  }
  // Mientras el stream no llegó al `fin`, el GET responde "procesando" (con los avisos de la mitad).
  const state = item.running
    ? { estado: 'procesando' as const, procesadas: Math.floor(item.total / 2) }
    : {};
  return ok(
    200,
    'Importación',
    `Procesadas ${state.procesadas ?? item.procesadas} de ${item.total} filas.`,
    fullPayload(item, state),
    item.warnings,
  );
});

const PROGRESS_STEPS = 4;
const STEP_DELAY_MS = 400;

/**
 * Stream de la importación. `sse()` pide `EventSource` al crearse: en jsdom (sin él) no se crea y las
 * pruebas usan un `EventSource` falso (src/test/event-source.ts).
 */
export const createImportEventsHandler = () =>
  sse<{ progreso: string; fin: string }, { id: string }>(
    '/api/contactos/importaciones/:id/eventos',
    async ({ client, params }) => {
      const item = imports.get(String(params.id));
      if (!item || !sessionOpen) {
        client.close();
        return;
      }
      for (let step = 1; step < PROGRESS_STEPS; step += 1) {
        const processed = Math.floor((item.total * step) / PROGRESS_STEPS);
        client.send({
          event: 'progreso',
          data: JSON.stringify({
            statusCode: 200,
            title: 'Importando contactos',
            message: `Procesadas ${processed} de ${item.total} filas.`,
            success: true,
            data: progressPayload(item, processed),
          }),
        });
        await delay(STEP_DELAY_MS);
      }
      item.running = false;
      if (runningImportId === item.id) runningImportId = null;
      client.send({
        event: 'fin',
        data: JSON.stringify({
          statusCode: 200,
          title: 'Importación terminada',
          message: buildImportMessage(item),
          success: true,
          data: fullPayload(item),
          warnings: item.warnings,
        }),
      });
      client.close();
    },
  );

export const contactsHandlers = [
  listContactsHandler,
  createContactHandler,
  updateContactHandler,
  deactivateContactHandler,
  reactivateContactHandler,
  deleteContactHandler,
  // Las rutas de importación van antes que `/:id` solo si coincidieran: no coinciden (otro método o segmento).
  startImportHandler,
  getImportHandler,
  ...(typeof EventSource === 'undefined' ? [] : [createImportEventsHandler()]),
];
