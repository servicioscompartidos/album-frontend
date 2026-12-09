import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { contactKeys } from '@/queries/contacts/contacts.queries';
import {
  create,
  deactivate,
  reactivate,
  remove,
  update,
} from '@/services/contacts/contacts.service';
import type { ContactoBody, ContactoPatchBody } from '@/types/contacts/contacts.type';

/**
 * Mutaciones de los contactos. Cada una invalida la lista (y con ella el resumen). Los errores
 * (409, 400) los maneja la pantalla junto al campo o en un diálogo: `showToast: false` apaga el
 * toast global y la pantalla muestra el que corresponda.
 */
function useInvalidateContacts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: contactKeys.all });
}

export function useCreateContactMutation() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (body: ContactoBody) => create(body),
    meta: { showToast: false },
    onSuccess: async () => {
      toast.success('Participante agregado');
      await invalidate();
    },
  });
}

export function useUpdateContactMutation() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ContactoPatchBody }) => update(id, body),
    meta: { showToast: false },
    onSuccess: async () => {
      toast.success('Participante actualizado');
      await invalidate();
    },
    // Un 404 (lo eliminaron) también refresca la lista.
    onError: () => invalidate(),
  });
}

export function useDeactivateContactMutation() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (id: string) => deactivate(id),
    onSuccess: async () => {
      toast.success('Participante desactivado');
      await invalidate();
    },
    onError: () => invalidate(),
  });
}

export function useReactivateContactMutation() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: ({ id, confirmar }: { id: string; confirmar?: boolean }) =>
      reactivate(id, confirmar),
    // El 409 "Confirmación necesaria" abre el diálogo: lo decide la pantalla.
    meta: { showToast: false },
    onSuccess: async () => {
      toast.success('Participante reactivado');
      await invalidate();
    },
  });
}

export function useDeleteContactMutation() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (id: string) => remove(id),
    // El 409 (tiene premio) ofrece "Desactivar": lo decide la pantalla.
    meta: { showToast: false },
    onSuccess: async () => {
      toast.success('Participante eliminado');
      await invalidate();
    },
    onError: () => invalidate(),
  });
}
