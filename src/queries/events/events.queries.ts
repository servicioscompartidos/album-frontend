import { queryOptions } from '@tanstack/react-query';

import { downloadQr, list } from '@/services/events/events.service';

/** Query keys de los eventos (único lugar donde se definen). */
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  qr: (id: string) => [...eventKeys.all, 'qr', id] as const,
};

/** Lista de eventos. Un error lo muestra la pantalla (no el toast). */
export function eventsListOptions() {
  return queryOptions({
    queryKey: eventKeys.lists(),
    queryFn: ({ signal }) => list(signal),
    meta: { showToast: false },
  });
}

/** El QR (PNG) de un evento, para mostrarlo en el modal. Un error lo muestra el modal. */
export function eventQrOptions(id: string) {
  return queryOptions({
    queryKey: eventKeys.qr(id),
    queryFn: () => downloadQr(id, 'png'),
    meta: { showToast: false },
    staleTime: 0,
    gcTime: 0,
  });
}
