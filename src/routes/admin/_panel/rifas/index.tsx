import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/admin/_panel/rifas/')({
  head: () => pageTitle('Rifas'),
  component: () => <ComingSoon title="Rifas" />,
});
