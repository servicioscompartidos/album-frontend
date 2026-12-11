import { useEffect, useRef, useState } from 'react';

import type { StreamStatus } from '@/features/sse/fetch-event-stream';
import { streamPresentation } from '@/services/photos/presentation-stream.service';
import { useParticipantStore } from '@/store/participant.store';
import type { PresentationChange, PresentationSource } from '@/types/photos/photos.type';

/** Espera antes de volver a abrir el canal si el navegador lo dio por perdido (por ejemplo un 401 del Admin). */
export const PRESENTATION_REOPEN_MS = 5_000;

export type PresentationLiveStatus = StreamStatus;

interface Options {
  source: PresentationSource;
  /** `ultimoCambio` de la presentación cargada: desde ahí se abre el canal (sin hueco con la lista). */
  desde: number;
  onChange: (change: PresentationChange) => void;
  /** Hay que volver a pedir la presentación (`reset`). Devuelve su nuevo `ultimoCambio`, o `null` si falló. */
  onReload: () => Promise<number | null>;
}

/**
 * Mantiene abierto el canal en vivo de la presentación mientras la pantalla está montada y
 * devuelve su estado (`En vivo` / `Reconectando…`).
 * - `reset`: vuelve a pedir la presentación (`onReload`); el id del `reset` ya deja al canal en el
 *   punto correcto.
 * - Admin: si el navegador da el canal por perdido (por ejemplo un 401), se vuelve a pedir la
 *   presentación (un 401 abre el modal "Sesión expirada") y se reabre a los 5 s.
 * - Participante: un `401` borra el registro (el layout del evento manda al registro).
 */
export function usePresentationStream({
  source,
  desde,
  onChange,
  onReload,
}: Options): PresentationLiveStatus {
  const [status, setStatus] = useState<PresentationLiveStatus>('conectando');
  const [attempt, setAttempt] = useState(0);
  const handlers = useRef({ onChange, onReload });
  useEffect(() => {
    handlers.current = { onChange, onReload };
  });
  // Solo importa el `desde` de la primera vez: los cortes siguientes los resuelve el canal.
  const resumeFrom = useRef(desde);
  const sourceKey = source.kind === 'admin' ? `admin:${source.eventoId}` : `p:${source.slug}`;

  useEffect(() => {
    let reopen: ReturnType<typeof setTimeout> | undefined;
    const close = streamPresentation(source, resumeFrom.current, {
      onChange: (change) => handlers.current.onChange(change),
      onReset: () => {
        void handlers.current.onReload().then((latest) => {
          if (latest !== null) resumeFrom.current = latest;
        });
      },
      onStatus: setStatus,
      onClosed: (reason) => {
        setStatus('reconectando');
        if (reason === 'unauthorized') {
          useParticipantStore.getState().clear();
          return;
        }
        if (reason === 'unavailable') return;
        void handlers.current.onReload().then((latest) => {
          if (latest !== null) resumeFrom.current = latest;
        });
        reopen = setTimeout(() => setAttempt((value) => value + 1), PRESENTATION_REOPEN_MS);
      },
    });
    return () => {
      clearTimeout(reopen);
      close();
    };
    // `source` se identifica por su clave: el objeto cambia de identidad en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, attempt]);

  return status;
}
