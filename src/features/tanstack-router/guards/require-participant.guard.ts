import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';

import { getErrorStatus } from '@/features/axios/helpers/api-error.helper';
import { participantMeOptions } from '@/queries/participants/participants.queries';
import { hasParticipantRegistration, useParticipantStore } from '@/store/participant.store';

/**
 * Guard de las páginas del evento (`/evento/$slug`, `/evento/$slug/*` y `/f/$photoId`), para su
 * `beforeLoad`: sin registro en el teléfono, manda al registro de la raíz con
 * `/?redirect=<página pedida>`; al registrarse vuelve a esa página.
 */
export function requireParticipantRegistration(href: string): void {
  if (!hasParticipantRegistration()) {
    throw redirect({ to: '/', search: { redirect: href } });
  }
}

/**
 * Para el `loader` de `/` con un registro guardado: pregunta si el token sigue valiendo
 * (`ensureQueryData(participantMeOptions())`). Ante un 401 borra el registro (y `/` muestra el
 * formulario). Sin conexión u otro error, se confía en el store: no se borra el registro.
 */
export async function validateParticipantRegistration(queryClient: QueryClient): Promise<void> {
  if (!hasParticipantRegistration()) return;
  try {
    const { participante } = await queryClient.ensureQueryData(participantMeOptions());
    const { token } = useParticipantStore.getState();
    // El nombre guardado en el servidor manda (por si cambió desde otro teléfono).
    if (token) useParticipantStore.getState().setRegistration({ token, participante });
  } catch (error) {
    if (getErrorStatus(error) === 401) {
      useParticipantStore.getState().clear();
      queryClient.removeQueries({ queryKey: participantMeOptions().queryKey });
    }
  }
}
