/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" activa los mocks de MSW (solo en desarrollo). */
  readonly VITE_USE_MOCKS?: string;
}
