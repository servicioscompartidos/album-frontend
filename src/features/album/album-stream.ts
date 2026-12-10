import type { QueryClient } from '@tanstack/react-query';

import { applyAlbumChange, type AlbumData } from '@/features/album/album-cache';
import {
  fetchStreamEvent,
  openFetchEventStream,
  type FetchEventStream,
  type FetchStreamEvent,
} from '@/features/sse/fetch-event-stream';
import { photoKeys } from '@/queries/photos/photos.queries';
import {
  albumFotoEventSchema,
  albumIdEventSchema,
  albumResetSchema,
} from '@/schemas/photos/photos.schema';
import { useAlbumLiveStore } from '@/store/album-live.store';
import { useParticipantStore } from '@/store/participant.store';
import type { AlbumChange } from '@/types/photos/photos.type';

/**
 * Una sola conexión SSE por evento, compartida por el álbum y el detalle: se abre con el primer
 * suscriptor y se cierra con el último (cuenta de suscriptores). Aplica cada cambio a la caché de
 * TanStack Query (`setQueryData`) y mantiene la píldora de fotos nuevas.
 */

const PHOTO_EVENTS = ['foto-nueva', 'foto-actualizada', 'foto-visible'] as const;
const ID_EVENTS = ['foto-oculta', 'foto-eliminada'] as const;

interface Entry {
  count: number;
  stream: FetchEventStream;
  unsubscribeCache: () => void;
}

const entries = new Map<string, Entry>();

export function albumStreamPath(slug: string): string {
  return `/album/${encodeURIComponent(slug)}/eventos`;
}

function toEventId(id: string | null): number | null {
  if (id === null) return null;
  const value = Number(id);
  return Number.isFinite(value) ? value : null;
}

/** Aplica un cambio a la caché y a la píldora. `queryClient` es el de la app. */
export function handleAlbumChange(
  queryClient: QueryClient,
  slug: string,
  change: AlbumChange,
  id: string | null,
): void {
  const live = useAlbumLiveStore.getState();
  const key = photoKeys.album(slug);
  const eventId = toEventId(id);

  if (change.type === 'foto-oculta' || change.type === 'foto-eliminada') {
    live.removePending(slug, change.id);
    // Si la foto está abierta en el detalle, su pantalla pasa a "ya no está disponible".
    live.markGone(change.id);
  } else {
    live.unmarkGone(change.foto.id);
    if (change.type !== 'foto-nueva') {
      void queryClient.invalidateQueries({ queryKey: photoKeys.detail(change.foto.id) });
    }
  }

  let enteredTop: string | null = null;
  queryClient.setQueryData<AlbumData>(key, (current) => {
    if (!current) return current;
    const result = applyAlbumChange(current, change, eventId);
    enteredTop = result.enteredTop;
    return result.data;
  });
  // Arriba de todo la foto entra con una animación; si la persona bajó, va a la píldora y la
  // grilla no se mueve.
  if (enteredTop !== null && !live.atTop) live.addPending(slug, enteredTop);
}

function buildEvents(queryClient: QueryClient, slug: string): Record<string, FetchStreamEvent> {
  const events: Record<string, FetchStreamEvent> = {};
  for (const type of PHOTO_EVENTS) {
    events[type] = fetchStreamEvent(albumFotoEventSchema, (data, id) =>
      handleAlbumChange(queryClient, slug, { type, ...data }, id),
    );
  }
  for (const type of ID_EVENTS) {
    events[type] = fetchStreamEvent(albumIdEventSchema, (data, id) =>
      handleAlbumChange(queryClient, slug, { type, ...data }, id),
    );
  }
  // `reset`: el servidor ya no tiene el historial desde nuestro id: se recarga todo desde cero.
  events.reset = fetchStreamEvent(albumResetSchema, () => {
    useAlbumLiveStore.getState().clearPending(slug);
    void queryClient.resetQueries({ queryKey: photoKeys.album(slug) });
  });
  return events;
}

function open(queryClient: QueryClient, slug: string): Entry {
  const cached = queryClient.getQueryData<AlbumData>(photoKeys.album(slug));
  const start = cached?.pages[0]?.ultimoCambio ?? null;

  const stream = openFetchEventStream({
    path: albumStreamPath(slug),
    lastEventId: start,
    events: buildEvents(queryClient, slug),
    onStatusChange: (status) => useAlbumLiveStore.getState().setStatus(slug, status),
    onUnauthorized: () => {
      useAlbumLiveStore.getState().setStatus(slug, 'detenido');
      // Sin registro, el layout del evento manda al registro.
      useParticipantStore.getState().clear();
    },
    onUnavailable: () => useAlbumLiveStore.getState().setStatus(slug, 'detenido'),
  });

  // Cuando la primera página llega (o se recarga tras un `reset`), el stream se reabre desde su
  // `ultimoCambio` si es distinto del último id recibido: así no queda hueco entre la lista y el canal.
  const unsubscribeCache = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (JSON.stringify(event.query.queryKey) !== JSON.stringify(photoKeys.album(slug))) return;
    const data = event.query.state.data as AlbumData | undefined;
    const ultimoCambio = data?.pages[0]?.ultimoCambio;
    if (ultimoCambio === undefined) return;
    if (String(ultimoCambio) !== stream.getLastEventId()) stream.restartFrom(ultimoCambio);
  });

  return { count: 0, stream, unsubscribeCache };
}

/** Se suscribe a la conexión del evento (la abre si es el primero). Devuelve la función que la suelta. */
export function acquireAlbumStream(queryClient: QueryClient, slug: string): () => void {
  let entry = entries.get(slug);
  if (!entry) {
    entry = open(queryClient, slug);
    entries.set(slug, entry);
  }
  entry.count += 1;
  const mine = entry;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    mine.count -= 1;
    if (mine.count > 0) return;
    // Un respiro antes de cerrar: pasar del álbum al detalle desmonta uno y monta el otro.
    setTimeout(() => {
      if (mine.count > 0 || entries.get(slug) !== mine) return;
      mine.stream.close();
      mine.unsubscribeCache();
      entries.delete(slug);
      useAlbumLiveStore.getState().setStatus(slug, 'conectando');
      useAlbumLiveStore.getState().clearPending(slug);
    }, 1_500);
  };
}

/** Para las pruebas: cierra todo ya. */
export function closeAllAlbumStreams(): void {
  for (const entry of entries.values()) {
    entry.stream.close();
    entry.unsubscribeCache();
  }
  entries.clear();
}
