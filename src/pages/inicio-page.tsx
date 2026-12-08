import { useQueryClient } from '@tanstack/react-query';
import { Images } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { firstName } from '@/lib/identidad';
import { participantKeys } from '@/queries/participants/participants.queries';
import { useParticipantStore } from '@/store/participant.store';

/**
 * `/` con el teléfono registrado: el listado de álbumes. Por ahora siempre vacío (sin llamada
 * a la API): los eventos llegan en la feature 2.
 */
export function InicioPage() {
  const participante = useParticipantStore((state) => state.participante);
  const clear = useParticipantStore((state) => state.clear);
  const queryClient = useQueryClient();

  // "¿No sos vos?": borra el registro del teléfono y `/` vuelve a mostrar el formulario.
  const changePerson = () => {
    queryClient.removeQueries({ queryKey: participantKeys.all });
    clear();
  };

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs tracking-[0.28em] text-secondary uppercase">
          Hola, {firstName(participante?.name ?? '')}
        </p>
        <h1 className="text-[28px] leading-tight font-black tracking-wide text-brand uppercase md:text-4xl">
          Álbumes
        </h1>
      </header>

      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
        <Images aria-hidden="true" className="size-8 text-secondary" />
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Todavía no hay álbumes. Cuando haya un evento, aparece acá.
        </p>
      </div>

      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={changePerson}
        className="self-center font-normal text-muted-foreground"
      >
        ¿No sos vos? Cambiar de persona
      </Button>
    </section>
  );
}

/** Mientras `/` valida el registro guardado (`GET /api/participantes/me`). */
export function InicioSkeleton() {
  return (
    <section role="status" aria-label="Cargando" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-40" />
      </div>
      <Skeleton className="h-36 w-full rounded-xl" />
    </section>
  );
}
