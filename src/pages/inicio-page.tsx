import { useQueryClient } from '@tanstack/react-query';
import { Images } from 'lucide-react';

import { LogoUnoBadge } from '@/components/brand/logo-uno';
import { GlassCard } from '@/components/registro/glass-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { firstName } from '@/lib/identidad';
import { participantKeys } from '@/queries/participants/participants.queries';
import { useParticipantStore } from '@/store/participant.store';

/**
 * `/` con el teléfono registrado: el listado de álbumes, en una tarjeta de vidrio sobre el mismo
 * fondo que el registro (`SkyLayout`, en la ruta). Sin la animación de entrada del registro: al
 * registrarse, el fondo sigue montado y la tarjeta solo cambia de contenido.
 * Por ahora siempre vacío (sin llamada a la API): los eventos llegan en la feature 2.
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
    <GlassCard className="motion-safe:animate-in motion-safe:fade-in">
      <header className="flex flex-col items-center gap-1 text-center">
        <LogoUnoBadge className="mb-4" />
        <p className="text-xs tracking-[0.28em] text-white/85 uppercase">
          Hola, {firstName(participante?.name ?? '')}
        </p>
        <h1 className="text-3xl font-bold">Álbumes</h1>
      </header>

      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/40 bg-white/10 px-6 py-8 text-center">
        <Images aria-hidden="true" className="size-8 text-white/85" />
        <p className="max-w-xs text-sm leading-relaxed text-white/90">
          Todavía no hay álbumes. Cuando haya un evento, aparece acá.
        </p>
      </div>

      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={changePerson}
        className="mx-auto flex font-normal text-white/85 hover:text-white"
      >
        ¿No sos vos? Cambiar de persona
      </Button>
    </GlassCard>
  );
}

/** Mientras `/` valida el registro guardado (`GET /api/participantes/me`). */
export function InicioSkeleton() {
  return (
    <GlassCard role="status" aria-label="Cargando">
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="mb-4 size-20 rounded-2xl bg-white/20" />
        <Skeleton className="h-3 w-24 bg-white/20" />
        <Skeleton className="h-8 w-40 bg-white/20" />
      </div>
      <Skeleton className="h-36 w-full rounded-xl bg-white/20" />
    </GlassCard>
  );
}
