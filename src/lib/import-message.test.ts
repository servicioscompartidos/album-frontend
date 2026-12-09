import { describe, expect, it } from 'vitest';

import { buildImportMessage } from '@/lib/import-message';

const counts = (creadas: number, yaExistian: number, invalidas: number, repetidas = 0) => ({
  creadas,
  yaExistian,
  invalidas,
  repetidas,
});

describe('buildImportMessage (igual que el evento `fin` del contrato)', () => {
  it.each([
    [
      counts(11500, 480, 12, 8),
      'Se agregaron 11500 contactos. 480 ya existían y 20 filas se saltearon.',
    ],
    [counts(1, 1, 1), 'Se agregó 1 contacto. 1 ya existía y 1 fila se salteó.'],
    [counts(30, 5, 0), 'Se agregaron 30 contactos. 5 ya existían.'],
    [counts(30, 0, 0), 'Se agregaron 30 contactos.'],
    [counts(0, 480, 0), 'No se agregó ningún contacto. 480 ya existían.'],
    [counts(0, 0, 0), 'No se agregó ningún contacto.'],
    [counts(0, 0, 20), 'No se agregó ningún contacto. 20 filas se saltearon.'],
  ])('%j', (importacion, message) => {
    expect(buildImportMessage(importacion)).toBe(message);
  });
});
