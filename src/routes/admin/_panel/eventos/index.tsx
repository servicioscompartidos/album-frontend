import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { EventosPage } from '@/pages/eventos-page';

export const Route = createFileRoute('/admin/_panel/eventos/')({
  head: () => pageTitle('Eventos'),
  component: EventosPage,
});
