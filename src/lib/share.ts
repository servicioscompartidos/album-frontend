import { copyToClipboard } from '@/lib/clipboard';

/** Comparte un enlace con el menú del teléfono; si no existe `navigator.share`, lo copia con el toast `Enlace copiado`. */
export async function shareLink(url: string, title: string): Promise<void> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
    } catch {
      // La persona cerró el menú: no hay nada que avisar.
    }
    return;
  }
  await copyToClipboard(url, 'Enlace copiado');
}
