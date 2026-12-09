import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { ContactosPage } from '@/pages/contactos-page';
import { contactosSearchSchema } from '@/schemas/contacts/contacts.schema';

// La búsqueda (`buscar`), el filtro (`estado`) y la página (`pagina`) viven en la URL.
export const Route = createFileRoute('/admin/_panel/contactos')({
  validateSearch: contactosSearchSchema,
  head: () => pageTitle('Contactos'),
  component: ContactosPage,
});
