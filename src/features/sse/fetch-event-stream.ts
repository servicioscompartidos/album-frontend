import type { z } from 'zod';

import { DEVICE_TOKEN_HEADER } from '@/features/axios/lib/axios.lib';
import { API_BASE_URL } from '@/features/axios/constants/axios.constants';
import { SseParser } from '@/features/sse/sse-parser';
import { useParticipantStore } from '@/store/participant.store';

/**
 * Cliente SSE por `fetch` (cuerpo en streaming). `EventSource` no puede mandar headers y el token
 * del participante viaja en `X-Device-Token`, así que el stream se lee a mano, con reconexión y
 * `Last-Event-ID`. No usa contexto seguro (funciona en HTTP). El cliente de `EventSource`
 * (`event-stream.ts`) sigue para la importación del Admin.
 */

export type StreamStatus = 'conectando' | 'en-vivo' | 'reconectando';

/** Sin datos ni ping por más de esto, la conexión se da por muerta y se reabre. */
export const IDLE_TIMEOUT_MS = 45_000;
/** Espera inicial entre reconexiones (si el servidor no manda `retry:`); crece al doble hasta el tope. */
export const BASE_RECONNECT_MS = 3_000;
export const MAX_RECONNECT_MS = 30_000;

/** Un evento del stream: valida el `data` con su esquema y avisa con el `id` del mensaje. */
export interface FetchStreamEvent {
  handle: (raw: string, id: string | null) => void;
}

/** Declara un evento: `data` se parsea como JSON y se valida con `schema`; si no cumple, se ignora. */
export function fetchStreamEvent<TSchema extends z.ZodType>(
  schema: TSchema,
  onData: (data: z.infer<TSchema>, id: string | null) => void,
): FetchStreamEvent {
  return {
    handle: (raw, id) => {
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return;
      }
      const parsed = schema.safeParse(json);
      if (parsed.success) onData(parsed.data, id);
    },
  };
}

export interface FetchEventStreamOptions {
  /** Ruta bajo `/api` (por ejemplo `/album/fiesta/eventos`). */
  path: string;
  /** Eventos por nombre. Los que no están acá se ignoran. */
  events: Record<string, FetchStreamEvent>;
  /** Primer `Last-Event-ID` (el `ultimoCambio` de la primera página del álbum). */
  lastEventId?: string | number | null;
  onStatusChange?: (status: StreamStatus) => void;
  /** `401`: el token ya no vale (no se reconecta). */
  onUnauthorized?: () => void;
  /** `403`/`404`: el stream no está disponible para esta persona o evento (no se reconecta). */
  onUnavailable?: (status: number) => void;
  /** Para pruebas. */
  fetchImpl?: typeof fetch;
}

export interface FetchEventStream {
  /** Cierra el stream y deja de reconectar. */
  close: () => void;
  /** El último `id:` recibido (o el inicial), para reabrir sin perder nada. */
  getLastEventId: () => string | null;
  /** Reabre el stream ahora, desde otro `id` (por ejemplo, tras recargar la lista). */
  restartFrom: (lastEventId: string | number | null) => void;
  getStatus: () => StreamStatus;
}

/** Espera de la reconexión número `attempt` (0, 1, 2…): `retry:` del servidor o 3 s, 6 s, 12 s… hasta 30 s. */
export function reconnectDelay(attempt: number, serverRetry: number | null): number {
  if (serverRetry !== null) return Math.min(serverRetry, MAX_RECONNECT_MS);
  return Math.min(BASE_RECONNECT_MS * 2 ** attempt, MAX_RECONNECT_MS);
}

/**
 * Abre el stream y lo mantiene abierto: ante un corte (error de red, fin del stream o más de 45 s
 * sin datos ni ping) espera y vuelve a abrir con el último `id` recibido; el evento `online` del
 * navegador reintenta de inmediato.
 */
