import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';

import type { RuntimeConfig } from '@/config/runtime-config';
import { RuntimeConfigContext } from '@/config/runtime-config-context';
import type { AppRouter } from '@/router';

export function App({
  config,
  queryClient,
  router,
}: {
  config: RuntimeConfig;
  queryClient: QueryClient;
  router: AppRouter;
}) {
  return (
    <RuntimeConfigContext.Provider value={config}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </RuntimeConfigContext.Provider>
  );
}
