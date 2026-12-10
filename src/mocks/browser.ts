import { setupWorker } from 'msw/browser';

import { handlers } from '@/mocks/handlers';
import { seedAlbum } from '@/mocks/handlers/photos.handlers';
import { TODAY_EVENT_SLUG } from '@/mocks/handlers/participants.handlers';

/**
 * Arranca MSW en el navegador. Solo lo importa main.tsx con VITE_USE_MOCKS=true en desarrollo;
 * el script del worker (/mockServiceWorker.js) lo sirve el plugin `msw/vite` solo en `vite dev`.
 */
export async function startMockWorker(): Promise<void> {
  // Un álbum con varias páginas para ver la grilla y el scroll infinito en desarrollo.
  seedAlbum(TODAY_EVENT_SLUG, 75);
  const worker = setupWorker(...handlers);
  await worker.start({ onUnhandledFrame: 'bypass', quiet: false });
  console.info('[msw] Mocks activos (VITE_USE_MOCKS=true)');
}
