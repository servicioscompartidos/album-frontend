import { queryOptions } from '@tanstack/react-query';

import { me } from '@/services/auth/auth.service';

/** Query keys de autenticación (único lugar donde se definen). */
export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

/**
 * ¿Hay sesión del Admin? La usan los guards (`beforeLoad`) con `ensureQueryData`.
 * Un 401 es la respuesta normal sin sesión: no se reintenta ni muestra toast.
 */
export function meOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => me(signal),
    retry: false,
    meta: { showToast: false },
  });
}
