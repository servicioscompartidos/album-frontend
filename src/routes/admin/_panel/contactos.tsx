import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/admin/_panel/contactos')({
  head: () => pageTitle('Contactos'),
  component: () => <ComingSoon title="Contactos" />,
});
