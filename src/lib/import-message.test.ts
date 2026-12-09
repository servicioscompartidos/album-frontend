import { describe, expect, it } from 'vitest';

import { buildImportMessage } from '@/lib/import-message';

describe('buildImportMessage (igual que el evento `fin` del contrato)', () => {
  it.each([
    [
      { agregados: 11500, yaEnLista: 480 },
      'Se agregaron 11500 participantes a la lista (480 ya estaban).',
    ],
    [{ agregados: 1, yaEnLista: 1 }, 'Se agregó 1 participante a la lista (1 ya estaba).'],
    [{ agregados: 30, yaEnLista: 0 }, 'Se agregaron 30 participantes a la lista.'],
    [
      { agregados: 0, yaEnLista: 480 },
      'No se agregó ningún participante a la lista (480 ya estaban).',
    ],
    [{ agregados: 0, yaEnLista: 0 }, 'No se agregó ningún participante a la lista.'],
  ])('%j', (importacion, message) => {
    expect(buildImportMessage(importacion)).toBe(message);
  });
});
