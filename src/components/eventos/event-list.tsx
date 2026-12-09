import { Pencil, QrCode } from 'lucide-react';

import { EventActions } from '@/components/eventos/event-actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import type { Evento } from '@/types/events/events.type';

export interface EventCardHandlers {
  onQr: (evento: Evento) => void;
  onEdit: (evento: Evento) => void;
  onDelete: (evento: Evento) => void;
}

/** Ruta pública del evento (`/evento/slug`), sin el dominio. */
function publicPath(evento: Evento): string {
  return `/evento/${evento.slug}`;
}

function EventCard({ evento, onQr, onEdit, onDelete }: EventCardHandlers & { evento: Evento }) {
  return (
    <li className="flex">
      <Card className="w-full gap-3 py-4">
        <CardHeader className="px-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle className="leading-snug break-words">{evento.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{formatDate(evento.eventDate)}</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              className="-mt-1 -mr-1 size-11 shrink-0"
              aria-label={`Editar ${evento.name}`}
              onClick={() => onEdit(evento)}
            >
              <Pencil />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-2 px-4">
          {evento.description ? (
            <p className="line-clamp-3 text-sm">{evento.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Sin descripción</p>
          )}
          <p className="mt-auto text-sm font-medium break-all text-secondary">
            {publicPath(evento)}
          </p>
        </CardContent>
        <CardFooter className="justify-between gap-2 px-4">
          <Button variant="outline" className="h-11" onClick={() => onQr(evento)}>
            <QrCode /> Ver QR
          </Button>
          <EventActions evento={evento} onDelete={onDelete} />
        </CardFooter>
      </Card>
    </li>
  );
}

/** Cuadrícula de tarjetas: 1 columna en móvil, 2 desde 720 px y 3 desde 1100 px. */
export function EventList({ eventos, ...handlers }: EventCardHandlers & { eventos: Evento[] }) {
  return (
    <ul
      className="grid grid-cols-1 gap-4 min-[720px]:grid-cols-2 min-[1100px]:grid-cols-3"
      aria-label="Eventos"
    >
      {eventos.map((evento) => (
        <EventCard key={evento.id} evento={evento} {...handlers} />
      ))}
    </ul>
  );
}

/** Carga inicial: tres tarjetas fantasma en la misma cuadrícula. */
export function EventListSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 min-[720px]:grid-cols-2 min-[1100px]:grid-cols-3"
      role="status"
      aria-label="Cargando eventos"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-52 w-full rounded-xl" />
      ))}
    </div>
  );
}
