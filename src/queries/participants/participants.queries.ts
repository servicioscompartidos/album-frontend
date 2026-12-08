import { queryOptions } from '@tanstack/react-query';

import { me } from '@/services/participants/participants.service';

/** Query keys del participante (único lugar donde se definen). El token nunca va en la key. */
export const participantKeys = {
  all: ['participants'] as const,
  me: () => [...participantKeys.all, 'me'] as const,
};

/**
 * ¿El registro guardado en el teléfono sigue valiendo? La usa la ruta `/` con `ensureQueryData`.
 * Un 401 significa que el token ya no vale: no se reintenta ni muestra toast.
 */
export function participantMeOptions() {
  return queryOptions({
    queryKey: participantKeys.me(),
    queryFn: ({ signal }) => me(signal),
    retry: false,
    meta: { showToast: false },
  });
}
