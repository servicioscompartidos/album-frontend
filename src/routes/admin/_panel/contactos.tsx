import { createFileRoute, redirect } from '@tanstack/react-router';

import { contactosSearchSchema } from '@/schemas/contacts/contacts.schema';

// Ruta vieja: la pantalla pasó a `/admin/participantes`. Se conserva la búsqueda.
export const Route = createFileRoute('/admin/_panel/contactos')({
  validateSearch: contactosSearchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/admin/participantes', search, replace: true });
  },
});
