import { DeletePhotoDialog, PhotoPreviewModal } from '@/components/fotos/photo-dialogs';
import type { FotoAdmin } from '@/types/photos/photos.type';

/** Los diálogos de la pantalla de moderación: la foto grande y la confirmación de eliminar. */
export function PhotoDialogsHost({
  eventoId,
  previewing,
  onClosePreview,
  deleting,
  onCloseDelete,
}: {
  eventoId: string;
  previewing: FotoAdmin | null;
  onClosePreview: () => void;
  deleting: FotoAdmin | null;
  onCloseDelete: () => void;
}) {
  return (
    <>
      <PhotoPreviewModal foto={previewing} onClose={onClosePreview} />
      <DeletePhotoDialog eventoId={eventoId} foto={deleting} onClose={onCloseDelete} />
    </>
  );
}
