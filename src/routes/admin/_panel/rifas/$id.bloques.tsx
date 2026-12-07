import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/admin/_panel/rifas/$id/bloques')({
  head: () => pageTitle('Rifa: inventario y bloques'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Rifa: inventario y bloques">Rifa: {params.id}</ComingSoon>;
}
