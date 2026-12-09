import { openEventStream, streamEvent } from '@/features/sse/event-stream';
import {
  falloEventSchema,
  finEventSchema,
  progresoEventSchema,
} from '@/schemas/contacts/contacts.schema';
import type { FalloEvent, FinEvent, ProgresoEvent } from '@/types/contacts/contacts.type';

export interface ImportStreamHandlers {
  onProgreso: (event: ProgresoEvent) => void;
  onFin: (event: FinEvent) => void;
  onFallo: (event: FalloEvent) => void;
  /** El stream se perdió y el navegador ya no reconecta: hay que preguntar el estado por Axios. */
  onClosed: () => void;
}

/**
 * GET /api/contactos/importaciones/:id/eventos (SSE). Al conectarse manda el estado actual y
 * después `progreso` por lote; `fin` y `fallo` son los últimos (el stream se cierra solo).
 * Devuelve la función que lo cierra.
 */
export function streamImport(id: string, handlers: ImportStreamHandlers): () => void {
  return openEventStream({
    path: `/contactos/importaciones/${encodeURIComponent(id)}/eventos`,
    events: {
      progreso: streamEvent(progresoEventSchema, handlers.onProgreso),
      fin: streamEvent(finEventSchema, handlers.onFin, { final: true }),
      fallo: streamEvent(falloEventSchema, handlers.onFallo, { final: true }),
    },
    onClosed: handlers.onClosed,
  });
}
