import { formatTicket } from '@/lib/ticket';
import type { FotoAdmin } from '@/types/photos/photos.type';

/** `Autor · #047` */
export function authorLine(foto: Pick<FotoAdmin, 'autor'>): string {
  return `${foto.autor.nombre} · ${formatTicket(foto.autor.boleto)}`;
}

/** Ruta del ZIP del álbum: un enlace normal (el navegador maneja la descarga en streaming). */
export function albumZipUrl(eventoId: string): string {
  return `/api/eventos/${encodeURIComponent(eventoId)}/fotos/zip`;
}
