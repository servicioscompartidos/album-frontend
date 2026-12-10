import { describe, expect, it } from 'vitest';

import {
  assignColumns,
  initialLayout,
  nextLayout,
  relativeHeight,
  toColumns,
  type MasonryItem,
} from '@/lib/masonry';

function item(id: string, ancho = 100, alto = 100): MasonryItem {
  return { id, ancho, alto };
}

describe('relativeHeight', () => {
  it('es alto/ancho, acotado entre 0.4 y 2.5', () => {
    expect(relativeHeight({ ancho: 200, alto: 100 })).toBe(0.5);
    expect(relativeHeight({ ancho: 100, alto: 1000 })).toBe(2.5);
    expect(relativeHeight({ ancho: 1000, alto: 10 })).toBe(0.4);
    expect(relativeHeight({ ancho: 0, alto: 10 })).toBe(1);
  });
});

describe('assignColumns', () => {
  it('pone cada foto en la columna más corta, en orden', () => {
    const items = [item('a', 100, 200), item('b'), item('c'), item('d')];
    const map = assignColumns(items, 2, new Map());
    // a (alto 2) → col 0; b (1) → col 1; c (1) → col 1 (queda en 2 y 2); d → col 0 (empate: la primera).
    expect([...map.entries()]).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 1],
      ['d', 0],
    ]);
  });

  it('al agregar fotos al final, las ya puestas no cambian de columna', () => {
    const first = Array.from({ length: 12 }, (_, index) =>
      item(`f${index}`, 100, 80 + ((index * 37) % 120)),
    );
    const before = assignColumns(first, 3, new Map());
    const more = [
      ...first,
      ...Array.from({ length: 12 }, (_, index) => item(`g${index}`, 100, 150)),
    ];
    const after = assignColumns(more, 3, before);
    for (const [id, column] of before) expect(after.get(id)).toBe(column);
    expect(after.size).toBe(24);
  });

  it('una foto nueva arriba va a la columna más corta sin mover las demás', () => {
    const items = [item('a', 100, 300), item('b', 100, 100), item('c', 100, 100)];
    const before = assignColumns(items, 2, new Map());
    const withNew = [item('n'), ...items];
    const after = assignColumns(withNew, 2, before);
    for (const [id, column] of before) expect(after.get(id)).toBe(column);
  });

  it('con otro número de columnas parte de cero (previous vacío) y usa solo columnas válidas', () => {
    const items = Array.from({ length: 8 }, (_, index) => item(`f${index}`));
    const wide = assignColumns(items, 4, new Map());
    const narrow = assignColumns(items, 2, wide);
    expect([...narrow.values()].every((column) => column < 2)).toBe(true);
  });
});

describe('toColumns', () => {
  it('arma las columnas conservando el orden del álbum', () => {
    const items = [item('a'), item('b'), item('c'), item('d')];
    const assignment = new Map([
      ['a', 0],
      ['b', 1],
      ['c', 0],
      ['d', 1],
    ]);
    expect(toColumns(items, 2, assignment).map((column) => column.map((x) => x.id))).toEqual([
      ['a', 'c'],
      ['b', 'd'],
    ]);
  });
});

describe('nextLayout', () => {
  it('devuelve la misma referencia si nada cambió', () => {
    const items = [item('a'), item('b')];
    const first = nextLayout(initialLayout(2), items, 2);
    expect(nextLayout(first, items, 2)).toBe(first);
  });

  it('la carga inicial y las páginas de abajo no se animan; una foto nueva arriba sí', () => {
    const page1 = [item('a'), item('b')];
    const first = nextLayout(initialLayout(2), page1, 2);
    expect(first.entering.size).toBe(0);
    const page2 = nextLayout(first, [...page1, item('c'), item('d')], 2);
    expect(page2.entering.size).toBe(0);
    const fresh = nextLayout(page2, [item('n'), ...page1, item('c'), item('d')], 2);
    expect([...fresh.entering]).toEqual(['n']);
    for (const [id, column] of page2.assignment) expect(fresh.assignment.get(id)).toBe(column);
  });

  it('al cambiar de columnas se redistribuye sin animar', () => {
    const items = [item('a'), item('b'), item('c')];
    const two = nextLayout(initialLayout(2), items, 2);
    const three = nextLayout(two, [item('n'), ...items], 3);
    expect(three.entering.size).toBe(0);
    expect(three.columns).toBe(3);
  });
});
