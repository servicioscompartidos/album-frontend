/** Una foto para la grilla: solo importa su proporción. */
export interface MasonryItem {
  id: string;
  ancho: number;
  alto: number;
}

/** Alto relativo de una foto (ancho de columna = 1), acotado para que una panorámica o una tira no rompa la grilla. */
export function relativeHeight({ ancho, alto }: Pick<MasonryItem, 'ancho' | 'alto'>): number {
  if (ancho <= 0 || alto <= 0) return 1;
  return Math.min(Math.max(alto / ancho, 0.4), 2.5);
}

/**
 * Reparte las fotos (ya en el orden del álbum) en columnas, cada una en la más corta. Las que ya
 * tenían columna (`previous`) **la conservan**: al cargar más páginas, o al entrar una foto nueva,
 * nada de lo ya puesto cambia de lugar (`column-count` de CSS lo redistribuye todo, por eso no se
 * usa). Las nuevas se reparten después de contar el alto de las ya puestas.
 * Devuelve el mapa `id → columna`; con otro número de columnas se parte de cero (`previous` vacío).
 */
export function assignColumns(
  items: readonly MasonryItem[],
  columns: number,
  previous: ReadonlyMap<string, number>,
): Map<string, number> {
  const next = new Map<string, number>();
  const heights: number[] = Array.from({ length: columns }, () => 0);
  const heightOf = (column: number) => heights[column] ?? 0;

  for (const item of items) {
    const column = previous.get(item.id);
    if (column !== undefined && column < columns) {
      next.set(item.id, column);
      heights[column] = heightOf(column) + relativeHeight(item);
    }
  }
  for (const item of items) {
    if (next.has(item.id)) continue;
    let shortest = 0;
    for (let c = 1; c < columns; c += 1) if (heightOf(c) < heightOf(shortest)) shortest = c;
    next.set(item.id, shortest);
    heights[shortest] = heightOf(shortest) + relativeHeight(item);
  }
  return next;
}

/** Arma las columnas con las fotos en su orden original. */
export function toColumns<T extends MasonryItem>(
  items: readonly T[],
  columns: number,
  assignment: ReadonlyMap<string, number>,
): T[][] {
  const result: T[][] = Array.from({ length: columns }, () => []);
  for (const item of items) result[assignment.get(item.id) ?? 0]?.push(item);
  return result;
}

/** Memoria de la grilla entre renders: la columna de cada foto y cuáles acaban de entrar arriba. */
export interface GridLayout {
  columns: number;
  assignment: ReadonlyMap<string, number>;
  firstId: string | null;
  /** Fotos que aparecieron por encima de la que era la primera (se animan al entrar). */
  entering: ReadonlySet<string>;
  /** Cantidad y primera/última foto con las que se calculó (para saber si algo cambió). */
  signature: string;
}

export function initialLayout(columns: number): GridLayout {
  return { columns, assignment: new Map(), firstId: null, entering: new Set(), signature: '' };
}

/**
 * El siguiente estado de la grilla: devuelve `prev` (la misma referencia) si nada cambió. Las fotos
 * que ya tenían columna la conservan; con otro número de columnas se parte de cero. La carga
 * inicial y las páginas que se agregan abajo no se animan.
 */
export function nextLayout(
  prev: GridLayout,
  items: readonly MasonryItem[],
  columns: number,
): GridLayout {
  const signature = `${columns}|${items.length}|${items[0]?.id ?? ''}|${items[items.length - 1]?.id ?? ''}`;
  if (signature === prev.signature) return prev;
  const sameColumns = prev.columns === columns;
  const assignment = assignColumns(items, columns, sameColumns ? prev.assignment : new Map());
  const entering = new Set<string>();
  if (sameColumns && prev.firstId !== null) {
    for (const item of items) {
      if (item.id === prev.firstId) break;
      entering.add(item.id);
    }
  }
  return { columns, assignment, firstId: items[0]?.id ?? prev.firstId, entering, signature };
}
