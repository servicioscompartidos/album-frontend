import { openEventStream, streamEvent } from '@/features/sse/event-stream';
import {
  adminFotoEventSchema,
  adminIdEventSchema,
  albumResetSchema,
} from '@/schemas/photos/photos.schema';
import type { AdminChange } from '@/types/photos/photos.type';

export interface ModerationStreamHandlers {
  onChange: (change: AdminChange) => void;
  /** El servidor no puede reenviar lo perdido: hay que volver a cargar todo. */
  onReset: () => void;
  onOpen: () => void;
  onReconnecting: () => void;
  /** El navegador dio por perdida la conexión (por ejemplo un 401): ya no reconecta solo. */
  onClosed: () => void;
}

export function moderationStreamPath(eventoId: string, desde: number | null): string {
  const base = `/eventos/${encodeURIComponent(eventoId)}/fotos/eventos`;
  return desde === null ? base : `${base}?desde=${desde}`;
}

/**
 * GET /api/eventos/:eventoId/fotos/eventos (SSE del Admin, con la cookie de sesión). Los mismos
 * cambios del canal del participante pero con `FotoAdmin`. Al perderse la conexión el navegador
 * reconecta solo con el `Last-Event-ID` del último evento. Devuelve la función que lo cierra.
 */
export function streamModeration(
  eventoId: string,
  desde: number | null,
  handlers: ModerationStreamHandlers,
): () => void {
  const fotoEvent = (type: 'foto-nueva' | 'foto-actualizada' | 'foto-visible' | 'foto-oculta') =>
    streamEvent(adminFotoEventSchema, (data) =>
      handlers.onChange({ type, id: data.foto.id, foto: data.foto }),
    );
  const deletedEvent = streamEvent(adminIdEventSchema, (data) =>
    handlers.onChange({ type: 'foto-eliminada', id: data.id, foto: null }),
  );

  return openEventStream({
    path: moderationStreamPath(eventoId, desde),
    events: {
      'foto-nueva': fotoEvent('foto-nueva'),
      'foto-actualizada': fotoEvent('foto-actualizada'),
      'foto-visible': fotoEvent('foto-visible'),
      'foto-oculta': fotoEvent('foto-oculta'),
      'foto-eliminada': deletedEvent,
      reset: streamEvent(albumResetSchema, handlers.onReset),
    },
    onOpen: handlers.onOpen,
    onReconnecting: handlers.onReconnecting,
    onClosed: handlers.onClosed,
  });
}
