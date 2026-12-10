import type { InfiniteData } from '@tanstack/react-query';

import { compareFotos } from '@/features/album/album-cache';
import type {
  AdminChange,
  FotoAdmin,
  FotosAdminData,
  PhotoState,
} from '@/types/photos/photos.type';

export type AdminListData = InfiniteData<FotosAdminData, unknown>;

export interface AdminApplyResult {
  data: AdminListData;
  /** Id de la foto que entró **por encima** de todo lo cargado (para la animación o la píldora). */
  enteredTop: string | null;
}

/** ¿Esta foto va en la lista de ese filtro? */
export function belongsTo(estado: PhotoState, foto: Pick<FotoAdmin, 'oculta'>): boolean {
  return estado === 'todas' || (estado === 'ocultas') === foto.oculta;
}

export function flattenAdmin(data: AdminListData | undefined): FotoAdmin[] {
  return data ? data.pages.flatMap((page) => page.fotos) : [];
}

function removeFrom(pages: FotosAdminData[], id: string): FotosAdminData[] {
  return pages.map((page) =>
    page.fotos.some((foto) => foto.id === id)
      ? { ...page, fotos: page.fotos.filter((foto) => foto.id !== id) }
      : page,
  );
}

/** Inserta una foto nueva (que no está) en su lugar por fecha, sin tocar los cursores. */
function insertInto(
  pages: FotosAdminData[],
  foto: FotoAdmin,
): { pages: FotosAdminData[]; enteredTop: boolean } | null {
  const first = pages.flatMap((page) => page.fotos)[0];
  if (!first || compareFotos(foto, first) < 0) {
    return {
      pages: pages.map((page, index) =>
        index === 0 ? { ...page, fotos: [foto, ...page.fotos] } : page,
      ),
      enteredTop: true,
    };
  }
  let target = pages.findIndex((page) => {
    const last = page.fotos[page.fotos.length - 1];
    return !last || compareFotos(foto, last) < 0;
  });
  if (target === -1) {
    // Más vieja que todo lo cargado: si hay más páginas, llega con el cursor.
    if (pages[pages.length - 1]?.siguienteCursor !== null) return null;
    target = pages.length - 1;
  }
  return {
    pages: pages.map((page, index) => {
      if (index !== target) return page;
      const fotos = [...page.fotos];
      let at = fotos.findIndex((existing) => compareFotos(foto, existing) < 0);
      if (at === -1) at = fotos.length;
      fotos.splice(at, 0, foto);
      return { ...page, fotos };
    }),
    enteredTop: false,
  };
}

/**
 * Aplica un cambio (del canal en vivo o de una acción del Admin) a la caché de **una** lista de
 * moderación según su filtro: la foto se actualiza en su lugar, entra por fecha si pasa a
 * pertenecer a la lista, o sale si deja de pertenecer (por ejemplo, se oculta en "Visibles").
 * No toca los cursores ni los contadores (esos salen del `resumen` que se vuelve a pedir) y es
 * idempotente: aplicar dos veces el mismo cambio (la acción y su eco del canal) da lo mismo.
 */
export function applyAdminChange(
  data: AdminListData,
  estado: PhotoState,
  change: AdminChange,
): AdminApplyResult {
  if (change.type === 'foto-eliminada') {
    return { data: { ...data, pages: removeFrom(data.pages, change.id) }, enteredTop: null };
  }

  const existing = flattenAdmin(data).find((foto) => foto.id === change.id);
  let foto = change.foto;
  if (!foto) {
    // Un `foto-oculta` con solo el id: la foto cargada pasa a oculta.
    if (!existing || change.type !== 'foto-oculta') return { data, enteredTop: null };
    foto = { ...existing, oculta: true, ocultaEn: existing.ocultaEn ?? new Date().toISOString() };
  }

  if (!belongsTo(estado, foto)) {
    return { data: { ...data, pages: removeFrom(data.pages, foto.id) }, enteredTop: null };
  }
  if (existing) {
    const replaced = foto;
    return {
      data: {
        ...data,
        pages: data.pages.map((page) =>
          page.fotos.some((item) => item.id === replaced.id)
            ? {
                ...page,
                fotos: page.fotos.map((item) => (item.id === replaced.id ? replaced : item)),
              }
            : page,
        ),
      },
      enteredTop: null,
    };
  }
  // `foto-actualizada` de una que no está cargada: no entra (llega con el cursor).
  if (change.type === 'foto-actualizada') return { data, enteredTop: null };

  const inserted = insertInto(data.pages, foto);
  if (!inserted) return { data, enteredTop: null };
  return {
    data: { ...data, pages: inserted.pages },
    enteredTop: inserted.enteredTop ? foto.id : null,
  };
}
