import { createFileRoute, Outlet } from '@tanstack/react-router';

import { requireParticipantRegistration } from '@/features/tanstack-router/guards/require-participant.guard';

// /e/$slug y todas sus páginas piden el registro del teléfono (si no, van a `/?redirect=…`).
export const Route = createFileRoute('/_public/e/$slug')({
  beforeLoad: ({ location }) => requireParticipantRegistration(location.href),
  component: Outlet,
});
