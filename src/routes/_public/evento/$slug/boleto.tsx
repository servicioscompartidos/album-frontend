import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/_public/evento/$slug/boleto')({
  head: () => pageTitle('Boleto'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Boleto">Evento: {params.slug}</ComingSoon>;
}