export function openFetchEventStream(options: FetchEventStreamOptions): FetchEventStream {
  // El stream va por `fetch` (cuerpo en streaming): Axios no lo soporta en el navegador.
  // eslint-disable-next-line no-restricted-globals
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  let lastId: string | null = options.lastEventId == null ? null : String(options.lastEventId);
  let status: StreamStatus = 'conectando';
  let closed = false;
  let everOpened = false;
  /** Cada conexión tiene su generación: una `restartFrom` invalida la anterior. */
  let generation = 0;
  let current: AbortController | null = null;
  let wake: (() => void) | null = null;

  const setStatus = (next: StreamStatus) => {
    if (status === next) return;
    status = next;
    options.onStatusChange?.(next);
  };

  const onOnline = () => wake?.();
  if (typeof window !== 'undefined') window.addEventListener('online', onOnline);

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        wake = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      wake = done;
    });
  }

  /** Una conexión: devuelve por qué terminó. */
  async function connectOnce(
    myGeneration: number,
    round: { opened: boolean; serverRetry: number | null },
  ): Promise<'cut' | 'stop'> {
    const controller = new AbortController();
    current = controller;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const armIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => controller.abort(), IDLE_TIMEOUT_MS);
    };

    try {
      const headers: Record<string, string> = { Accept: 'text/event-stream' };
      const token = useParticipantStore.getState().token;
      if (token) headers[DEVICE_TOKEN_HEADER] = token;
      if (lastId !== null) headers['Last-Event-ID'] = lastId;

      armIdle();
      const response = await fetchImpl(
        new URL(`${API_BASE_URL}${options.path}`, window.location.href).href,
        {
          headers,
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        },
      );
      if (closed || myGeneration !== generation) return 'stop';

      if (response.status === 401) {
        closed = true;
        options.onUnauthorized?.();
        return 'stop';
      }
      if (response.status === 403 || response.status === 404) {
        closed = true;
        options.onUnavailable?.(response.status);
        return 'stop';
      }
      if (!response.ok || !response.body) return 'cut';

      everOpened = true;
      round.opened = true;
      setStatus('en-vivo');
      const parser = new SseParser();
      const decoder = new TextDecoder();
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (closed || myGeneration !== generation) return 'stop';
        if (done) return 'cut';
        armIdle();
        const result = parser.push(decoder.decode(value, { stream: true }));
        if (result.retry !== null) round.serverRetry = result.retry;
        for (const message of result.messages) {
          // El `id` se guarda antes de entregar: si el handler falla, igual no se repite el evento.
          if (message.id !== null) lastId = message.id;
          options.events[message.event]?.handle(message.data, message.id);
        }
        if (result.lastEventId !== null) lastId = result.lastEventId;
      }
    } catch {
      return closed || myGeneration !== generation ? 'stop' : 'cut';
    } finally {
      clearTimeout(idleTimer);
      if (current === controller) current = null;
    }
  }

  async function run(): Promise<void> {
    const myGeneration = (generation += 1);
    let attempt = 0;
    let serverRetry: number | null = null;
    while (!closed && myGeneration === generation) {
      setStatus(everOpened ? 'reconectando' : 'conectando');
      const round: { opened: boolean; serverRetry: number | null } = { opened: false, serverRetry };
      const outcome = await connectOnce(myGeneration, round);
      serverRetry = round.serverRetry;
      if (outcome === 'stop' || closed || myGeneration !== generation) return;
      // Cortó: espera y vuelve a abrir con el último id. Una conexión que llegó a abrirse
      // reinicia la espera creciente.
      if (round.opened) attempt = 0;
      setStatus('reconectando');
      await sleep(reconnectDelay(attempt, serverRetry));
      attempt += 1;
    }
  }

  void run();

  return {
    close: () => {
      if (closed) return;
      closed = true;
      current?.abort();
      wake?.();
      if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
    },
    getLastEventId: () => lastId,
    getStatus: () => status,
    restartFrom: (id) => {
      if (closed) return;
      lastId = id == null ? null : String(id);
      generation += 1;
      current?.abort();
      wake?.();
      void run();
    },
  };
}
