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
import { authorLine } from '@/lib/photo-admin';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { useDeletePhotoMutation } from '@/mutation/photos/moderation.mutation';
import type { FotoAdmin } from '@/types/photos/photos.type';

/** Confirmación de eliminar: es definitivo (la fila y los archivos). */
export function DeletePhotoDialog({
  eventoId,
  foto,
  onClose,
}: {
  eventoId: string;
  foto: FotoAdmin | null;
  onClose: () => void;
}) {
  const remove = useDeletePhotoMutation(eventoId);

  return (
    <AlertDialog open={foto !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
          <AlertDialogDescription>
            Se elimina la foto de {foto?.autor.nombre} para todos. No se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={(event) => {
              event.preventDefault();
              if (!foto) return;
              remove.mutate(foto, { onSettled: onClose });
            }}
          >
            {remove.isPending ? 'Eliminando…' : 'Eliminar'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** La foto grande (con la cookie del Admin se ve aunque esté oculta). */
export function PhotoPreviewModal({
  foto,
  onClose,
}: {
  foto: FotoAdmin | null;
  onClose: () => void;
}) {
  return (
    <ResponsiveModal
      open={foto !== null}
      onOpenChange={(open) => !open && onClose()}
      title={foto ? `Foto de ${foto.autor.nombre}` : 'Foto'}
      description={foto ? authorLine(foto) : undefined}
    >
      {foto && (
        <div className="flex flex-col gap-3">
          <img
            src={foto.urls.imagen}
            alt={foto.descripcion ?? `Foto de ${foto.autor.nombre}`}
            width={foto.ancho}
            height={foto.alto}
            className="max-h-[70svh] w-full rounded-lg bg-muted object-contain"
          />
          <p className="text-sm">{foto.descripcion ?? 'Sin descripción'}</p>
        </div>
      )}
    </ResponsiveModal>
  );
}
