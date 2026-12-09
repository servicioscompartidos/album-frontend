import type { Importacion } from '@/types/contacts/contacts.type';

/**
 * Mensaje del resultado de una importación, con la misma redacción que el evento `fin` del backend
 * (singular/plural y sin las partes en cero). Se usa si el resultado llega por GET (stream cortado)
 * en lugar de por `fin`.
 */
export function buildImportMessage(
  importacion: Pick<Importacion, 'creadas' | 'yaExistian' | 'invalidas' | 'repetidas'>,
): string {
  const { creadas, yaExistian } = importacion;
  const skipped = importacion.invalidas + importacion.repetidas;

  let first: string;
  if (creadas === 0) first = 'No se agregó ningún contacto.';
  else if (creadas === 1) first = 'Se agregó 1 contacto.';
  else first = `Se agregaron ${creadas} contactos.`;

  const rest: string[] = [];
  if (yaExistian > 0) rest.push(yaExistian === 1 ? '1 ya existía' : `${yaExistian} ya existían`);
  if (skipped > 0) rest.push(skipped === 1 ? '1 fila se salteó' : `${skipped} filas se saltearon`);

  return rest.length > 0 ? `${first} ${rest.join(' y ')}.` : first;
}
