import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { resetAuthMock } from '@/mocks/handlers/auth.handlers';
import { resetContactsMock } from '@/mocks/handlers/contacts.handlers';
import { resetEventsMock } from '@/mocks/handlers/events.handlers';
import { resetParticipantsMock } from '@/mocks/handlers/participants.handlers';
import { server } from '@/mocks/node';
import { useAuthStore } from '@/store/auth.store';
import { useContactImportStore } from '@/store/contact-import.store';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';
import { useParticipantStore } from '@/store/participant.store';

// Cada pantalla carga su ruta con import() dinámico (code splitting): la primera vez transforma
// el módulo y, con la máquina ocupada, supera el 1 s por defecto de `findBy*`/`waitFor`.
configure({ asyncUtilTimeout: 3000 });

// jsdom no implementa scrollTo (lo llama la restauración del scroll del router).
window.scrollTo = () => {};

// jsdom no implementa createObjectURL (el QR del evento se muestra con él).
if (!URL.createObjectURL) {
  URL.createObjectURL = () => 'blob:mock-qr';
  URL.revokeObjectURL = () => {};
}

// jsdom no implementa matchMedia (lo usa el Sidebar para detectar móvil): se simula escritorio.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetAuthMock();
  resetParticipantsMock();
  resetContactsMock();
  resetEventsMock();
  useContactImportStore.getState().reset();
  useAuthStore.setState({ admin: null });
  useModalUnauthorizedStore.setState({ isOpen: false });
  useParticipantStore.setState({ token: null, participante: null });
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => server.close());
