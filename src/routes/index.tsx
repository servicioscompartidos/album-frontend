import { createFileRoute, redirect } from '@tanstack/react-router';

// Pendiente (ver docs/project-context.md, "Decisiones pendientes"): qué va en la raíz.
// Por ahora redirige al panel de eventos.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/admin/eventos', replace: true });
  },
});
