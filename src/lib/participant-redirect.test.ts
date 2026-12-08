import { describe, expect, it } from 'vitest';

import { resolveParticipantRedirect } from '@/lib/participant-redirect';

describe('resolveParticipantRedirect', () => {
  it.each([
    ['/e/demo', '/e/demo'],
    ['/e/demo/album', '/e/demo/album'],
    ['/e/demo/subir?x=1', '/e/demo/subir?x=1'],
    ['/f/abc123', '/f/abc123'],
  ])('acepta la página del evento %s', (redirect, expected) => {
    expect(resolveParticipantRedirect(redirect)).toBe(expected);
  });

  it.each([
    [undefined],
    [''],
    ['/'],
    ['/e'],
    ['/e/'],
    ['/eventos'],
    ['/admin/eventos'],
    ['https://otro.sitio/e/demo'],
    ['//otro.sitio/e/demo'],
    ['/\\otro.sitio'],
    ['/e/demo\\..\\otro'],
    ['/e/demo\n'],
    ['javascript:alert(1)'],
  ])('ignora %s', (redirect) => {
    expect(resolveParticipantRedirect(redirect)).toBeNull();
  });
});
