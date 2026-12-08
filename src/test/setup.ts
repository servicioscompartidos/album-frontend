import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { resetAuthMock } from '@/mocks/handlers/auth.handlers';
import { server } from '@/mocks/node';
import { useAuthStore } from '@/store/auth.store';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';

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
  useAuthStore.setState({ admin: null });
  useModalUnauthorizedStore.setState({ isOpen: false });
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => server.close());
