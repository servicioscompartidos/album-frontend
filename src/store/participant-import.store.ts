import { create } from 'zustand';

import type { ImportAviso, Importacion } from '@/types/participants/event-participants.type';

/**
 * Importación de participantes en curso (una a la vez en todo el servidor). Vive en memoria (sin
 * `persist`): el diálogo se puede cerrar mientras el servidor procesa, y al volver a abrirlo se
 * reengancha con este estado. Cada fase con una importación del servidor lleva el `eventoId` al que
 * pertenece (`null` si todavía no se sabe: el 409 de otra pestaña no siempre lo trae).
 */
export type ImportPhase =
  | { kind: 'idle' }
  | { kind: 'reading'; eventoId: string }
  | { kind: 'uploading'; eventoId: string; percent: number }
  | { kind: 'running'; id: string; eventoId: string | null; procesadas: number; total: number }
  | {
      kind: 'done';
      id: string;
      eventoId: string | null;
      message: string;
      importacion: Importacion;
      warnings: ImportAviso[];
    }
  | { kind: 'failed'; id: string; eventoId: string | null; title: string; message: string }
  | { kind: 'gone'; message: string }
  | { kind: 'error'; title: string; message: string };

interface ParticipantImportState {
  phase: ImportPhase;
  setPhase: (phase: ImportPhase) => void;
  reset: () => void;
}

export const useParticipantImportStore = create<ParticipantImportState>()((set) => ({
  phase: { kind: 'idle' },
  setPhase: (phase) => set({ phase }),
  reset: () => set({ phase: { kind: 'idle' } }),
}));

/** ¿Hay una importación en marcha (leyendo, subiendo o procesando)? */
export function isImportBusy(phase: ImportPhase): boolean {
  return phase.kind === 'reading' || phase.kind === 'uploading' || phase.kind === 'running';
}

/** Evento al que pertenece la fase (si ya se sabe). */
export function phaseEventId(phase: ImportPhase): string | null {
  switch (phase.kind) {
    case 'reading':
    case 'uploading':
    case 'running':
    case 'done':
    case 'failed':
      return phase.eventoId;
    default:
      return null;
  }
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
