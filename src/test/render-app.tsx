import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';

import { FALLBACK_RUNTIME_CONFIG, type RuntimeConfig } from '@/config/runtime-config';
import { RuntimeConfigContext } from '@/config/runtime-config-context';
import { createQueryClient } from '@/features/tanstack-query/query-client';
import { createAppRouter } from '@/features/tanstack-router/router';

/** Renderiza la app completa (el mismo árbol que main.tsx) en una ruta dada. */
export function renderApp(path: string, config: RuntimeConfig = FALLBACK_RUNTIME_CONFIG) {
  const queryClient = createQueryClient();
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter({ queryClient, history });
  const result = render(
    <RuntimeConfigContext.Provider value={config}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </RuntimeConfigContext.Provider>,
  );
  return { ...result, router, queryClient };
}
