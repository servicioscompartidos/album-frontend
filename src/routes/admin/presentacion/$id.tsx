import { createFileRoute } from '@tanstack/react-router';

import { requireAdminSession } from '@/features/tanstack-router/guards/require-admin.guard';
import { pageTitle } from '@/lib/page-title';
import { PresentationPage } from '@/pages/presentation-page';

// Fuera de `_panel`: a pantalla completa, sin el sidebar. Pide la sesión del Admin; se abre en una
// pestaña nueva para llevarla al proyector.
export const Route = createFileRoute('/admin/presentacion/$id')({
  beforeLoad: ({ context, location }) => requireAdminSession(context.queryClient, location.href),
  head: () => pageTitle('Presentación'),
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <PresentationPage source={{ kind: 'admin', eventoId: id }} />;
}
