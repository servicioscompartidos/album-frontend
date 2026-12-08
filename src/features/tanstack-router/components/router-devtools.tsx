import { lazy, Suspense } from 'react';

// Devtools de TanStack Router: solo en desarrollo (no en las pruebas ni en el build).
const TanStackRouterDevtools =
  import.meta.env.PROD || import.meta.env.MODE === 'test'
    ? null
    : lazy(() =>
        import('@tanstack/react-router-devtools').then((m) => ({
          default: m.TanStackRouterDevtools,
        })),
      );

export function RouterDevtools() {
  if (!TanStackRouterDevtools) return null;
  return (
    <Suspense fallback={null}>
      <TanStackRouterDevtools position="bottom-right" />
    </Suspense>
  );
}
