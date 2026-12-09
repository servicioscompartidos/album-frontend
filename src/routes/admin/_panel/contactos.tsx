import { createFileRoute, redirect } from '@tanstack/react-router';

import { participantesSearchSchema } from '@/schemas/participants/event-participants.schema';

// Ruta vieja: la pantalla pasó a `/admin/participantes`. Se conserva la búsqueda.
export const Route = createFileRoute('/admin/_panel/contactos')({
  validateSearch: participantesSearchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/admin/participantes', search, replace: true });
  },
});
