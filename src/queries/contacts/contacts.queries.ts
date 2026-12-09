import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { list } from '@/services/contacts/contacts.service';
import type { ContactosParams } from '@/types/contacts/contacts.type';

/** Query keys de los contactos (único lugar donde se definen). */
export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (params: ContactosParams) => [...contactKeys.lists(), params] as const,
};

/**
 * Lista de contactos con su resumen. `keepPreviousData`: al buscar o cambiar de página se sigue
 * viendo la lista anterior hasta que llega la nueva. Un 4xx/5xx lo muestra la pantalla (no el toast).
 */
export function contactsListOptions(params: ContactosParams) {
  return queryOptions({
    queryKey: contactKeys.list(params),
    queryFn: ({ signal }) => list(params, signal),
    placeholderData: keepPreviousData,
    meta: { showToast: false },
  });
}
