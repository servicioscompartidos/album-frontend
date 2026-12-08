import { lazy, Suspense } from 'react';

// Las devtools de TanStack Query se cargan solo en desarrollo (y no en las pruebas): en el build
// de producción `import.meta.env.PROD` es true y el import dinámico se elimina.
const ReactQueryDevtools =
  import.meta.env.PROD || import.meta.env.MODE === 'test'
    ? null
    : lazy(() =>
        import('@tanstack/react-query-devtools').then((m) => ({ default: m.ReactQueryDevtools })),
      );

export function QueryDevtools() {
  if (!ReactQueryDevtools) return null;
  return (
    <Suspense fallback={null}>
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </Suspense>
  );
}
