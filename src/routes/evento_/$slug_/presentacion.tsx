import { useEffect } from 'react';
import {
  createFileRoute,
  redirect,
  useLocation,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router';

import {
  EventLoadErrorScreen,
  EventUnavailableScreen,
  NotListedScreen,
} from '@/components/evento/event-entry-screens';
import { getApiErrorInfo, getErrorStatus } from '@/features/axios/helpers/api-error.helper';
import { requireParticipantRegistration } from '@/features/tanstack-router/guards/require-participant.guard';
import { pageTitle } from '@/lib/page-title';
import { PresentationPage } from '@/pages/presentation-page';
import { myEventOptions, participantKeys } from '@/queries/participants/participants.queries';
import { useParticipantStore } from '@/store/participant.store';

// A pantalla completa: fuera del layout del evento (sin su cabecera), pero con los mismos guardas
// que el álbum (registro del teléfono, estar en la lista, y sus pantallas 403 y 404).
export const Route = createFileRoute('/evento_/$slug_/presentacion')({
  beforeLoad: ({ location }) => requireParticipantRegistration(location.href),
  loader: async ({ context, params, location }) => {
    try {
      await context.queryClient.ensureQueryData(myEventOptions(params.slug));
    } catch (error) {
      if (getErrorStatus(error) === 401) {
        useParticipantStore.getState().clear();
        context.queryClient.removeQueries({ queryKey: participantKeys.all });
        throw redirect({ to: '/', search: { redirect: location.href }, replace: true });
      }
      throw error;
    }
  },
  head: () => pageTitle('Presentación'),
  errorComponent: PresentationEntryError,
  component: RouteComponent,
});

function RouteComponent() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const href = useLocation({ select: (location) => location.href });
  const registered = useParticipantStore((state) => Boolean(state.token));

  // Un 401 del canal en vivo borra el registro: se vuelve al registro y, al registrarse, acá.
  useEffect(() => {
    if (!registered && href.startsWith('/evento/')) {
      void navigate({ to: '/', search: { redirect: href }, replace: true });
    }
  }, [registered, href, navigate]);

  return <PresentationPage source={{ kind: 'participante', slug }} />;
}

function PresentationEntryError({ error, reset }: ErrorComponentProps) {
  const { slug } = Route.useParams();
  const router = useRouter();
  const retry = () => {
    reset();
    void router.invalidate();
  };
  const info = getApiErrorInfo(error);
  if (info.status === 403) return <NotListedScreen slug={slug} message={info.message} />;
  if (info.status === 404) return <EventUnavailableScreen />;
  return <EventLoadErrorScreen title={info.title} message={info.message} onRetry={retry} />;
}
