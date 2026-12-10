import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { EventoAlbumPage } from '@/pages/evento-album-page';

export const Route = createFileRoute('/evento/$slug/album')({
  head: () => pageTitle('Álbum'),
  component: RouteComponent,
});

function RouteComponent() {
  const { slug } = Route.useParams();
  return <EventoAlbumPage slug={slug} />;
}
