import type { z } from 'zod';

import type {
  eventFormSchema,
  eventoBodySchema,
  eventoDataSchema,
  eventoPatchBodySchema,
  eventoSchema,
  eventosDataSchema,
} from '@/schemas/events/events.schema';

export type Evento = z.infer<typeof eventoSchema>;
export type EventosData = z.infer<typeof eventosDataSchema>;
export type EventoData = z.infer<typeof eventoDataSchema>;
export type EventoBody = z.infer<typeof eventoBodySchema>;
export type EventoPatchBody = z.infer<typeof eventoPatchBodySchema>;
/** Lo que escribe el Admin en el formulario. */
export type EventFormValues = z.input<typeof eventFormSchema>;
/** Lo que sale del formulario ya validado. */
export type EventFormOutput = z.output<typeof eventFormSchema>;

export type QrFormat = 'png' | 'svg';

/** El QR descargado: la imagen y el nombre de archivo del `Content-Disposition`. */
export interface EventQr {
  blob: Blob;
  filename: string;
}

/** Evento guardado y los avisos de la API (por ejemplo, el cambio de dirección). */
export interface SavedEvento {
  evento: Evento;
  warnings: string[];
}
