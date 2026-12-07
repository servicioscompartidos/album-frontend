import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/_sorteo/sorteo/$rifaId')({
  head: () => pageTitle('Sorteo'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Sorteo">Rifa: {params.rifaId}</ComingSoon>;
}
