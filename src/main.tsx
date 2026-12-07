import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createQueryClient } from '@/api/query-client';
import { App } from '@/app';
import { loadRuntimeConfig } from '@/config/runtime-config';
import { createAppRouter } from '@/router';
import './index.css';

/** MSW solo en desarrollo y con VITE_USE_MOCKS=true; en el build esta rama se elimina. */
async function enableMocking(): Promise<void> {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
    const { startMockWorker } = await import('@/mocks/browser');
    await startMockWorker();
  }
}

async function bootstrap(): Promise<void> {
  await enableMocking();
  const config = await loadRuntimeConfig();
  const queryClient = createQueryClient();
  const router = createAppRouter({ queryClient });

  const rootElement = document.getElementById('root');
  if (!rootElement) throw new Error('Falta el elemento #root en index.html');

  createRoot(rootElement).render(
    <StrictMode>
      <App config={config} queryClient={queryClient} router={router} />
    </StrictMode>,
  );
}

void bootstrap();
