import { describe, expect, it } from 'vitest';

import { formatUptime } from '@/lib/format';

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
