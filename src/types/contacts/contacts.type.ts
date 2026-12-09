import type { z } from 'zod';

import type {
  contactFormSchema,
  contactoBodySchema,
  contactoDataSchema,
  contactoPatchBodySchema,
  contactoSchema,
  contactosDataSchema,
  contactosSearchSchema,
  finEventSchema,
  falloEventSchema,
  importAvisoSchema,
  importBodySchema,
  importDataSchema,
  importProgresoDataSchema,
  importacionProgresoSchema,
  importEnCursoDataSchema,
  importFilaSchema,
  importIniciadaDataSchema,
  importacionSchema,
  progresoEventSchema,
  requiereConfirmacionDataSchema,
  resumenSchema,
  paginacionSchema,
} from '@/schemas/contacts/contacts.schema';

export type Contacto = z.infer<typeof contactoSchema>;
export type Paginacion = z.infer<typeof paginacionSchema>;
export type Resumen = z.infer<typeof resumenSchema>;
export type ContactosData = z.infer<typeof contactosDataSchema>;
export type ContactoData = z.infer<typeof contactoDataSchema>;
export type ContactoBody = z.infer<typeof contactoBodySchema>;
export type ContactoPatchBody = z.infer<typeof contactoPatchBodySchema>;
export type ContactFormValues = z.input<typeof contactFormSchema>;
export type RequiereConfirmacionData = z.infer<typeof requiereConfirmacionDataSchema>;

/** Search params de la pantalla (lo que vive en la URL). */
export type ContactosSearch = z.infer<typeof contactosSearchSchema>;
export type ContactosFilter = NonNullable<ContactosSearch['estado']>;
/** Params de GET /api/contactos. */
export interface ContactosParams {
  buscar?: string;
  estado: ContactosFilter;
  pagina: number;
  porPagina?: number;
}

export type ImportFila = z.infer<typeof importFilaSchema>;
export type ImportBody = z.infer<typeof importBodySchema>;
export type Importacion = z.infer<typeof importacionSchema>;
export type ImportacionProgreso = z.infer<typeof importacionProgresoSchema>;
export type ImportProgresoData = z.infer<typeof importProgresoDataSchema>;
export type ImportAviso = z.infer<typeof importAvisoSchema>;
export type ImportData = z.infer<typeof importDataSchema>;
export type ImportIniciadaData = z.infer<typeof importIniciadaDataSchema>;
export type ImportEnCursoData = z.infer<typeof importEnCursoDataSchema>;
export type ProgresoEvent = z.infer<typeof progresoEventSchema>;
export type FinEvent = z.infer<typeof finEventSchema>;
export type FalloEvent = z.infer<typeof falloEventSchema>;
