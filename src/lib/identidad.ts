/** Dígitos de una identidad de Honduras (4-4-5). */
export const IDENTIDAD_DIGITS = 13;

/** Largo con guiones: `0000-0000-00000`. */
export const IDENTIDAD_MASKED_LENGTH = 15;

/**
 * Máscara de la identidad mientras se escribe: deja solo los dígitos (hasta 13) y pone los
 * guiones en su lugar (`0801199704643` → `0801-1997-04643`). Acepta lo pegado con o sin guiones.
 */
export function maskIdentidad(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, IDENTIDAD_DIGITS);
  if (digits.length <= 4) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

/**
 * Filtro del nombre mientras se escribe: solo letras (con tildes, `ñ` y `ü`) y espacios. Saca
 * números y símbolos, también de lo pegado (`Ana2 Torres!` → `Ana Torres`).
 */
export function filterName(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, '');
}

/** Primer nombre, para el saludo ("Ana Torres" → "Ana"). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}
