import { describe, expect, it } from 'vitest';

import { formatTicket } from '@/lib/ticket';

describe('formatTicket', () => {
  it.each([
    [1, '#001'],
    [12, '#012'],
    [123, '#123'],
    [1234, '#1234'],
  ])('%i -> %s', (boleto, text) => {
    expect(formatTicket(boleto)).toBe(text);
  });
});
