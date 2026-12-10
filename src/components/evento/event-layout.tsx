import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { LogoUnoBadge } from '@/components/brand/logo-uno';
import { UploadPill } from '@/components/evento/upload-pill';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import { formatTicket } from '@/lib/ticket';
import type { EventoParticipante } from '@/types/participants/participants.type';

/**
 * Chip del boleto de la persona (`Boleto #012`), siempre a la vista en la cabecera del evento.
 * Es un enlace al boleto en grande, con área táctil de 44 px. Amarillo con texto azul UNO (nunca
 * texto blanco sobre amarillo).
 */
export function TicketChip({ slug, boleto }: { slug: string; boleto: number }) {
  return (
    <Link
      to="/evento/$slug/boleto"
      params={{ slug }}
      aria-label={`Boleto ${formatTicket(boleto)}`}
      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span>Boleto</span>
      <span className="font-black tabular-nums">{formatTicket(boleto)}</span>
    </Link>
  );
}

/**
 * Layout de todas las páginas del evento: cabecera azul UNO con el logo, el nombre y la fecha del
 * evento y, a la derecha, el chip del boleto. Mobile first: columna angosta que se ensancha en
 * tablet y escritorio.
 */
export function EventLayout({
  evento,
  children,
}: {
  evento: EventoParticipante;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100svh-var(--env-banner-h))] flex-col bg-background">
      <header className="sticky top-(--env-banner-h) z-40 border-b-[5px] border-brand-accent bg-brand text-brand-foreground">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl items-center gap-3 px-4 py-2 md:px-8">
          <LogoUnoBadge size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base leading-tight font-bold">{evento.name}</p>
            <p className="truncate text-xs leading-tight opacity-85">
              {formatDate(evento.eventDate)}
            </p>
          </div>
          <TicketChip slug={evento.slug} boleto={evento.boleto} />
        </div>
        <UploadPill slug={evento.slug} />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
    </div>
  );
}

/** Mientras la ruta del evento pregunta a la API si la persona está en la lista. */
export function EventLayoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Cargando el evento"
      className="flex min-h-[calc(100svh-var(--env-banner-h))] flex-col bg-background"
    >
      <header className="border-b-[5px] border-brand-accent bg-brand">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl items-center gap-3 px-4 py-2 md:px-8">
          <Skeleton className="size-11 shrink-0 rounded-xl bg-white/20" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-40 bg-white/20" />
            <Skeleton className="h-3 w-28 bg-white/20" />
          </div>
          <Skeleton className="h-11 w-32 rounded-full bg-white/20" />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 md:px-8 md:py-10">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    </div>
  );
}
