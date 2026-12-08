import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { loadRuntimeConfig } from '@/config/runtime-config';
import { RuntimeConfigContext } from '@/config/runtime-config-context';
import { createQueryClient } from '@/features/tanstack-query/query-client';
import { createAppRouter } from '@/features/tanstack-router/router';
import './index.css';

/** MSW solo en desarrollo y con VITE_USE_MOCKS=true; en el build esta rama se elimina. */
async function enableMocking(): Promise<void> {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
    const { startMockWorker } = await import('@/mocks/browser');
    await startMockWorker();
  }
}

/** Único entry de la app: ambiente (/config.json) → QueryClientProvider → RouterProvider. */
async function bootstrap(): Promise<void> {
  await enableMocking();
  const config = await loadRuntimeConfig();
  const queryClient = createQueryClient();
  const router = createAppRouter({ queryClient });

  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('Falta el elemento #root en index.html');

  createRoot(rootElement).render(
    <StrictMode>
      <RuntimeConfigContext.Provider value={config}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </RuntimeConfigContext.Provider>
    </StrictMode>,
  );
}

void bootstrap();
