import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';

import { createQueryClient } from '@/api/query-client';
import { App } from '@/app';
import { FALLBACK_RUNTIME_CONFIG, type RuntimeConfig } from '@/config/runtime-config';
import { createAppRouter } from '@/router';

/** Renderiza la app completa (router + query + config) en una ruta dada. */
export function renderApp(path: string, config: RuntimeConfig = FALLBACK_RUNTIME_CONFIG) {
  const queryClient = createQueryClient();
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter({ queryClient, history });
  const result = render(<App config={config} queryClient={queryClient} router={router} />);
  return { ...result, router, queryClient };
}
