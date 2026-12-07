import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { RotateCw } from 'lucide-react';

import { isApiClientError } from '@/api/client';
import { Button } from '@/components/ui/button';

/** Error boundary de las rutas: mensaje claro y un botón para reintentar. */
export function RouteErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const title = isApiClientError(error) ? error.title : 'Algo salió mal';
  const message = isApiClientError(error)
    ? error.message
    : 'No pudimos mostrar esta pantalla. Intenta de nuevo y, si se repite, avisa al equipo.';

  return (
    <main
      role="alert"
      className="flex min-h-[calc(100svh-var(--env-banner-h))] flex-col items-center justify-center gap-4 px-6 py-10 text-center"
    >
      <h1 className="text-2xl font-black tracking-wide text-brand uppercase">{title}</h1>
      <p className="max-w-md text-muted-foreground">{message}</p>
      <Button
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        <RotateCw />
        Reintentar
      </Button>
    </main>
  );
}
