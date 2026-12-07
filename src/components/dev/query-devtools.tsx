import { lazy, Suspense } from 'react';

// Las devtools de TanStack Query se cargan solo en desarrollo: en el build de producción
// `import.meta.env.DEV` es false y el import dinámico se elimina.
const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((m) => ({ default: m.ReactQueryDevtools })),
    )
  : null;

export function QueryDevtools() {
  if (!ReactQueryDevtools) return null;
  return (
    <Suspense fallback={null}>
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </Suspense>
  );
}
