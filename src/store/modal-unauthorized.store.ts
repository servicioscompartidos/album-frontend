import { create } from 'zustand';

export const SESSION_EXPIRED_TITLE = 'Sesión expirada';
export const SESSION_EXPIRED_MESSAGE = 'Tu sesión terminó. Iniciá sesión nuevamente.';

interface ModalUnauthorizedState {
  isOpen: boolean;
  title: string;
  message: string;
  /** Abre el modal "Sesión expirada" (con el `title` y `message` del 401, si los hay). */
  openModalUnauthorized: (content?: { title?: string; message?: string }) => void;
  closeModalUnauthorized: () => void;
}

export const useModalUnauthorizedStore = create<ModalUnauthorizedState>()((set) => ({
  isOpen: false,
  title: SESSION_EXPIRED_TITLE,
  message: SESSION_EXPIRED_MESSAGE,
  openModalUnauthorized: (content) =>
    set({
      isOpen: true,
      title: content?.title || SESSION_EXPIRED_TITLE,
      message: content?.message || SESSION_EXPIRED_MESSAGE,
    }),
  closeModalUnauthorized: () => set({ isOpen: false }),
}));
