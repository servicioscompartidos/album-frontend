import { describe, expect, it } from 'vitest';

import { sanitizeSlugInput, slugify } from '@/lib/event-slug';

describe('slugify', () => {
  it('genera la dirección como el backend', () => {
    expect(slugify('Fiesta de Fin de Año 2026')).toBe('fiesta-de-fin-de-ano-2026');
  });

  it('quita tildes, convierte la ñ y colapsa espacios y símbolos', () => {
    expect(slugify('  Año   Nuevo: ¡Niño & Mañana!  ')).toBe('ano-nuevo-nino-manana');
    expect(slugify('Café—Olé')).toBe('cafe-ole');
  });

  it('recorta a 60 sin dejar guion al final', () => {
    const slug = slugify(`${'a'.repeat(59)} bbb`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith('-')).toBe(false);
  });

  it('antepone evento- si es muy corto o reservado', () => {
    expect(slugify('Admin')).toBe('evento-admin');
    expect(slugify('Ab')).toBe('evento-ab');
  });

  it('devuelve vacío si no queda nada', () => {
    expect(slugify('¡¡¡')).toBe('');
  });
});

describe('sanitizeSlugInput', () => {
  it('deja minúsculas, dígitos y guiones', () => {
    expect(sanitizeSlugInput('Mi Evento_2026')).toBe('mi-evento-2026');
    expect(sanitizeSlugInput('a--b')).toBe('a-b');
  });
});
