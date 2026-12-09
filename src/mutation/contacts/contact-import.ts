import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { getImportInProgressId } from '@/lib/contact-errors';
import { buildImportMessage } from '@/lib/import-message';
import { ContactsFileError, readContactsFile } from '@/lib/contacts-file';
import { contactKeys } from '@/queries/contacts/contacts.queries';
import { getImport, startImport } from '@/services/contacts/contacts.service';
import { streamImport } from '@/services/contacts/contacts-import-stream.service';
import { useContactImportStore, type ImportPhase } from '@/store/contact-import.store';
import type { FinEvent, ImportData } from '@/types/contacts/contacts.type';

export const IMPORT_GONE_MESSAGE =
  'La importación ya no está disponible. Revisá la lista: lo importado quedó guardado.';
const INTERRUPTED_TITLE = 'La importación se interrumpió';
const INTERRUPTED_MESSAGE =
  'Lo agregado hasta ese momento quedó guardado. Podés volver a importar el mismo archivo: lo que ya existe se saltea.';

/** Espera antes de volver a abrir el stream si el servidor sigue procesando. */
export const REOPEN_DELAY_MS = 2000;

const setPhase = (phase: ImportPhase) => useContactImportStore.getState().setPhase(phase);

function donePhase(
  id: string,
  message: string,
  data: ImportData,
  warnings: readonly { fila: number; identidad: string; motivo: string }[],
): ImportPhase {
  return {
    kind: 'done',
    id,
    message,
    importacion: data.importacion,
    warnings: [...warnings],
  };
}

function finToPhase(event: FinEvent): ImportPhase {
  return donePhase(event.data.importacion.id, event.message, event.data, event.warnings ?? []);
}

/**
 * Lee el archivo en el navegador, manda las filas y deja la importación "procesando" en el store.
 * No depende de ningún componente: el diálogo se puede cerrar y esto sigue. El avance lo sigue
 * `useContactImportTracker`.
 */
export async function runContactImport(file: File): Promise<void> {
  setPhase({ kind: 'reading' });

  let filas;
  try {
    filas = await readContactsFile(file);
  } catch (error) {
    const message =
      error instanceof ContactsFileError ? error.message : getApiErrorInfo(error).message;
    setPhase({ kind: 'error', title: 'No se pudo leer el archivo', message });
    return;
  }

  setPhase({ kind: 'uploading', percent: 0 });
  try {
    const { importacion } = await startImport({ nombreArchivo: file.name, filas }, (event) => {
      const percent = event.total ? Math.round((event.loaded / event.total) * 100) : 0;
      setPhase({ kind: 'uploading', percent: Math.min(100, percent) });
    });
    setPhase({ kind: 'running', id: importacion.id, procesadas: 0, total: importacion.total });
  } catch (error) {
    // 409 "Importación en curso": engancharse a esa en lugar de mostrar un error.
    const inProgressId = getImportInProgressId(error);
    if (inProgressId) {
      setPhase({ kind: 'running', id: inProgressId, procesadas: 0, total: 0 });
      return;
    }
    const info = getApiErrorInfo(error);
    setPhase({ kind: 'error', title: info.title, message: info.message });
  }
}

/**
 * Sigue por SSE la importación en curso del store (el estado actual al conectarse y un `progreso`
 * por lote) hasta `fin` o `fallo`. Se monta una sola vez, en la pantalla de contactos, para que
 * siga con el diálogo cerrado. Si el stream se corta pregunta el estado por Axios (un 401 abre el
 * modal de sesión expirada; un 404, "ya no está disponible") y reabre el stream si sigue procesando.
 */
export function useContactImportTracker(): void {
  const queryClient = useQueryClient();
  const runningId = useContactImportStore((state) =>
    state.phase.kind === 'running' ? state.phase.id : null,
  );
  /** Sube en cada reapertura del stream. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!runningId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (phase: ImportPhase) => {
      if (!active) return;
      setPhase(phase);
      void queryClient.invalidateQueries({ queryKey: contactKeys.all });
    };

    const recover = async () => {
      try {
        const status = await getImport(runningId);
        if (!active) return;
        const { importacion } = status.data;
        if (importacion.estado === 'terminada') {
          finish(
            donePhase(runningId, buildImportMessage(importacion), status.data, status.warnings),
          );
        } else if (importacion.estado === 'fallida') {
          finish({
            kind: 'failed',
            id: runningId,
            title: INTERRUPTED_TITLE,
            message: INTERRUPTED_MESSAGE,
          });
        } else {
          setPhase({
            kind: 'running',
            id: runningId,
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
          procesadas: importacion.procesadas,
          total: importacion.total,
        });
      },
      onFin: (event) => finish(finToPhase(event)),
      onFallo: (event) =>
        finish({
          kind: 'failed',
          id: runningId,
          title: event.title,
          message: event.message,
        }),
      onClosed: () => void recover(),
    });

    return () => {
      active = false;
      clearTimeout(timer);
      close();
    };
  }, [runningId, attempt, queryClient]);
}
