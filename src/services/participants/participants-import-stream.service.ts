import { openEventStream, streamEvent } from '@/features/sse/event-stream';
import {
  falloEventSchema,
  finEventSchema,
  progresoEventSchema,
} from '@/schemas/participants/event-participants.schema';
import type {
  FalloEvent,
  FinEvent,
  ProgresoEvent,
} from '@/types/participants/event-participants.type';

export interface ImportStreamHandlers {
  onProgreso: (event: ProgresoEvent) => void;
  onFin: (event: FinEvent) => void;
  onFallo: (event: FalloEvent) => void;
  /** El stream se perdió y el navegador ya no reconecta: hay que preguntar el estado por Axios. */
  onClosed: () => void;
}

/**
 * GET /api/participantes/importaciones/:id/eventos (SSE). Al conectarse manda el estado actual y
 * después `progreso` por lote; `fin` y `fallo` son los últimos (el stream se cierra solo).
 * Devuelve la función que lo cierra.
 */
export function streamImport(id: string, handlers: ImportStreamHandlers): () => void {
  return openEventStream({
    path: `/participantes/importaciones/${encodeURIComponent(id)}/eventos`,
    events: {
      progreso: streamEvent(progresoEventSchema, handlers.onProgreso),
      fin: streamEvent(finEventSchema, handlers.onFin, { final: true }),
      fallo: streamEvent(falloEventSchema, handlers.onFallo, { final: true }),
    },
    onClosed: handlers.onClosed,
  });
}
