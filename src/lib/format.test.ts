import { describe, expect, it } from 'vitest';

import { formatTime, formatUptime } from '@/lib/format';

describe('formatUptime', () => {
  it.each([
    [0, '0 s'],
    [42, '42 s'],
    [60, '1 min'],
    [303, '5 min 3 s'],
    [7500, '2 h 5 min'],
    [86_400, '1 d'],
    [273_600, '3 d 4 h'],
  ])('%i s → %s', (seconds, expected) => {
    expect(formatUptime(seconds)).toBe(expected);
  });
});

describe('formatTime', () => {
  it('muestra la hora local con a. m. / p. m.', () => {
    const normalize = (text: string) => text.replace(/\s/g, ' ');
    expect(normalize(formatTime(new Date(2026, 11, 9, 19, 42).toISOString()))).toBe('7:42 p. m.');
    expect(normalize(formatTime(new Date(2026, 11, 9, 9, 5).toISOString()))).toBe('9:05 a. m.');
  });

  it('una fecha inválida da vacío', () => {
    expect(formatTime('no es una fecha')).toBe('');
  });
});
