import { create } from 'zustand';

import type { StreamStatus } from '@/features/sse/fetch-event-stream';

/** Estado de la conexión en vivo: lo del stream y `detenido` (403/404/401: ya no se reconecta). */
export type LiveStatus = StreamStatus | 'detenido';

interface AlbumLiveState {
  /** ¿La persona está arriba de todo en la grilla? Decide si una foto nueva entra o va a la píldora. */
  atTop: boolean;
  /** Fotos nuevas retenidas por evento (la grilla no las muestra hasta tocar la píldora). */
  pendingBySlug: Record<string, string[]>;
  statusBySlug: Record<string, LiveStatus>;
  /** Fotos que el canal avisó como ocultas o eliminadas: el detalle abierto pasa a "ya no está disponible". */
  /** El detalle se abrió desde la grilla: "← Álbum" vuelve atrás y la grilla queda donde estaba. */
  fromAlbum: boolean;
  setFromAlbum: (fromAlbum: boolean) => void;
  goneIds: string[];
  markGone: (id: string) => void;
  unmarkGone: (id: string) => void;
  setAtTop: (atTop: boolean) => void;
  addPending: (slug: string, id: string) => void;
  removePending: (slug: string, id: string) => void;
  clearPending: (slug: string) => void;
  setStatus: (slug: string, status: LiveStatus) => void;
}

const EMPTY: string[] = [];

export const useAlbumLiveStore = create<AlbumLiveState>()((set) => ({
  atTop: true,
  pendingBySlug: {},
  statusBySlug: {},
  fromAlbum: false,
  setFromAlbum: (fromAlbum) => set({ fromAlbum }),
  goneIds: [],
  markGone: (id) =>
    set((state) => (state.goneIds.includes(id) ? state : { goneIds: [...state.goneIds, id] })),
  unmarkGone: (id) =>
    set((state) =>
      state.goneIds.includes(id) ? { goneIds: state.goneIds.filter((item) => item !== id) } : state,
    ),
  setAtTop: (atTop) => set((state) => (state.atTop === atTop ? state : { atTop })),
  addPending: (slug, id) =>
    set((state) => {
      const current = state.pendingBySlug[slug] ?? EMPTY;
      if (current.includes(id)) return state;
      return { pendingBySlug: { ...state.pendingBySlug, [slug]: [...current, id] } };
    }),
  removePending: (slug, id) =>
    set((state) => {
      const current = state.pendingBySlug[slug];
      if (!current?.includes(id)) return state;
      return {
        pendingBySlug: { ...state.pendingBySlug, [slug]: current.filter((item) => item !== id) },
      };
    }),
  clearPending: (slug) =>
    set((state) =>
      state.pendingBySlug[slug]?.length
        ? { pendingBySlug: { ...state.pendingBySlug, [slug]: [] } }
        : state,
    ),
  setStatus: (slug, status) =>
    set((state) =>
      state.statusBySlug[slug] === status
        ? state
        : { statusBySlug: { ...state.statusBySlug, [slug]: status } },
    ),
}));

export function selectPending(slug: string) {
  return (state: AlbumLiveState): string[] => state.pendingBySlug[slug] ?? EMPTY;
}

export function selectLiveStatus(slug: string) {
  return (state: AlbumLiveState): LiveStatus => state.statusBySlug[slug] ?? 'conectando';
}
