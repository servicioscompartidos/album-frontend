import type { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';

import { NotFoundPage } from '@/features/tanstack-router/components/not-found-page';
import { PendingPage } from '@/features/tanstack-router/components/pending-page';
import { RouteErrorFallback } from '@/features/tanstack-router/components/route-error';
import { routeTree } from '@/routeTree.gen';

export function createAppRouter(options: { queryClient: QueryClient; history?: RouterHistory }) {
  return createRouter({
    routeTree,
    history: options.history,
    context: { queryClient: options.queryClient },
    defaultPreload: 'intent',
    // Los datos los cachea TanStack Query: el router no guarda su propia copia.
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: PendingPage,
    defaultNotFoundComponent: NotFoundPage,
    defaultErrorComponent: RouteErrorFallback,
    scrollRestoration: true,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
