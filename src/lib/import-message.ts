import type { Importacion } from '@/types/participants/event-participants.type';

/**
 * Mensaje del resultado de una importación, con la misma redacción que el evento `fin` del backend
 * (singular/plural y sin la parte en cero): `Se agregaron 30 participantes a la lista (5 ya
 * estaban).` Se usa si el resultado llega por GET (stream cortado) en lugar de por `fin`.
 */
export function buildImportMessage(
  importacion: Pick<Importacion, 'agregados' | 'yaEnLista'>,
): string {
  const { agregados, yaEnLista } = importacion;
  let first: string;
  if (agregados === 0) first = 'No se agregó ningún participante a la lista';
  else if (agregados === 1) first = 'Se agregó 1 participante a la lista';
  else first = `Se agregaron ${agregados} participantes a la lista`;

  if (yaEnLista === 0) return `${first}.`;
  return `${first} (${yaEnLista === 1 ? '1 ya estaba' : `${yaEnLista} ya estaban`}).`;
}
