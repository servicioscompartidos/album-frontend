import { describe, expect, it } from 'vitest';

import { newUploadId } from '@/lib/upload-id';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** `crypto` de un contexto no seguro (HTTP): tiene `getRandomValues` pero no `randomUUID`. */
function insecureCrypto(fill: number): Crypto {
  return {
    getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
      if (array) new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(fill);
      return array;
    },
  } as unknown as Crypto;
}

describe('newUploadId', () => {
  it('sin crypto.randomUUID arma un UUID v4 válido con getRandomValues', () => {
    expect(newUploadId(insecureCrypto(0xff))).toMatch(UUID_V4);
    expect(newUploadId(insecureCrypto(0x00))).toMatch(UUID_V4);
  });

  it('el UUID de reserva cambia con los bytes al azar', () => {
    expect(newUploadId(insecureCrypto(0x11))).not.toBe(newUploadId(insecureCrypto(0x22)));
  });

  it('con crypto.randomUUID usa ese', () => {
    const cryptoApi = {
      randomUUID: () => '11111111-1111-4111-8111-111111111111',
    } as unknown as Crypto;
    expect(newUploadId(cryptoApi)).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('con el crypto real da UUID v4 distintos', () => {
    const a = newUploadId();
    expect(a).toMatch(UUID_V4);
    expect(newUploadId()).not.toBe(a);
  });
});
