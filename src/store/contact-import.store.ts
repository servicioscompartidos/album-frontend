import { create } from 'zustand';

import type { ImportAviso, Importacion } from '@/types/contacts/contacts.type';

/**
 * Importación de contactos en curso. Vive en memoria (sin `persist`): el diálogo se puede cerrar
 * mientras el servidor procesa, y al volver a abrirlo se reengancha con este estado.
 */
export type ImportPhase =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'uploading'; percent: number }
  | { kind: 'running'; id: string; procesadas: number; total: number }
  | {
      kind: 'done';
      id: string;
      message: string;
      importacion: Importacion;
      warnings: ImportAviso[];
    }
  | { kind: 'failed'; id: string; title: string; message: string }
  | { kind: 'gone'; message: string }
  | { kind: 'error'; title: string; message: string };

interface ContactImportState {
  phase: ImportPhase;
  setPhase: (phase: ImportPhase) => void;
  reset: () => void;
}

export const useContactImportStore = create<ContactImportState>()((set) => ({
  phase: { kind: 'idle' },
  setPhase: (phase) => set({ phase }),
  reset: () => set({ phase: { kind: 'idle' } }),
}));

/** ¿Hay una importación en marcha (leyendo, subiendo o procesando)? */
export function isImportBusy(phase: ImportPhase): boolean {
  return phase.kind === 'reading' || phase.kind === 'uploading' || phase.kind === 'running';
}

/** Porcentaje 0–100 de una importación procesando. */
export function runningPercent(phase: Extract<ImportPhase, { kind: 'running' }>): number {
  return phase.total > 0 ? Math.min(100, Math.floor((phase.procesadas / phase.total) * 100)) : 0;
}

/** Texto del botón "Importar" de la pantalla: sigue el avance aunque el diálogo esté cerrado. */
export function importButtonLabel(phase: ImportPhase): string {
  switch (phase.kind) {
    case 'reading':
      return 'Leyendo…';
    case 'uploading':
      return `Subiendo… ${phase.percent} %`;
    case 'running':
      return phase.total > 0 ? `Importando… ${runningPercent(phase)} %` : 'Importando…';
    default:
      return 'Importar';
  }
}
