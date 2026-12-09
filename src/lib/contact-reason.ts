import { formatDateTime } from '@/lib/format';
import type { Contacto } from '@/types/contacts/contacts.type';

/** Motivo de la desactivación con su fecha ("Desactivado manualmente · 8 dic 2026, 09:30"). */
export function contactReason(contacto: Contacto): string {
  if (contacto.status === 'activo' || !contacto.deactivationReason) return '—';
  const date = contacto.deactivatedAt ? formatDateTime(contacto.deactivatedAt) : '';
  return date ? `${contacto.deactivationReason} · ${date}` : contacto.deactivationReason;
}
