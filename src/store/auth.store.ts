import { create } from 'zustand';

import type { SessionAdmin } from '@/types/auth/auth.type';

interface AuthState {
  /** El Admin logueado. La fuente de verdad es la cookie (GET /api/auth/me): esto no se persiste. */
  admin: SessionAdmin | null;
  setAdmin: (admin: SessionAdmin) => void;
  clearAdmin: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  admin: null,
  setAdmin: (admin) => set({ admin }),
  clearAdmin: () => set({ admin: null }),
}));
