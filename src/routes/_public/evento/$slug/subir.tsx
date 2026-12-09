import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/_public/evento/$slug/subir')({
  head: () => pageTitle('Subir fotos'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Subir fotos">Evento: {params.slug}</ComingSoon>;
}
