import { createFileRoute } from '@tanstack/react-router';

import { ComingSoon } from '@/components/coming-soon';
import { requireParticipantRegistration } from '@/features/tanstack-router/guards/require-participant.guard';
import { pageTitle } from '@/lib/page-title';

export const Route = createFileRoute('/_public/f/$photoId')({
  head: () => pageTitle('Foto'),
  // La foto de un QR también pide el registro del teléfono.
  beforeLoad: ({ location }) => requireParticipantRegistration(location.href),
  component: RouteComponent,
});

function RouteComponent() {
  const params = Route.useParams();
  return <ComingSoon title="Foto">Foto: {params.photoId}</ComingSoon>;
}
