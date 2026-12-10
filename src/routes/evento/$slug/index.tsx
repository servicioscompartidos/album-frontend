import { createFileRoute, redirect } from '@tanstack/react-router';

// /evento/$slug es la entrada del QR: lleva al álbum. `replace` para que el botón atrás del
// teléfono no vuelva a esta redirección. La lista del evento la valida el layout (route.tsx).
export const Route = createFileRoute('/evento/$slug/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/evento/$slug/album', params: { slug: params.slug }, replace: true });
  },
});
