import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Participante } from '@/types/participants/participants.type';

/** Clave de `localStorage` donde queda el registro del teléfono. */
export const PARTICIPANT_STORAGE_KEY = 'album-participante';

interface ParticipantRegistration {
  token: string;
  participante: Participante;
}

interface ParticipantState {
  /**
   * Token de dispositivo del participante (viaja en `X-Device-Token`). Es del teléfono, no de
   * un evento: con el mismo token entra a todos. Solo vive acá (nunca en la URL ni en los logs).
   */
  token: string | null;
  participante: Participante | null;
  setRegistration: (registration: ParticipantRegistration) => void;
  /** Borra el registro del teléfono (token vencido o "Cambiar de persona"). */
  clear: () => void;
}

export const useParticipantStore = create<ParticipantState>()(
  persist(
    (set) => ({
      token: null,
      participante: null,
      setRegistration: ({ token, participante }) => set({ token, participante }),
      clear: () => set({ token: null, participante: null }),
    }),
    {
      name: PARTICIPANT_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ token, participante }) => ({ token, participante }),
    },
  ),
);

/** ¿Este teléfono tiene un registro guardado? (para los `beforeLoad`). */
export function hasParticipantRegistration(): boolean {
  return Boolean(useParticipantStore.getState().token);
}
