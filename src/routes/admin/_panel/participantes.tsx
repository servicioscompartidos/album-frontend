import { createFileRoute } from '@tanstack/react-router';

import { pageTitle } from '@/lib/page-title';
import { ParticipantesPage } from '@/pages/participantes-page';
import { participantesSearchSchema } from '@/schemas/participants/event-participants.schema';

// El evento (`evento`), la búsqueda (`buscar`), el filtro (`estado`) y la página (`pagina`) viven en la URL.
export const Route = createFileRoute('/admin/_panel/participantes')({
  validateSearch: participantesSearchSchema,
  head: () => pageTitle('Participantes'),
  component: ParticipantesPage,
});
