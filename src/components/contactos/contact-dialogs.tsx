import { useState } from 'react';

import { ContactForm } from '@/components/contactos/contact-form';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { toastApiError } from '@/features/tanstack-query/query-client';
import {
  useDeactivateContactMutation,
  useDeleteContactMutation,
  useReactivateContactMutation,
  useUpdateContactMutation,
} from '@/mutation/contacts/contacts.mutation';
import type { Contacto } from '@/types/contacts/contacts.type';

/** Editar: `Dialog` (en móvil, `Sheet`) con nombre e identidad. */
export function EditContactDialog({
  contacto,
  onClose,
}: {
  contacto: Contacto | null;
  onClose: () => void;
}) {
  const update = useUpdateContactMutation();

  return (
    <ResponsiveModal
      open={contacto !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Editar participante"
      description="Cambiá el nombre o la identidad."
    >
      {contacto && (
        <ContactForm
          key={contacto.id}
          layout="stacked"
          defaultValues={{ name: contacto.name, identidad: contacto.identidad }}
          submitLabel="Guardar"
          pendingLabel="Guardando…"
          onSubmit={(body) => update.mutateAsync({ id: contacto.id, body })}
          onSuccess={onClose}
          onError={(error) => {
            // 404: lo eliminaron. El toast trae el message de la API y la lista ya se refrescó.
            toastApiError(error);
            if (getApiErrorInfo(error).status === 404) onClose();
          }}
        />
      )}
    </ResponsiveModal>
  );
}

/**
 * Reactivar a un ganador: pide confirmación con el motivo y manda `confirmar: true`. También se
 * abre si la API responde `409` con `requiereConfirmacion`.
 */
export function ReactivateContactDialog({
  contacto,
  onClose,
}: {
  contacto: Contacto | null;
  onClose: () => void;
}) {
  const reactivate = useReactivateContactMutation();

  const confirm = async () => {
    if (!contacto) return;
    try {
      await reactivate.mutateAsync({ id: contacto.id, confirmar: true });
    } catch (error) {
      toastApiError(error);
    }
    onClose();
  };

  return (
    <AlertDialog open={contacto !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Reactivar a {contacto?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {contacto?.name} ganó {contacto?.deactivationReason ?? 'un premio'}. Si lo reactivás,
            vuelve a entrar en los sorteos.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={reactivate.isPending}
            onClick={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            Reactivar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Eliminar: "¿Eliminar a Ana Pérez?". Si la API responde `409` (tiene un premio), muestra su
 * `title` y `message` y ofrece "Desactivar" en su lugar.
 */
export function DeleteContactDialog({
  contacto,
  onClose,
}: {
  contacto: Contacto | null;
  onClose: () => void;
}) {
  const remove = useDeleteContactMutation();
  const deactivate = useDeactivateContactMutation();
  const [conflict, setConflict] = useState<{ title: string; message: string } | null>(null);

  const close = () => {
    setConflict(null);
    onClose();
  };

  const confirmDelete = async () => {
    if (!contacto) return;
    try {
      await remove.mutateAsync(contacto.id);
      close();
    } catch (error) {
      const info = getApiErrorInfo(error);
      if (info.status === 409) {
        setConflict({ title: info.title, message: info.message });
        return;
      }
      toastApiError(error);
      close();
    }
  };

  const confirmDeactivate = async () => {
    if (!contacto) return;
    try {
      await deactivate.mutateAsync(contacto.id);
    } catch {
      // El toast global ya mostró el error.
    }
    close();
  };

  return (
    <AlertDialog open={contacto !== null} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {conflict ? conflict.title : `¿Eliminar a ${contacto?.name}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {conflict
              ? conflict.message
              : 'Se borra de la lista y su teléfono tiene que volver a registrarse.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          {conflict ? (
            <AlertDialogAction
              disabled={deactivate.isPending}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeactivate();
              }}
            >
              Desactivar
            </AlertDialogAction>
          ) : (
            <AlertDialogAction
              variant="destructive"
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              Eliminar
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
