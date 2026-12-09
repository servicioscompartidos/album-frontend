import { toast } from 'sonner';

/** Copia un texto al portapapeles y avisa con un Sonner. */
export async function copyToClipboard(text: string, successMessage: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
  } catch {
    toast.error('No pudimos copiar', { description: 'Copiá el enlace a mano.' });
  }
}
