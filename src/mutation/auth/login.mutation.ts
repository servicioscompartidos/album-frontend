import { useMutation, useQueryClient } from '@tanstack/react-query';

import { meOptions } from '@/queries/auth/auth.queries';
import { login } from '@/services/auth/auth.service';
import { useAuthStore } from '@/store/auth.store';

/**
 * Login del Admin. Los errores se muestran dentro de la tarjeta del login (no como toast).
 * Al entrar guarda el Admin en el store e invalida `meOptions` (la sesión la tiene la cookie).
 */
export function useLoginMutation() {
  const queryClient = useQueryClient();
  const setAdmin = useAuthStore((state) => state.setAdmin);

  return useMutation({
    mutationFn: login,
    meta: { showToast: false },
    onSuccess: async (session) => {
      setAdmin(session.admin);
      await queryClient.invalidateQueries({ queryKey: meOptions().queryKey });
    },
  });
}
