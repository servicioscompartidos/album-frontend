import { createFileRoute, Outlet } from '@tanstack/react-router';

import { SorteoLayout } from '@/components/layout/sorteo-layout';

export const Route = createFileRoute('/_sorteo')({
  component: () => (
    <SorteoLayout>
      <div className="flex flex-1 items-center justify-center p-6 md:p-12">
        <Outlet />
      </div>
    </SorteoLayout>
  ),
});
