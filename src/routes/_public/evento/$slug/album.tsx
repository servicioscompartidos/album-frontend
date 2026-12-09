import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/_public/evento/$slug/album')({
  head: () => pageTitle('Álbum'),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Álbum">Evento: {params.slug}</ComingSoon>;
}
