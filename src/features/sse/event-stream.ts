import type { z } from 'zod';

import { API_BASE_URL } from '@/features/axios/constants/axios.constants';

/**
 * Cliente SSE de la app (único lugar que usa `EventSource`). Mismo origen: la cookie de sesión
 * viaja sola. Reutilizable para el tiempo real de otras features.
 */

/** Un evento del stream: su esquema zod, qué hacer con el dato y si es el último. */
export interface StreamEvent {
  /** Intenta interpretar el `data` crudo; si no cumple el esquema, el evento se ignora. */
  handle: (raw: string) => void;
  /** Tras este evento el servidor cierra el stream: se cierra el `EventSource` (si no, se reconecta solo). */
  final: boolean;
}

/** Declara un evento: `data` se parsea como JSON y se valida con `schema` antes de llamar a `onData`. */
export function streamEvent<TSchema extends z.ZodType>(
  schema: TSchema,
  onData: (data: z.infer<TSchema>) => void,
  options: { final?: boolean } = {},
): StreamEvent {
  return {
    final: options.final ?? false,
    handle: (raw) => {
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return;
      }
      const parsed = schema.safeParse(json);
      if (parsed.success) onData(parsed.data);
    },
  };
}

export interface EventStreamOptions {
  /** Ruta bajo `/api` (por ejemplo `/participantes/importaciones/abc/eventos`). */
  path: string;
  /** Eventos por nombre. No uses `error`: es el evento de conexión de `EventSource`. */
  events: Record<string, StreamEvent>;
  /**
   * El navegador dio por perdida la conexión (`readyState === CLOSED`, por ejemplo un 401 o un 404
   * antes de abrir el stream): ya no se reconecta solo.
   */
  onClosed?: () => void;
  /** La conexión se abrió (o se reabrió tras un corte). */
  onOpen?: () => void;
  /** Se cortó y el navegador va a reconectar solo (con el `Last-Event-ID` del último evento). */
  onReconnecting?: () => void;
}

/** Abre el stream y devuelve la función que lo cierra (hay que llamarla al desmontar). */
export function openEventStream({
  path,
  events,
  onClosed,
  onOpen,
  onReconnecting,
}: EventStreamOptions): () => void {
  const source = new EventSource(`${API_BASE_URL}${path}`, { withCredentials: true });
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    source.close();
  };

  for (const [name, event] of Object.entries(events)) {
    source.addEventListener(name, (message) => {
      if (closed) return;
      event.handle((message as MessageEvent<string>).data);
      if (event.final) close();
    });
  }

  source.addEventListener('open', () => {
    if (!closed) onOpen?.();
  });

  source.addEventListener('error', () => {
    if (closed) return;
    // CONNECTING: el navegador reintenta solo. CLOSED: no va a volver.
    if (source.readyState === EventSource.CLOSED) {
      closed = true;
      onClosed?.();
    } else {
      onReconnecting?.();
    }
  });

  return close;
}
