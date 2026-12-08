import { createFileRoute, redirect } from '@tanstack/react-router';

import { getCurrentAdminSession } from '@/features/tanstack-router/guards/require-admin.guard';
import { pageTitle } from '@/lib/page-title';
import { resolveLoginRedirect } from '@/lib/login-redirect';
import { AdminLoginPage } from '@/pages/admin-login-page';
import { loginSearchSchema } from '@/schemas/auth/auth.schema';

// Fuera del layout del panel: es la puerta de entrada. Si ya hay sesión, salta el formulario.
export const Route = createFileRoute('/admin/login')({
  validateSearch: loginSearchSchema,
  head: () => pageTitle('Ingresar'),
  beforeLoad: async ({ context, search }) => {
    const session = await getCurrentAdminSession(context.queryClient);
    if (session) throw redirect({ href: resolveLoginRedirect(search.redirect), replace: true });
  },
  component: AdminLoginPage,
});
