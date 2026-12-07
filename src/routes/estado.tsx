import { createFileRoute } from '@tanstack/react-router';

import { PublicLayout } from '@/components/layout/public-layout';
import { EstadoPage } from '@/features/estado/estado-page';
import { pageTitle } from '@/lib/page-title';

// Pública y fuera de todos los menús: diagnóstico de la conexión con la API.
export const Route = createFileRoute('/estado')({
  head: () => pageTitle('Estado del sistema'),
  component: () => (
    <PublicLayout>
      <EstadoPage />
    </PublicLayout>
  ),
});
