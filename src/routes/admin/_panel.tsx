import { createFileRoute, Outlet } from '@tanstack/react-router';

import { AdminLayout } from '@/components/layout/admin-layout';

// Desde la fase de autenticación, un 401 en estas rutas manda a /admin/login.
export const Route = createFileRoute('/admin/_panel')({
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});
