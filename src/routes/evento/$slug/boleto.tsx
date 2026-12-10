import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { EventoBoletoPage } from '@/pages/evento-boleto-page';

export const Route = createFileRoute('/evento/$slug/boleto')({
  head: () => pageTitle('Boleto'),
  component: RouteComponent,
});

function RouteComponent() {
  const { slug } = Route.useParams();
  return <EventoBoletoPage slug={slug} />;
}
