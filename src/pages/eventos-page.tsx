import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import {
  DeleteEventDialog,
  EventFormDialog,
  EventQrDialog,
} from '@/components/eventos/event-dialogs';
import { EventList, EventListSkeleton } from '@/components/eventos/event-list';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { eventsListOptions } from '@/queries/events/events.queries';
import type { Evento } from '@/types/events/events.type';

/** `/admin/eventos`: lista (cuadrícula de tarjetas), crear, editar, QR y eliminar. */
export function EventosPage() {
  const query = useQuery(eventsListOptions());
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Evento | null>(null);
  const [qrFor, setQrFor] = useState<Evento | null>(null);
  const [deleting, setDeleting] = useState<Evento | null>(null);

  const eventos = query.data?.eventos ?? [];

  let content;
  if (query.isError && !query.data) {
    const info = getApiErrorInfo(query.error);
    content = (
      <Alert variant="destructive">
        <AlertTitle>{info.title}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          {info.message}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (!query.data) {
    content = <EventListSkeleton />;
  } else if (eventos.length === 0) {
    content = (
      <p className="rounded-lg border bg-card px-4 py-10 text-center text-muted-foreground">
        Todavía no hay eventos. Creá el primero para armar su lista de participantes.
      </p>
    );
  } else {
    content = (
      <EventList eventos={eventos} onQr={setQrFor} onEdit={setEditing} onDelete={setDeleting} />
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-black tracking-wide uppercase md:text-3xl">Eventos</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus /> Nuevo evento
        </Button>
      </div>

      {content}

      <EventFormDialog
        open={creating || editing !== null}
        evento={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
      <EventQrDialog evento={qrFor} onClose={() => setQrFor(null)} />
      <DeleteEventDialog evento={deleting} onClose={() => setDeleting(null)} />
    </section>
  );
}
