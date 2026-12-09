import { describe, expect, it } from 'vitest';

import {
  EVENT_DATE_MESSAGE,
  EVENT_NAME_MESSAGE,
  EVENT_SLUG_MESSAGE,
  eventFormSchema,
} from '@/schemas/events/events.schema';

const valid = { name: 'Fiesta de fin de año', eventDate: '2026-12-20', description: '', slug: '' };

function messages(input: unknown): string[] {
  const result = eventFormSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('eventFormSchema', () => {
  it('acepta un evento sin descripción ni dirección', () => {
    expect(eventFormSchema.safeParse(valid).success).toBe(true);
  });

  it('recorta el nombre y exige de 3 a 120 caracteres', () => {
    expect(eventFormSchema.parse({ ...valid, name: '  Fiesta  ' }).name).toBe('Fiesta');
    expect(messages({ ...valid, name: ' ab ' })).toContain(EVENT_NAME_MESSAGE);
    expect(messages({ ...valid, name: 'a'.repeat(121) })).toContain(EVENT_NAME_MESSAGE);
  });

  it('exige una fecha válida', () => {
    expect(messages({ ...valid, eventDate: '' })).toContain(EVENT_DATE_MESSAGE);
    expect(messages({ ...valid, eventDate: '2026-02-31' })).toContain(EVENT_DATE_MESSAGE);
  });

  it('valida la dirección cuando se escribe', () => {
    expect(eventFormSchema.safeParse({ ...valid, slug: 'fiesta-2026' }).success).toBe(true);
    for (const slug of [
      'ab',
      '-fiesta',
      'fiesta-',
      'fi--esta',
      'Fiesta',
      'admin',
      'api',
      'nuevo',
    ]) {
      expect(messages({ ...valid, slug }), slug).toContain(EVENT_SLUG_MESSAGE);
    }
  });

  it('limita la descripción a 500', () => {
    expect(messages({ ...valid, description: 'a'.repeat(501) })).toHaveLength(1);
  });
});
