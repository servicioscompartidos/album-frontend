import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouterState } from '@tanstack/react-router';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuthStore } from '@/store/auth.store';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';

/**
 * Modal "Sesión expirada": lo abre el interceptor de Axios ante un 401 de un endpoint de gestión.
 * "Aceptar" vacía la caché de Query y el store, y lleva al login con `redirect` a la ruta actual.
 */
export function Modal401() {
  const { isOpen, title, message, closeModalUnauthorized } = useModalUnauthorizedStore();
  const clearAdmin = useAuthStore((state) => state.clearAdmin);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const currentHref = useRouterState({ select: (state) => state.location.href });

  const accept = () => {
    queryClient.clear();
    clearAdmin();
    closeModalUnauthorized();
    void navigate({ to: '/admin/login', search: { redirect: currentHref }, replace: true });
  };

  return (
    <AlertDialog open={isOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={accept}>Aceptar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
