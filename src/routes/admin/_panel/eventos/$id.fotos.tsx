import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/admin/_panel/eventos/$id/fotos')({
  head: () => pageTitle('Moderación de fotos'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Moderación de fotos">Evento: {params.id}</ComingSoon>;
}
