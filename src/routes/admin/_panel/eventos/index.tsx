import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/admin/_panel/eventos/')({
  head: () => pageTitle('Eventos'),
  component: () => <ComingSoon title="Eventos" />,
});
