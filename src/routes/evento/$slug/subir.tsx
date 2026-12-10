import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { EventoSubirPage } from '@/pages/evento-subir-page';

export const Route = createFileRoute('/evento/$slug/subir')({
  head: () => pageTitle('Subir fotos'),
  component: RouteComponent,
});

function RouteComponent() {
  const { slug } = Route.useParams();
  return <EventoSubirPage slug={slug} />;
}
