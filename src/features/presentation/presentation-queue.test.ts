import { describe, expect, it } from 'vitest';

import {
  initialQueue,
  queueReducer,
  type QueueAction,
  type QueueState,
} from '@/features/presentation/presentation-queue';
import type { Foto } from '@/types/photos/photos.type';

const foto = (n: number): Foto => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  descripcion: null,
  ancho: 10,
  alto: 10,
  autor: { nombre: 'Ana' },
  createdAt: new Date(Date.UTC(2026, 11, 20, 20, 0, n)).toISOString(),
  urls: { imagen: `/i/${n}`, miniatura: `/m/${n}` },
});

const run = (actions: QueueAction[], from: QueueState = initialQueue) =>
  actions.reduce(queueReducer, from);
const ids = (state: QueueState) => state.order.map((item) => item.id.slice(-1));
const current = (state: QueueState) => state.currentId?.slice(-1);

describe('presentation-queue', () => {
  it('ordena de la más vieja a la más nueva y arranca por la primera', () => {
    const state = run([{ type: 'load', fotos: [foto(3), foto(1), foto(2)] }]);
    expect(ids(state)).toEqual(['1', '2', '3']);
    expect(current(state)).toBe('1');
  });

  it('da la vuelta al llegar al final y hacia atrás', () => {
    const state = run([{ type: 'load', fotos: [foto(1), foto(2)] }, { type: 'prev' }]);
    expect(current(state)).toBe('2');
    expect(current(run([{ type: 'next' }], state))).toBe('1');
  });

  it('las nuevas pasan a ser las siguientes, en orden de llegada, y después sigue el orden', () => {
    const state = run([
      { type: 'load', fotos: [foto(1), foto(2)] },
      { type: 'upsert', foto: foto(4) },
      { type: 'upsert', foto: foto(3) },
    ]);
    const seen: Array<string | undefined> = [];
    let cursor = state;
    for (let i = 0; i < 4; i += 1) {
      cursor = run([{ type: 'next' }], cursor);
      seen.push(current(cursor));
    }
    expect(seen).toEqual(['4', '3', '4', '1']);
  });

  it('quita una foto; si se mostraba, pasa a la siguiente en ese momento', () => {
    const base = run([{ type: 'load', fotos: [foto(1), foto(2), foto(3)] }, { type: 'next' }]);
    const state = run([{ type: 'remove', id: foto(2).id }], base);
    expect(ids(state)).toEqual(['1', '3']);
    expect(current(state)).toBe('3');
    expect(current(run([{ type: 'remove', id: foto(1).id }], state))).toBe('3');
  });

  it('vacía y vuelve a arrancar sola con la primera que llega', () => {
    const empty = run([
      { type: 'load', fotos: [foto(1)] },
      { type: 'remove', id: foto(1).id },
    ]);
    expect(empty.currentId).toBeNull();
    expect(current(run([{ type: 'upsert', foto: foto(2) }], empty))).toBe('2');
  });

  it('update solo cambia las que están; load conserva la actual si sigue', () => {
    const state = run([{ type: 'load', fotos: [foto(1), foto(2)] }, { type: 'next' }]);
    expect(run([{ type: 'update', foto: foto(3) }], state)).toBe(state);
    expect(current(run([{ type: 'load', fotos: [foto(2), foto(3)] }], state))).toBe('2');
    expect(current(run([{ type: 'load', fotos: [foto(3)] }], state))).toBe('3');
  });
});
