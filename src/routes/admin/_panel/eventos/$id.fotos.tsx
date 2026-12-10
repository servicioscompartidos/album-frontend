import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { ModeracionPage } from '@/pages/moderacion-page';
import { moderacionSearchSchema } from '@/schemas/photos/photos.schema';

// El filtro (`estado`: todas, visibles u ocultas) vive en la URL.
export const Route = createFileRoute('/admin/_panel/eventos/$id/fotos')({
  validateSearch: moderacionSearchSchema,
  head: () => pageTitle('Moderación de fotos'),
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <ModeracionPage eventoId={id} />;
}
