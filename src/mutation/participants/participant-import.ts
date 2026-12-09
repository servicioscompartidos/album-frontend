import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { buildImportMessage } from '@/lib/import-message';
import { getImportInProgress } from '@/lib/participant-errors';
import { ParticipantsFileError, readParticipantsFile } from '@/lib/participants-file';
import { participantKeys } from '@/queries/participants/participants.queries';
import { importDataSchema } from '@/schemas/participants/event-participants.schema';
import { getImport, startImport } from '@/services/participants/participants.service';
import { streamImport } from '@/services/participants/participants-import-stream.service';
import { useParticipantImportStore, type ImportPhase } from '@/store/participant-import.store';
import type { FinEvent, ImportData } from '@/types/participants/event-participants.type';

export const IMPORT_GONE_MESSAGE =
  'La importación ya no está disponible. Revisá la lista: lo importado quedó guardado.';
const INTERRUPTED_TITLE = 'La importación se interrumpió';
const INTERRUPTED_MESSAGE =
  'Lo agregado hasta ese momento quedó guardado. Podés volver a importar el mismo archivo: lo que ya estaba en la lista se saltea.';

/** Espera antes de volver a abrir el stream si el servidor sigue procesando. */
export const REOPEN_DELAY_MS = 2000;

const setPhase = (phase: ImportPhase) => useParticipantImportStore.getState().setPhase(phase);

function donePhase(
  id: string,
  message: string,
  data: ImportData,
  warnings: readonly { fila: number; identidad: string; motivo: string }[],
): ImportPhase {
  return {
    kind: 'done',
    id,
    eventoId: data.importacion.eventoId,
    message,
    importacion: data.importacion,
    warnings: [...warnings],
  };
}

function finToPhase(event: FinEvent): ImportPhase {
  return donePhase(event.data.importacion.id, event.message, event.data, event.warnings ?? []);
}

/**
 * Lee el archivo en el navegador, manda las filas al evento y deja la importación "procesando" en
 * el store. No depende de ningún componente: el diálogo se puede cerrar y esto sigue. El avance lo
 * sigue `useParticipantImportTracker`.
 */
export async function runParticipantImport(eventoId: string, file: File): Promise<void> {
  setPhase({ kind: 'reading', eventoId });

  let filas;
  try {
    filas = await readParticipantsFile(file);
  } catch (error) {
    const message =
      error instanceof ParticipantsFileError ? error.message : getApiErrorInfo(error).message;
    setPhase({ kind: 'error', title: 'No se pudo leer el archivo', message });
    return;
  }

  setPhase({ kind: 'uploading', eventoId, percent: 0 });
  try {
    const { importacion } = await startImport(eventoId, { filas }, (event) => {
      const percent = event.total ? Math.round((event.loaded / event.total) * 100) : 0;
      setPhase({ kind: 'uploading', eventoId, percent: Math.min(100, percent) });
    });
    setPhase({
      kind: 'running',
      id: importacion.id,
      eventoId: importacion.eventoId,
      procesadas: 0,
      total: importacion.total,
    });
  } catch (error) {
    // 409 "Importación en curso" (quizá de otro evento): engancharse a esa en lugar de mostrar un error.
    const inProgress = getImportInProgress(error);
    if (inProgress) {
      setPhase({
        kind: 'running',
        id: inProgress.id,
        eventoId: inProgress.eventoId,
        procesadas: 0,
        total: 0,
      });
      return;
    }
    const info = getApiErrorInfo(error);
    setPhase({ kind: 'error', title: info.title, message: info.message });
  }
}

/**
 * Sigue por SSE la importación en curso del store (el estado actual al conectarse y un `progreso`
 * por lote) hasta `fin` o `fallo`. Se monta una sola vez, en la pantalla de participantes, para que
 * siga con el diálogo cerrado y aunque se cambie de evento. Si el stream se corta pregunta el estado
 * por Axios (un 401 abre el modal de sesión expirada; un 404, "ya no está disponible") y reabre el
 * stream si sigue procesando. Al terminar invalida la lista del evento importado.
 */
export function useParticipantImportTracker(): void {
  const queryClient = useQueryClient();
  const runningId = useParticipantImportStore((state) =>
    state.phase.kind === 'running' ? state.phase.id : null,
  );
  /** Sube en cada reapertura del stream. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!runningId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const knownEventId = () => {
      const phase = useParticipantImportStore.getState().phase;
      return phase.kind === 'running' ? phase.eventoId : null;
    };

    const finish = (phase: ImportPhase, eventoId: string | null) => {
      if (!active) return;
      setPhase(phase);
      void queryClient.invalidateQueries({
        queryKey: eventoId ? participantKeys.event(eventoId) : participantKeys.all,
      });
    };

    const recover = async () => {
      try {
        const status = await getImport(runningId);
        if (!active) return;
        const { importacion } = status.data;
        if (importacion.estado === 'terminada') {
          finish(
            donePhase(runningId, buildImportMessage(importacion), status.data, status.warnings),
            importacion.eventoId,
          );
        } else if (importacion.estado === 'fallida') {
          finish(
            {
              kind: 'failed',
              id: runningId,
              eventoId: importacion.eventoId,
              title: INTERRUPTED_TITLE,
              message: INTERRUPTED_MESSAGE,
            },
            importacion.eventoId,
          );
        } else {
          setPhase({
            kind: 'running',
            id: runningId,
            eventoId: importacion.eventoId,
            procesadas: importacion.procesadas,
            total: importacion.total,
          });
          timer = setTimeout(() => active && setAttempt((value) => value + 1), REOPEN_DELAY_MS);
        }
      } catch (error) {
        if (!active) return;
        const info = getApiErrorInfo(error);
        if (info.status === 404) setPhase({ kind: 'gone', message: IMPORT_GONE_MESSAGE });
        else setPhase({ kind: 'error', title: info.title, message: info.message });
      }
    };

    const close = streamImport(runningId, {
      onProgreso: ({ data }) => {
        if (!active) return;
        const { importacion } = data;
        setPhase({
          kind: 'running',
          id: runningId,
          eventoId: importacion.eventoId,
          procesadas: importacion.procesadas,
          total: importacion.total,
        });
      },
      onFin: (event) => finish(finToPhase(event), event.data.importacion.eventoId),
      onFallo: (event) => {
        // `data` trae la importación con lo agregado hasta ahí (y su evento).
        const parsed = importDataSchema.safeParse(event.data);
        const eventoId = parsed.success ? parsed.data.importacion.eventoId : knownEventId();
        finish(
          { kind: 'failed', id: runningId, eventoId, title: event.title, message: event.message },
          eventoId,
        );
      },
      onClosed: () => void recover(),
    });

    return () => {
      active = false;
      clearTimeout(timer);
      close();
    };
  }, [runningId, attempt, queryClient]);
}
