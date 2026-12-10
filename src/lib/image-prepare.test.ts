import { describe, expect, it, vi } from 'vitest';

import {
  canKeepAsIs,
  fitWithin,
  KEEP_AS_IS_MAX_BYTES,
  MAX_SIDE,
  NOT_AN_IMAGE_MESSAGE,
  NotAnImageError,
  prepareImage,
  UNREADABLE_IMAGE_MESSAGE,
  UnreadableImageError,
  type ImageCodec,
} from '@/lib/image-prepare';

function file(type: string, size = 1000, name = 'foto'): File {
  return new File([new Uint8Array(size)], name, { type });
}

/** Códec falso: una imagen de `width` x `height` que anota cada dibujo y si se cerró. */
function fakeCodec(width: number, height: number) {
  const draws: Array<{ width: number; height: number; quality: number }> = [];
  const close = vi.fn();
  const codec: ImageCodec = {
    decode: () =>
      Promise.resolve({
        width,
        height,
        close,
        toJpeg: (w, h, quality) => {
          draws.push({ width: w, height: h, quality });
          return Promise.resolve(new Blob(['jpeg'], { type: 'image/jpeg' }));
        },
      }),
  };
  return { codec, draws, close };
}

describe('fitWithin', () => {
  it('no agranda lo que ya entra', () => {
    expect(fitWithin(1600, 1200)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(MAX_SIDE, 100)).toEqual({ width: MAX_SIDE, height: 100 });
  });

  it('achica por el lado mayor sin deformar (apaisada y vertical)', () => {
    expect(fitWithin(5120, 2880)).toEqual({ width: 2560, height: 1440 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1920, height: 2560 });
  });

  it('nunca da una dimensión de 0', () => {
    expect(fitWithin(100_000, 10)).toEqual({ width: 2560, height: 1 });
  });

  it('acepta otro tope (la vista previa)', () => {
    expect(fitWithin(4000, 3000, 192)).toEqual({ width: 192, height: 144 });
  });
});

describe('canKeepAsIs', () => {
  it('solo un JPEG dentro de los dos topes (peso y lado mayor)', () => {
    expect(canKeepAsIs(file('image/jpeg', KEEP_AS_IS_MAX_BYTES), 2560, 1000)).toBe(true);
    expect(canKeepAsIs(file('image/jpeg', KEEP_AS_IS_MAX_BYTES + 1), 2560, 1000)).toBe(false);
    expect(canKeepAsIs(file('image/jpeg', 1000), 2561, 1000)).toBe(false);
    expect(canKeepAsIs(file('image/png', 1000), 800, 600)).toBe(false);
    expect(canKeepAsIs(file('image/webp', 1000), 800, 600)).toBe(false);
  });
});

describe('prepareImage', () => {
  it('rechaza lo que no es imagen sin decodificar', async () => {
    const decode = vi.fn();
    await expect(prepareImage(file('video/mp4'), { decode })).rejects.toBeInstanceOf(
      NotAnImageError,
    );
    await expect(prepareImage(file('application/pdf'), { decode })).rejects.toThrow(
      NOT_AN_IMAGE_MESSAGE,
    );
    expect(decode).not.toHaveBeenCalled();
  });

  it('una imagen que el navegador no puede leer da UnreadableImageError', async () => {
    const codec: ImageCodec = { decode: () => Promise.reject(new UnreadableImageError()) };
    await expect(prepareImage(file('image/heic'), codec)).rejects.toThrow(UNREADABLE_IMAGE_MESSAGE);
  });

  it('un JPEG chico se sube tal cual (solo se dibuja la vista previa)', async () => {
    const { codec, draws, close } = fakeCodec(2000, 1500);
    const original = file('image/jpeg', 800_000);
    const result = await prepareImage(original, codec);
    expect(result.asIs).toBe(true);
    expect(result.blob).toBe(original);
    expect(result.preview).not.toBeNull();
    expect(draws).toHaveLength(1);
    expect(draws[0]).toMatchObject({ width: 192, height: 144 });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('un JPEG grande (4000 x 3000) se achica a 2560 x 1920 con calidad 0,85', async () => {
    const { codec, draws } = fakeCodec(4000, 3000);
    const result = await prepareImage(file('image/jpeg', 6_000_000), codec);
    expect(result.asIs).toBe(false);
    expect(result.blob.type).toBe('image/jpeg');
    expect(result).toMatchObject({ width: 2560, height: 1920 });
    expect(draws[0]).toEqual({ width: 2560, height: 1920, quality: 0.85 });
  });

  it('un JPEG de lado chico pero pesado (más de 1,5 MB) se vuelve a codificar sin cambiar el tamaño', async () => {
    const { codec, draws } = fakeCodec(1600, 1200);
    const result = await prepareImage(file('image/jpeg', 3_000_000), codec);
    expect(result.asIs).toBe(false);
    expect(draws[0]).toEqual({ width: 1600, height: 1200, quality: 0.85 });
  });

  it('un PNG siempre pasa a JPEG', async () => {
    const { codec, draws } = fakeCodec(800, 600);
    const result = await prepareImage(file('image/png', 5000), codec);
    expect(result.asIs).toBe(false);
    expect(result.blob.type).toBe('image/jpeg');
    expect(draws[0]).toMatchObject({ width: 800, height: 600 });
  });

  it('si falla la vista previa igual devuelve la foto (preview null) y cierra el bitmap', async () => {
    const close = vi.fn();
    let calls = 0;
    const codec: ImageCodec = {
      decode: () =>
        Promise.resolve({
          width: 4000,
          height: 3000,
          close,
          toJpeg: () => {
            calls += 1;
            return calls === 1
              ? Promise.resolve(new Blob(['x'], { type: 'image/jpeg' }))
              : Promise.reject(new Error('sin memoria'));
          },
        }),
    };
    const result = await prepareImage(file('image/jpeg', 6_000_000), codec);
    expect(result.preview).toBeNull();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('si no puede codificar la foto, cierra el bitmap y da UnreadableImageError', async () => {
    const close = vi.fn();
    const codec: ImageCodec = {
      decode: () =>
        Promise.resolve({
          width: 4000,
          height: 3000,
          close,
          toJpeg: () => Promise.reject(new Error('sin memoria')),
        }),
    };
    await expect(prepareImage(file('image/png'), codec)).rejects.toBeInstanceOf(
      UnreadableImageError,
    );
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('una imagen de 0 x 0 no se puede leer', async () => {
    const { codec } = fakeCodec(0, 0);
    await expect(prepareImage(file('image/png'), codec)).rejects.toBeInstanceOf(
      UnreadableImageError,
    );
  });
});
