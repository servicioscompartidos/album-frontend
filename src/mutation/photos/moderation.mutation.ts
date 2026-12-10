import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getErrorStatus } from '@/features/axios/helpers/api-error.helper';
import { applyAdminChange, type AdminListData } from '@/features/moderacion/moderation-cache';
import { photoKeys } from '@/queries/photos/photos.queries';
import { deletePhoto, setPhotoVisibility } from '@/services/photos/photos.service';
import { PHOTO_STATES } from '@/schemas/photos/photos.schema';
import type { AdminChange, FotoAdmin, PhotoState } from '@/types/photos/photos.type';

/** Aplica un cambio a las listas ya cargadas del evento (una por filtro) y devuelve cuál era el id que entró arriba. */
export function patchAdminLists(
  queryClient: QueryClient,
  eventoId: string,
  change: AdminChange,
): string | null {
  let enteredTop: string | null = null;
  for (const estado of PHOTO_STATES) {
    queryClient.setQueryData<AdminListData>(photoKeys.adminList(eventoId, estado), (current) => {
      if (!current) return current;
      const result = applyAdminChange(current, estado, change);
      if (result.enteredTop) enteredTop = result.enteredTop;
      return result.data;
    });
  }
  return enteredTop;
}

type Snapshot = Array<[PhotoState, AdminListData | undefined]>;

function snapshotLists(queryClient: QueryClient, eventoId: string): Snapshot {
  return PHOTO_STATES.map((estado) => [
    estado,
    queryClient.getQueryData<AdminListData>(photoKeys.adminList(eventoId, estado)),
  ]);
}

/**
 * Ocultar / mostrar: cambia al instante en todas las listas cargadas del evento y vuelve atrás si
 * falla. Los contadores se vuelven a pedir al terminar. Devuelve `setHidden`, que además avisa con
 * un toast: al ocultar, con la acción "Deshacer".
 */
export function useVisibilityMutation(eventoId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ foto, oculta }: { foto: FotoAdmin; oculta: boolean }) =>
      setPhotoVisibility(foto.id, oculta),
    onMutate: async ({ foto, oculta }) => {
      await queryClient.cancelQueries({ queryKey: photoKeys.admin(eventoId) });
      const snapshot = snapshotLists(queryClient, eventoId);
      patchAdminLists(queryClient, eventoId, {
        type: oculta ? 'foto-oculta' : 'foto-visible',
        id: foto.id,
        foto: { ...foto, oculta, ocultaEn: oculta ? new Date().toISOString() : null },
      });
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      for (const [estado, data] of context?.snapshot ?? []) {
        queryClient.setQueryData(photoKeys.adminList(eventoId, estado), data);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: photoKeys.adminSummary(eventoId) }),
  });

  const { mutate } = mutation;

  function setHidden(foto: FotoAdmin, oculta: boolean): void {
    mutate(
      { foto, oculta },
      {
        onSuccess: () => {
          if (oculta) {
            toast.success('Foto oculta', {
              action: {
                label: 'Deshacer',
                onClick: () => setHidden({ ...foto, oculta: true }, false),
              },
            });
          } else {
            toast.success('Foto visible');
          }
        },
      },
    );
  }

  return { setHidden, isPending: mutation.isPending };
}

/** Eliminar una foto (definitivo): sale de todas las listas al confirmarse. Un 404 (ya no estaba) también la saca. */
export function useDeletePhotoMutation(eventoId: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: photoKeys.adminSummary(eventoId) });
  const remove = (id: string) =>
    patchAdminLists(queryClient, eventoId, { type: 'foto-eliminada', id, foto: null });

  return useMutation({
    mutationFn: (foto: FotoAdmin) => deletePhoto(foto.id),
    onSuccess: async (_data, foto) => {
      remove(foto.id);
      toast.success('Foto eliminada');
      await refresh();
    },
    onError: async (error, foto) => {
      if (getErrorStatus(error) === 404) remove(foto.id);
      await refresh();
    },
  });
}
