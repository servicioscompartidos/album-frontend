import type { InfiniteData } from '@tanstack/react-query';

import type { AlbumChange, AlbumPage, Foto } from '@/types/photos/photos.type';

export type AlbumData = InfiniteData<AlbumPage, unknown>;

export interface ApplyResult {
  data: AlbumData;
  /** Id de la foto que entró **por encima** de todo lo cargado (para la animación o la píldora). */
  enteredTop: string | null;
}

/** Orden del álbum: más nueva primero (`createdAt` y, si empatan, `id`, ambos descendentes). */
export function compareFotos(a: Pick<Foto, 'createdAt' | 'id'>, b: Pick<Foto, 'createdAt' | 'id'>) {
  const byDate = Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (byDate !== 0) return byDate;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** Todas las fotos cargadas, en orden. */
export function flattenAlbum(data: AlbumData | undefined): Foto[] {
  return data ? data.pages.flatMap((page) => page.fotos) : [];
}

function withTotal(pages: AlbumPage[], total: number, ultimoCambio: number | null): AlbumPage[] {
  return pages.map((page, index) => ({
    ...page,
    total,
    // El `ultimoCambio` vive en la primera página: es desde donde se reabre el stream.
    ultimoCambio:
      index === 0 && ultimoCambio !== null
        ? Math.max(page.ultimoCambio, ultimoCambio)
        : page.ultimoCambio,
  }));
}

/**
 * Aplica un cambio del tiempo real a la caché del álbum, sin tocar los cursores (`siguienteCursor`
 * de cada página queda igual) ni las páginas que no cambian, y sin duplicar nunca una foto.
 * - `foto-nueva`/`foto-visible`: si ya está, se actualiza; si no, entra en su lugar por fecha. Más
 *   nueva que todo lo cargado: arriba (`enteredTop`). Más vieja que lo cargado y hay más páginas:
 *   no entra (llega sola con el cursor). Más vieja y es el final: al final.
 * - `foto-actualizada`: solo si ya está cargada.
 * - `foto-oculta`/`foto-eliminada`: se quita.
 * `eventId` (el `id:` SSE del cambio) avanza `ultimoCambio` para reabrir el stream desde ahí.
 */
export function applyAlbumChange(
  data: AlbumData,
  change: AlbumChange,
  eventId: number | null = null,
): ApplyResult {
  const loaded = flattenAlbum(data);
  const pagesWithTotal = (pages: AlbumPage[]) => withTotal(pages, change.total, eventId);

  if (change.type === 'foto-oculta' || change.type === 'foto-eliminada') {
    const pages = data.pages.map((page) =>
      page.fotos.some((foto) => foto.id === change.id)
        ? { ...page, fotos: page.fotos.filter((foto) => foto.id !== change.id) }
        : page,
    );
    return { data: { ...data, pages: pagesWithTotal(pages) }, enteredTop: null };
  }

  const { foto } = change;
  if (loaded.some((existing) => existing.id === foto.id)) {
    const pages = data.pages.map((page) =>
      page.fotos.some((existing) => existing.id === foto.id)
        ? {
            ...page,
            fotos: page.fotos.map((existing) => (existing.id === foto.id ? foto : existing)),
          }
        : page,
    );
    return { data: { ...data, pages: pagesWithTotal(pages) }, enteredTop: null };
  }
  if (change.type === 'foto-actualizada') {
    return { data: { ...data, pages: pagesWithTotal(data.pages) }, enteredTop: null };
  }

  const first = loaded[0];
  if (!first || compareFotos(foto, first) < 0) {
    const pages = data.pages.map((page, index) =>
      index === 0 ? { ...page, fotos: [foto, ...page.fotos] } : page,
    );
    return { data: { ...data, pages: pagesWithTotal(pages) }, enteredTop: foto.id };
  }

  let target = -1;
  for (let index = 0; index < data.pages.length; index += 1) {
    const page = data.pages[index];
    const last = page?.fotos[page.fotos.length - 1];
    if (!last || compareFotos(foto, last) < 0) {
      target = index;
      break;
    }
  }
  if (target === -1) {
    const lastPage = data.pages[data.pages.length - 1];
    // Más vieja que todo lo cargado: si hay más páginas, llega con el cursor.
    if (!lastPage || lastPage.siguienteCursor !== null) {
      return { data: { ...data, pages: pagesWithTotal(data.pages) }, enteredTop: null };
    }
    target = data.pages.length - 1;
  }
  const pages = data.pages.map((page, index) => {
    if (index !== target) return page;
    const fotos = [...page.fotos];
    let at = fotos.findIndex((existing) => compareFotos(foto, existing) < 0);
    if (at === -1) at = fotos.length;
    fotos.splice(at, 0, foto);
    return { ...page, fotos };
  });
  return { data: { ...data, pages: pagesWithTotal(pages) }, enteredTop: null };
}
