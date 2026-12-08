import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import { logout } from '@/services/auth/auth.service';
import { useAuthStore } from '@/store/auth.store';

/**
 * "Cerrar sesión": el backend borra la cookie; acá se vacía la caché de Query (con la sesión
 * adentro), se limpia el store y se vuelve al login. Si falla (sin conexión), el toast global
 * lo avisa y la sesión sigue.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const clearAdmin = useAuthStore((state) => state.clearAdmin);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.clear();
      clearAdmin();
      await navigate({ to: '/admin/login', replace: true });
    },
  });
}
