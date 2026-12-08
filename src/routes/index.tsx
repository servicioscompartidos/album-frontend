import { createFileRoute } from '@tanstack/react-router';

import { PublicLayout } from '@/components/layout/public-layout';
import { validateParticipantRegistration } from '@/features/tanstack-router/guards/require-participant.guard';
import { pageTitle } from '@/lib/page-title';
import { InicioPage, InicioSkeleton } from '@/pages/inicio-page';
import { RegistroPage } from '@/pages/registro-page';
import { registroSearchSchema } from '@/schemas/participants/participants.schema';
import { useParticipantStore } from '@/store/participant.store';

// La raíz del sitio: sin registro en el teléfono, el formulario; con registro, el listado de
// álbumes. El Admin entra directo por /admin/login (sin link desde acá).
export const Route = createFileRoute('/')({
  validateSearch: registroSearchSchema,
  head: () => pageTitle('Inicio'),
  // Con un registro guardado, pregunta si el token sigue valiendo (un 401 lo borra).
  loader: ({ context }) => validateParticipantRegistration(context.queryClient),
  pendingComponent: () => (
    <PublicLayout>
      <InicioSkeleton />
    </PublicLayout>
  ),
  component: RouteComponent,
});

function RouteComponent() {
  const registered = useParticipantStore((state) => Boolean(state.token && state.participante));
  if (!registered) return <RegistroPage />;
  return (
    <PublicLayout>
      <InicioPage />
    </PublicLayout>
  );
}
