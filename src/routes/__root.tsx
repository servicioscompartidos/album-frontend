import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, HeadContent, Outlet } from '@tanstack/react-router';

import { QueryDevtools } from '@/components/dev/query-devtools';
import { EnvBannerFrame } from '@/components/layout/env-banner';
import { NotFoundPage } from '@/components/not-found-page';
import { RouteErrorFallback } from '@/components/route-error';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({ meta: [{ title: 'Álbum UNO' }] }),
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: RouteErrorFallback,
});

function RootComponent() {
  return (
    <>
      <HeadContent />
      <TooltipProvider>
        <EnvBannerFrame>
          <Outlet />
        </EnvBannerFrame>
      </TooltipProvider>
      <Toaster position="top-center" richColors closeButton />
      <QueryDevtools />
    </>
  );
}
