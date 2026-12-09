import { RESERVED_SLUGS } from '@/schemas/events/events.schema';

/** Máximo de caracteres de un slug (el mismo del backend). */
export const SLUG_MAX_LENGTH = 60;

/**
 * Slug que el backend generaría a partir del nombre: minúsculas, sin tildes, `ñ` → `n`, todo lo
 * que no sea `[a-z0-9]` → guion, guiones colapsados y recortado a 60. Si queda de menos de 3 caracteres o es una palabra reservada, se le antepone
 * `evento-`. (No sabe si ya existe: el
 * backend agrega `-2`, `-3`… en ese caso.)
 */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '');
  if (slug === '') return '';
  const reserved = (RESERVED_SLUGS as readonly string[]).includes(slug);
  return slug.length < 3 || reserved ? `evento-${slug}`.slice(0, SLUG_MAX_LENGTH) : slug;
}

/** Un slug armado a mano: minúsculas y guiones, sin espacios ni símbolos (mientras se escribe). */
export function sanitizeSlugInput(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, SLUG_MAX_LENGTH);
}
