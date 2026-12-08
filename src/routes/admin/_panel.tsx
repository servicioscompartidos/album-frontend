import { createFileRoute, Outlet } from '@tanstack/react-router';

import { AdminLayout } from '@/components/layout/admin-layout';
import { requireAdminSession } from '@/features/tanstack-router/guards/require-admin.guard';

// Todo /admin/* (salvo /admin/login) pide la sesión del Admin.
export const Route = createFileRoute('/admin/_panel')({
  beforeLoad: ({ context, location }) => requireAdminSession(context.queryClient, location.href),
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});
