import { useMutation, useQueryClient } from '@tanstack/react-query';

import { participantMeOptions } from '@/queries/participants/participants.queries';
import { register } from '@/services/participants/participants.service';
import { useParticipantStore } from '@/store/participant.store';

/**
 * Registro del invitado en `/`. Los errores se muestran dentro del formulario (no como toast).
 * Al registrarse guarda el token y el participante en el store del teléfono y deja `me` en la
 * caché, así la ruta `/` no vuelve a preguntar.
 */
export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const setRegistration = useParticipantStore((state) => state.setRegistration);

  return useMutation({
    mutationFn: register,
    meta: { showToast: false },
    onSuccess: ({ token, participante }) => {
      setRegistration({ token, participante });
      queryClient.setQueryData(participantMeOptions().queryKey, { participante });
    },
  });
}
