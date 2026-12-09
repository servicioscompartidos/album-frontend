import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { resetAuthMock } from '@/mocks/handlers/auth.handlers';
import { resetContactsMock } from '@/mocks/handlers/contacts.handlers';
import { resetParticipantsMock } from '@/mocks/handlers/participants.handlers';
import { server } from '@/mocks/node';
import { useAuthStore } from '@/store/auth.store';
import { useContactImportStore } from '@/store/contact-import.store';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';
import { useParticipantStore } from '@/store/participant.store';

// jsdom no implementa scrollTo (lo llama la restauración del scroll del router).
window.scrollTo = () => {};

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
  useContactImportStore.getState().reset();
  useAuthStore.setState({ admin: null });
  useModalUnauthorizedStore.setState({ isOpen: false });
  useParticipantStore.setState({ token: null, participante: null });
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => server.close());
