import {
  createFileRoute,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router';

import { NotListedScreen, EventLoadErrorScreen } from '@/components/evento/event-entry-screens';
import { PhotoGone } from '@/components/evento/photo-gone';
import { PhotoShell } from '@/components/evento/photo-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiErrorInfo, getErrorStatus } from '@/features/axios/helpers/api-error.helper';
import { requireParticipantRegistration } from '@/features/tanstack-router/guards/require-participant.guard';
import { pageTitle } from '@/lib/page-title';
import { FotoPage } from '@/pages/foto-page';
import { photoDetailOptions } from '@/queries/photos/photos.queries';
import { participantKeys } from '@/queries/participants/participants.queries';
import { useParticipantStore } from '@/store/participant.store';

// El detalle de una foto (también es el destino del QR de cada foto): pide el registro del teléfono
// y que la persona esté en la lista del evento de la foto (`GET /api/fotos/:id`).
export const Route = createFileRoute('/f/$photoId')({
  head: () => pageTitle('Foto'),
  beforeLoad: ({ location }) => requireParticipantRegistration(location.href),
  loader: async ({ context, params, location }) => {
    try {
      await context.queryClient.ensureQueryData(photoDetailOptions(params.photoId));
    } catch (error) {
      if (getErrorStatus(error) === 401) {
        useParticipantStore.getState().clear();
        context.queryClient.removeQueries({ queryKey: participantKeys.all });
        throw redirect({ to: '/', search: { redirect: location.href }, replace: true });
      }
      throw error;
    }
  },
  pendingMs: 150,
  pendingComponent: PhotoSkeleton,
  errorComponent: PhotoError,
  component: RouteComponent,
});

function RouteComponent() {
  const { photoId } = Route.useParams();
  return <FotoPage photoId={photoId} />;
}

function PhotoSkeleton() {
  return (
    <PhotoShell slug={null}>
      <div role="status" aria-label="Cargando la foto" className="flex flex-col gap-3 p-4">
        <Skeleton className="h-[50svh] w-full bg-white/10" />
        <Skeleton className="h-4 w-48 bg-white/10" />
      </div>
    </PhotoShell>
  );
}

/** `404` (no existe u oculta), `403` (no está en la lista de ese evento) y el resto (con "Reintentar"). */
function PhotoError({ error, reset }: ErrorComponentProps) {
  const { photoId } = Route.useParams();
  const router = useRouter();
  const info = getApiErrorInfo(error);
  if (info.status === 403) {
    return <NotListedScreen redirectTo={`/f/${photoId}`} message={info.message} />;
  }
  if (info.status === 404) {
    return (
      <PhotoShell slug={null}>
        <PhotoGone slug={null} />
      </PhotoShell>
    );
  }
  return (
    <EventLoadErrorScreen
      title="No pudimos cargar la foto"
      message={info.message}
      onRetry={() => {
        reset();
        void router.invalidate();
      }}
    />
  );
}
