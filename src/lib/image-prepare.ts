/**
 * Achica una foto en el navegador antes de subirla (sin dependencias: `createImageBitmap` y canvas).
 * Lado mayor de 2560 px (sin agrandar) y JPEG calidad 0,85. Si ya es un JPEG con el lado mayor
 * dentro del tope y pesa 1,5 MB o menos, se sube tal cual. El servidor igual la vuelve a codificar.
 */

export const MAX_SIDE = 2560;
export const JPEG_QUALITY = 0.85;
/** Un JPEG de hasta este peso (y dentro de `MAX_SIDE`) no se vuelve a codificar. */
export const KEEP_AS_IS_MAX_BYTES = 1.5 * 1024 * 1024;
/** Lado mayor de la vista previa de la fila (la foto de 2560 px no se dibuja en 64 px). */
export const PREVIEW_SIDE = 192;
const PREVIEW_QUALITY = 0.7;

export const NOT_AN_IMAGE_MESSAGE = 'Solo se pueden subir fotos.';
export const UNREADABLE_IMAGE_MESSAGE = 'No pudimos leer esta foto. Probá con otra.';

/** La persona eligió algo que no es una imagen (un video, un PDF). */
export class NotAnImageError extends Error {
  constructor() {
    super(NOT_AN_IMAGE_MESSAGE);
    this.name = 'NotAnImageError';
  }
}

/** Es una imagen, pero el navegador no la puede leer (una HEIC en Android, un archivo roto). */
export class UnreadableImageError extends Error {
  constructor() {
    super(UNREADABLE_IMAGE_MESSAGE);
    this.name = 'UnreadableImageError';
  }
}

/** Una imagen decodificada: sabe su tamaño (ya con la orientación EXIF) y dibujarse en otro tamaño. */
export interface DecodedImage {
  width: number;
  height: number;
  /** Dibuja la imagen en `width` x `height` y la codifica como JPEG. */
  toJpeg: (width: number, height: number, quality: number) => Promise<Blob>;
  /** Libera la memoria del bitmap. */
  close: () => void;
}

export interface ImageCodec {
  decode: (file: Blob) => Promise<DecodedImage>;
}

export interface PreparedImage {
  /** Lo que se sube. */
  blob: Blob;
  /** Vista previa chica para la fila; `null` si no se pudo generar. */
  preview: Blob | null;
  width: number;
  height: number;
  /** `true` si se subirá el archivo original sin tocarlo. */
  asIs: boolean;
}

/** Tamaño que entra en `maxSide` por el lado mayor, sin agrandar y sin deformar. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number = MAX_SIDE,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** ¿Se puede subir el archivo original sin volver a codificarlo? */
export function canKeepAsIs(file: Blob, width: number, height: number): boolean {
  return (
    file.type === 'image/jpeg' &&
    file.size <= KEEP_AS_IS_MAX_BYTES &&
    Math.max(width, height) <= MAX_SIDE
  );
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo codificar la imagen'))),
      'image/jpeg',
      quality,
    );
  });
}

/** El códec del navegador: `createImageBitmap` (respeta la orientación EXIF) y `OffscreenCanvas` o `canvas`. */
export const browserCodec: ImageCodec = {
  async decode(file) {
    if (typeof createImageBitmap !== 'function') throw new UnreadableImageError();
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      throw new UnreadableImageError();
    }
    return {
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
      toJpeg: async (width, height, quality) => {
        if (typeof OffscreenCanvas === 'function') {
          const canvas = new OffscreenCanvas(width, height);
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Sin canvas');
          // Un PNG con transparencia pasaría a negro al ser JPEG: se pinta de blanco antes.
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, width, height);
          context.drawImage(bitmap, 0, 0, width, height);
          return canvas.convertToBlob({ type: 'image/jpeg', quality });
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Sin canvas');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.drawImage(bitmap, 0, 0, width, height);
        const blob = await canvasToBlob(canvas, quality);
        // Libera el buffer del canvas (los teléfonos viejos tienen poca memoria).
        canvas.width = 0;
        canvas.height = 0;
        return blob;
      },
    };
  },
};

/**
 * Prepara una foto para subirla: rechaza lo que no es imagen (`NotAnImageError`) y lo que el
 * navegador no puede leer (`UnreadableImageError`); achica a 2560 px y JPEG 0,85 (o la deja tal
 * cual si ya está dentro de los topes) y genera una vista previa chica. Libera el bitmap siempre.
 */
export async function prepareImage(
  file: File,
  codec: ImageCodec = browserCodec,
): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) throw new NotAnImageError();
  const image = await codec.decode(file);
  try {
    const { width, height } = image;
    if (!(width > 0 && height > 0)) throw new UnreadableImageError();

    let blob: Blob = file;
    let size = { width, height };
    const asIs = canKeepAsIs(file, width, height);
    if (!asIs) {
      size = fitWithin(width, height);
      try {
        blob = await image.toJpeg(size.width, size.height, JPEG_QUALITY);
      } catch {
        throw new UnreadableImageError();
      }
    }

    let preview: Blob | null = null;
    try {
      const small = fitWithin(width, height, PREVIEW_SIDE);
      preview = await image.toJpeg(small.width, small.height, PREVIEW_QUALITY);
    } catch {
      preview = null;
    }
    return { blob, preview, width: size.width, height: size.height, asIs };
  } finally {
    image.close();
  }
}
