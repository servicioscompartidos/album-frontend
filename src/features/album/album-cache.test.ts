import { describe, expect, it } from 'vitest';

import {
  applyAlbumChange,
  compareFotos,
  flattenAlbum,
  type AlbumData,
} from '@/features/album/album-cache';
import type { AlbumPage, Foto } from '@/types/photos/photos.type';

let counter = 0;
function foto(minute: number, overrides: Partial<Foto> = {}): Foto {
  counter += 1;
  const id = overrides.id ?? `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
  return {
    id,
    descripcion: null,
    ancho: 100,
    alto: 100,
    autor: { nombre: 'Ana Pérez' },
    createdAt: new Date(Date.UTC(2026, 11, 20, 10, minute)).toISOString(),
    urls: { imagen: `/i/${id}`, miniatura: `/m/${id}` },
    ...overrides,
  };
}

function data(pages: Array<{ fotos: Foto[]; next?: string | null }>): AlbumData {
  return {
    pageParams: pages.map((_, index) => (index === 0 ? null : `c${index}`)),
    pages: pages.map((page, index): AlbumPage => ({
      fotos: page.fotos,
      siguienteCursor:
        page.next === undefined ? (index < pages.length - 1 ? `c${index + 1}` : null) : page.next,
      total: 100,
      ultimoCambio: 10,
    })),
  };
}

const ids = (value: AlbumData) => flattenAlbum(value).map((item) => item.id);

describe('applyAlbumChange', () => {
  it('foto-nueva más nueva que todo entra arriba, avisa enteredTop y no toca los cursores', () => {
    const a = foto(50);
    const b = foto(40);
    const c = foto(30);
    const before = data([{ fotos: [a, b] }, { fotos: [c] }]);
    const nueva = foto(59);
    const { data: after, enteredTop } = applyAlbumChange(
      before,
      {
        type: 'foto-nueva',
        foto: nueva,
        total: 101,
      },
      11,
    );
    expect(ids(after)).toEqual([nueva.id, a.id, b.id, c.id]);
    expect(enteredTop).toBe(nueva.id);
    expect(after.pages.map((page) => page.siguienteCursor)).toEqual(['c1', null]);
    // La segunda página es la misma referencia: no se tocó.
    expect(after.pages[1]?.fotos).toBe(before.pages[1]?.fotos);
    expect(after.pages.every((page) => page.total === 101)).toBe(true);
    expect(after.pages[0]?.ultimoCambio).toBe(11);
  });

  it('no duplica una foto que ya está (la propia): la actualiza en su lugar', () => {
    const a = foto(50);
    const b = foto(40);
    const before = data([{ fotos: [a, b] }]);
    const { data: after, enteredTop } = applyAlbumChange(before, {
      type: 'foto-nueva',
      foto: { ...b, descripcion: 'hola' },
      total: 100,
    });
    expect(ids(after)).toEqual([a.id, b.id]);
    expect(flattenAlbum(after)[1]?.descripcion).toBe('hola');
    expect(enteredTop).toBeNull();
  });

  it('foto-nueva sobre un álbum vacío entra arriba', () => {
    const nueva = foto(10);
    const { data: after, enteredTop } = applyAlbumChange(data([{ fotos: [] }]), {
      type: 'foto-nueva',
      foto: nueva,
      total: 1,
    });
    expect(ids(after)).toEqual([nueva.id]);
    expect(enteredTop).toBe(nueva.id);
  });

  it('foto-actualizada cambia la foto en su lugar y se ignora si no está cargada', () => {
    const a = foto(50);
    const b = foto(40);
    const before = data([{ fotos: [a, b] }]);
    const updated = applyAlbumChange(before, {
      type: 'foto-actualizada',
      foto: { ...a, descripcion: 'nueva' },
      total: 100,
    }).data;
    expect(flattenAlbum(updated)[0]?.descripcion).toBe('nueva');
    const unknown = foto(5);
    const ignored = applyAlbumChange(before, {
      type: 'foto-actualizada',
      foto: unknown,
      total: 100,
    });
    expect(ids(ignored.data)).toEqual([a.id, b.id]);
  });

  it('foto-oculta y foto-eliminada la quitan de la página donde esté y bajan el total', () => {
    const a = foto(50);
    const b = foto(40);
    const c = foto(30);
    const before = data([{ fotos: [a, b] }, { fotos: [c] }]);
    const hidden = applyAlbumChange(before, { type: 'foto-oculta', id: b.id, total: 99 });
    expect(ids(hidden.data)).toEqual([a.id, c.id]);
    expect(hidden.data.pages.map((page) => page.siguienteCursor)).toEqual(['c1', null]);
    expect(hidden.data.pages[0]?.total).toBe(99);
    const deleted = applyAlbumChange(hidden.data, { type: 'foto-eliminada', id: c.id, total: 98 });
    expect(ids(deleted.data)).toEqual([a.id]);
    // Una que no está cargada: solo cambia el total.
    const missing = applyAlbumChange(deleted.data, {
      type: 'foto-eliminada',
      id: '11111111-1111-4111-8111-111111111111',
      total: 97,
    });
    expect(ids(missing.data)).toEqual([a.id]);
    expect(missing.data.pages[0]?.total).toBe(97);
  });

  it('foto-visible entra en su lugar por fecha, dentro de lo cargado', () => {
    const a = foto(50);
    const c = foto(30);
    const d = foto(20);
    const before = data([{ fotos: [a, c] }, { fotos: [d] }]);
    const b = foto(40);
    const { data: after, enteredTop } = applyAlbumChange(before, {
      type: 'foto-visible',
      foto: b,
      total: 101,
    });
    expect(ids(after)).toEqual([a.id, b.id, c.id, d.id]);
    expect(enteredTop).toBeNull();
    // Entre dos páginas (más vieja que la última de la 1 y más nueva que la 1ª de la 2).
    const between = applyAlbumChange(before, { type: 'foto-visible', foto: foto(25), total: 101 });
    expect(ids(between.data)).toHaveLength(4);
    expect(flattenAlbum(between.data).map((item) => item.createdAt)).toEqual(
      [...flattenAlbum(between.data)]
        .sort((x, y) => compareFotos(x, y))
        .map((item) => item.createdAt),
    );
  });

  it('foto-visible más vieja que lo cargado, con más páginas, no entra (llega con el cursor)', () => {
    const a = foto(50);
    const before = data([{ fotos: [a], next: 'c1' }]);
    const old = foto(1);
    const { data: after } = applyAlbumChange(before, {
      type: 'foto-visible',
      foto: old,
      total: 50,
    });
    expect(ids(after)).toEqual([a.id]);
    expect(after.pages[0]?.total).toBe(50);
  });

  it('foto-visible más vieja que todo en la última página entra al final', () => {
    const a = foto(50);
    const before = data([{ fotos: [a], next: null }]);
    const old = foto(1);
    const { data: after } = applyAlbumChange(before, { type: 'foto-visible', foto: old, total: 2 });
    expect(ids(after)).toEqual([a.id, old.id]);
  });

  it('con la misma fecha desempata por id (descendente)', () => {
    const base = '2026-12-20T10:00:00.000Z';
    const hi = foto(0, { id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', createdAt: base });
    const lo = foto(0, { id: '00000000-0000-4000-8000-000000000000', createdAt: base });
    expect(compareFotos(hi, lo)).toBeLessThan(0);
    expect(compareFotos(lo, hi)).toBeGreaterThan(0);
  });

  it('no muta la caché original', () => {
    const a = foto(50);
    const before = data([{ fotos: [a] }]);
    const snapshot = JSON.stringify(before);
    applyAlbumChange(before, { type: 'foto-nueva', foto: foto(59), total: 2 });
    applyAlbumChange(before, { type: 'foto-oculta', id: a.id, total: 0 });
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
