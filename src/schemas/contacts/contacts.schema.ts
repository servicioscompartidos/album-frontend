/**
 * Esquemas de los contactos del Admin (módulo Core), copiados de `album-backend/docs/api/contratos.md`,
 * sección "Fase 5: contactos del Admin". El nombre y la identidad reutilizan los del registro
 * (`schemas/participants`), que son los mismos del backend: la regla no se duplica.
 * Si el contrato cambia, se actualiza esta copia (y los mocks de src/mocks/handlers/contacts.handlers.ts).
 */
import { z } from 'zod';

import { contactNameSchema, identidadSchema } from '@/schemas/participants/participants.schema';

// ---------------------------------------------------------------------------
// Contacto, lista y filtros
// ---------------------------------------------------------------------------

export const CONTACT_STATUSES = ['activo', 'desactivado'] as const;
export const DEACTIVATION_KINDS = ['manual', 'premio'] as const;
export const CONTACT_ORIGINS = ['registro', 'manual', 'importacion'] as const;

export const contactoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  identidad: z.string().regex(/^\d{4}-\d{4}-\d{5}$/),
  status: z.enum(CONTACT_STATUSES),
  deactivationKind: z.enum(DEACTIVATION_KINDS).nullable(),
  deactivationReason: z.string().nullable(),
  deactivatedAt: z.iso.datetime().nullable(),
  origin: z.enum(CONTACT_ORIGINS),
  createdAt: z.iso.datetime(),
});

export const paginacionSchema = z.object({
  pagina: z.number().int(),
  porPagina: z.number().int(),
  total: z.number().int(),
  totalPaginas: z.number().int(),
});

export const resumenSchema = z.object({
  total: z.number().int(),
  activos: z.number().int(),
  desactivados: z.number().int(),
  desactivadosPorPremio: z.number().int(),
});

/** `data` de GET /api/contactos */
export const contactosDataSchema = z.object({
  contactos: z.array(contactoSchema),
  paginacion: paginacionSchema,
  resumen: resumenSchema,
});

/** `data` de POST /api/contactos, PATCH /:id y POST /:id/desactivar y /reactivar */
export const contactoDataSchema = z.object({ contacto: contactoSchema });

export const CONTACT_FILTERS = ['todos', 'activos', 'desactivados'] as const;

/** Query de GET /api/contactos */
export const contactosQuerySchema = z.object({
  buscar: z.string().trim().max(100).optional(),
  estado: z.enum(CONTACT_FILTERS).default('todos'),
  pagina: z.number().int().min(1).default(1),
  porPagina: z.number().int().min(1).max(100).default(50),
});

// ---------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------

/** Body de POST /api/contactos y del formulario de alta y de edición. */
export const contactoBodySchema = z.object({
  name: contactNameSchema,
  identidad: identidadSchema,
});

/** Body de PATCH /api/contactos/:id (al menos uno). */
export const contactoPatchBodySchema = contactoBodySchema
  .partial()
  .refine((value) => value.name !== undefined || value.identidad !== undefined);

/** Body de POST /api/contactos/:id/reactivar */
export const reactivarBodySchema = z.object({ confirmar: z.boolean().optional() });

/** `data` del 409 "Confirmación necesaria" al reactivar a un ganador. */
export const requiereConfirmacionDataSchema = z.object({
  requiereConfirmacion: z.literal(true),
  motivo: z.string().nullable(),
});

/** `data` del 409 "Identidad repetida" (alta y edición): el campo donde mostrarlo. */
export const conflictoCampoDataSchema = z.object({ path: z.array(z.string()) });

// ---------------------------------------------------------------------------
// Importación
// ---------------------------------------------------------------------------

/** `nombreArchivo` y `filas` son crudos: el backend valida cada celda (texto, número o null). */
export const MAX_IMPORT_ROWS = 50_000;
export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

/** Una fila del archivo, cruda: el backend valida cada valor. `fila` es la de la planilla (encabezado = 1). */
export const importFilaSchema = z.object({
  fila: z.number().int(),
  name: z.string(),
  identidad: z.string(),
});

/** Body de POST /api/contactos/importaciones */
export const importBodySchema = z.object({
  nombreArchivo: z.string(),
  filas: z.array(importFilaSchema).min(1).max(MAX_IMPORT_ROWS),
});

export const IMPORT_STATES = ['procesando', 'terminada', 'fallida'] as const;

/** `data.importacion` de los eventos `progreso`. */
export const importacionProgresoSchema = z.object({
  id: z.string(),
  estado: z.enum(IMPORT_STATES),
  total: z.number().int(),
  procesadas: z.number().int(),
  creadas: z.number().int(),
  yaExistian: z.number().int(),
  invalidas: z.number().int(),
  repetidas: z.number().int(),
});

/** `data.importacion` de `fin`, `fallo` y de GET /api/contactos/importaciones/:id. */
export const importacionSchema = importacionProgresoSchema.extend({
  nombreArchivo: z.string(),
  /** Avisos que no entraron en `warnings` por pasar el máximo de 1.000. */
  avisosOmitidos: z.number().int(),
});

/** `data` de POST /api/contactos/importaciones (202): solo `id` y `total`. */
export const importIniciadaDataSchema = z.object({
  importacion: z.object({ id: z.string(), total: z.number().int() }),
});

/** `data` del 409 "Importación en curso": la importación a la que engancharse. */
export const importEnCursoDataSchema = z.object({
  importacion: z.object({ id: z.string() }),
});

/** Aviso de una fila inválida o repetida (las que ya existían no se listan, solo se cuentan). */
export const importAvisoSchema = z.object({
  fila: z.number().int(),
  identidad: z.string(),
  motivo: z.string(),
});

export const importDataSchema = z.object({ importacion: importacionSchema });
export const importProgresoDataSchema = z.object({ importacion: importacionProgresoSchema });

// Eventos SSE: el `data` de cada evento es el cuerpo de un ApiResponse / ApiError.
const eventEnvelope = {
  statusCode: z.number().int(),
  title: z.string(),
  message: z.string(),
};

export const progresoEventSchema = z.object({
  ...eventEnvelope,
  success: z.literal(true),
  data: importProgresoDataSchema,
});

export const finEventSchema = z.object({
  ...eventEnvelope,
  success: z.literal(true),
  data: importDataSchema,
  warnings: z.array(importAvisoSchema).optional(),
});

export const falloEventSchema = z.object({
  ...eventEnvelope,
  success: z.literal(false),
  /** `ImportacionData` con lo creado hasta ahí. */
  data: z.unknown(),
});

// ---------------------------------------------------------------------------
// Propios del frontend (no son del contrato)
// ---------------------------------------------------------------------------

export const NAME_REQUIRED_MESSAGE = 'Escribí el nombre.';

/** Formulario de alta y de edición: el body del contrato, con el nombre sin la regla de "nombre y apellido". */
export const contactFormSchema = contactoBodySchema;

/**
 * Search params de `/admin/contactos`: la búsqueda, el filtro y la página viven en la URL.
 * Todos son opcionales (la URL limpia es `/admin/contactos`: sin `buscar`, `todos` y página 1) y
 * lo inválido se ignora: nunca rompe la pantalla.
 */
export const contactosSearchSchema = z.object({
  // El router parsea la URL como JSON: `?buscar=123` llega como número.
  buscar: z
    .union([z.string(), z.number()])
    .transform(String)
    .pipe(z.string().max(100))
    .optional()
    .catch(undefined),
  estado: z.enum(CONTACT_FILTERS).optional().catch(undefined),
  pagina: z.number().int().min(1).optional().catch(undefined),
});
