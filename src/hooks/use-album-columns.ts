import { useSyncExternalStore } from 'react';

/** Desde este ancho (px) la grilla pasa a 3 columnas, y desde el siguiente a 4. */
export const THREE_COLUMNS_FROM = 720;
export const FOUR_COLUMNS_FROM = 1100;

export function columnsForWidth(width: number): number {
  if (width >= FOUR_COLUMNS_FROM) return 4;
  if (width >= THREE_COLUMNS_FROM) return 3;
  return 2;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

/** Columnas de la grilla: dos en el celular, tres desde 720 px y cuatro desde 1100 px. */
export function useAlbumColumns(): number {
  return useSyncExternalStore(
    subscribe,
    () => columnsForWidth(window.innerWidth),
    () => 2,
  );
}
