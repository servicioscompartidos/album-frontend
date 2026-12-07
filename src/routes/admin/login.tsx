import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { LogoPlaceholder } from '@/components/layout/logo-placeholder';
import { pageTitle } from '@/lib/page-title';

// Fuera del layout de admin: es la puerta de entrada (se implementa en la fase de autenticación).
export const Route = createFileRoute('/admin/login')({
  head: () => pageTitle('Ingresar'),
  component: () => (
    <main className="flex min-h-[calc(100svh-var(--env-banner-h))] flex-col items-center justify-center gap-8 bg-brand px-6 py-10 text-brand-foreground">
      <LogoPlaceholder />
      <ComingSoon title="Ingresar" className="items-center text-center" />
    </main>
  ),
});
