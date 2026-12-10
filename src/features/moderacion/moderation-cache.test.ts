import { describe, expect, it } from 'vitest';

import {
  applyAdminChange,
  belongsTo,
  flattenAdmin,
  type AdminListData,
} from '@/features/moderacion/moderation-cache';
import type { FotoAdmin } from '@/types/photos/photos.type';

function foto(n: number, oculta = false): FotoAdmin {
  const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  return {
    id,
    descripcion: null,
    ancho: 10,
    alto: 10,
    autor: { nombre: 'Ana', boleto: 1 },
    createdAt: new Date(Date.UTC(2026, 11, 1, 10, n)).toISOString(),
    urls: { imagen: `/api/fotos/${id}/imagen`, miniatura: `/api/fotos/${id}/miniatura` },
    oculta,
    ocultaEn: oculta ? '2026-12-02T00:00:00.000Z' : null,
  };
}

const RESUMEN = { total: 0, visibles: 0, ocultas: 0 };
const list = (...fotos: FotoAdmin[]): AdminListData => ({
  pageParams: [undefined],
  pages: [{ fotos, siguienteCursor: null, resumen: RESUMEN, ultimoCambio: 1 }],
});
const ids = (data: AdminListData) => flattenAdmin(data).map((item) => item.id);

describe('applyAdminChange', () => {
  it('belongsTo respeta el filtro', () => {
    expect(belongsTo('todas', foto(1, true))).toBe(true);
    expect(belongsTo('visibles', foto(1, true))).toBe(false);
    expect(belongsTo('ocultas', foto(1, true))).toBe(true);
  });

  it('una foto nueva entra arriba y avisa; es idempotente', () => {
    const base = list(foto(2), foto(1));
    const nueva = foto(3);
    const first = applyAdminChange(base, 'todas', {
      type: 'foto-nueva',
      id: nueva.id,
      foto: nueva,
    });
    expect(ids(first.data)[0]).toBe(nueva.id);
    expect(first.enteredTop).toBe(nueva.id);
    const second = applyAdminChange(first.data, 'todas', {
      type: 'foto-nueva',
      id: nueva.id,
      foto: nueva,
    });
    expect(ids(second.data)).toEqual(ids(first.data));
    expect(second.enteredTop).toBeNull();
  });

  it('ocultar la saca de "visibles" y la deja marcada en "todas"', () => {
    const hidden = foto(2, true);
    const change = { type: 'foto-oculta', id: hidden.id, foto: hidden } as const;
    const visibles = applyAdminChange(list(foto(2), foto(1)), 'visibles', change);
    expect(ids(visibles.data)).toEqual([foto(1).id]);
    const todas = applyAdminChange(list(foto(2), foto(1)), 'todas', change);
    expect(flattenAdmin(todas.data)[0]?.oculta).toBe(true);
  });

  it('mostrar una oculta la mete en "visibles" por fecha', () => {
    const shown = foto(2);
    const result = applyAdminChange(list(foto(3), foto(1)), 'visibles', {
      type: 'foto-visible',
      id: shown.id,
      foto: shown,
    });
    expect(ids(result.data)).toEqual([foto(3).id, shown.id, foto(1).id]);
    expect(result.enteredTop).toBeNull();
  });

  it('eliminar la quita; una descripción de una foto no cargada se ignora', () => {
    const removed = applyAdminChange(list(foto(2), foto(1)), 'todas', {
      type: 'foto-eliminada',
      id: foto(2).id,
      foto: null,
    });
    expect(ids(removed.data)).toEqual([foto(1).id]);
    const other = foto(9);
    const ignored = applyAdminChange(list(foto(2)), 'todas', {
      type: 'foto-actualizada',
      id: other.id,
      foto: other,
    });
    expect(ids(ignored.data)).toEqual([foto(2).id]);
  });
});
