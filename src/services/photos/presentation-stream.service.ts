import {
  fetchStreamEvent,
  openFetchEventStream,
  type FetchEventStream,
  type StreamStatus,
} from '@/features/sse/fetch-event-stream';
import {
  albumFotoEventSchema,
  albumIdEventSchema,
  albumResetSchema,
} from '@/schemas/photos/photos.schema';
import { streamModeration } from '@/services/photos/moderation-stream.service';
import { albumStreamPath } from '@/features/album/album-stream';
import type { PresentationChange, PresentationSource } from '@/types/photos/photos.type';

export interface PresentationStreamHandlers {
  onChange: (change: PresentationChange) => void;
  /** El servidor no puede reenviar lo perdido: hay que volver a pedir la presentación. */
  onReset: () => void;
  onStatus: (status: StreamStatus) => void;
  /** El canal ya no se va a reabrir solo (`401`, `403`/`404`, o el navegador lo dio por perdido). */
  onClosed: (reason: 'unauthorized' | 'unavailable' | 'lost') => void;
}

const PHOTO_EVENTS = ['foto-nueva', 'foto-actualizada', 'foto-visible'] as const;
const ID_EVENTS = ['foto-oculta', 'foto-eliminada'] as const;

/**
 * El tiempo real de la presentación, sin canal nuevo: el del participante
 * (`GET /api/album/:slug/eventos`, por `fetch` con `X-Device-Token`) o el del Admin
 * (`GET /api/eventos/:eventoId/fotos/eventos`, `EventSource` con la cookie), los dos desde
 * `desde = ultimoCambio`. Devuelve la función que lo cierra.
 */
export function streamPresentation(
  source: PresentationSource,
  desde: number,
  handlers: PresentationStreamHandlers,
): () => void {
  if (source.kind === 'admin') {
    return streamModeration(source.eventoId, desde, {
      onChange: (change) => {
        if (change.type === 'foto-oculta' || change.type === 'foto-eliminada') {
          handlers.onChange({ type: change.type, id: change.id });
        } else if (change.foto) {
          handlers.onChange({ type: change.type, foto: change.foto });
        }
      },
      onReset: handlers.onReset,
      onOpen: () => handlers.onStatus('en-vivo'),
      onReconnecting: () => handlers.onStatus('reconectando'),
      onClosed: () => handlers.onClosed('lost'),
    });
  }

  const events: Record<string, ReturnType<typeof fetchStreamEvent>> = {};
  for (const type of PHOTO_EVENTS) {
    events[type] = fetchStreamEvent(albumFotoEventSchema, (data) =>
      handlers.onChange({ type, foto: data.foto }),
    );
  }
  for (const type of ID_EVENTS) {
    events[type] = fetchStreamEvent(albumIdEventSchema, (data) =>
      handlers.onChange({ type, id: data.id }),
    );
  }
  events.reset = fetchStreamEvent(albumResetSchema, handlers.onReset);

  const stream: FetchEventStream = openFetchEventStream({
    path: albumStreamPath(source.slug),
    lastEventId: desde,
    events,
    onStatusChange: handlers.onStatus,
    onUnauthorized: () => handlers.onClosed('unauthorized'),
    onUnavailable: () => handlers.onClosed('unavailable'),
  });
  return stream.close;
}
