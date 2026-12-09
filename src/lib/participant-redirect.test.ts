import { describe, expect, it } from 'vitest';

import { resolveParticipantRedirect } from '@/lib/participant-redirect';

describe('resolveParticipantRedirect', () => {
  it.each([
    ['/evento/demo', '/evento/demo'],
    ['/evento/demo/album', '/evento/demo/album'],
    ['/evento/demo/subir?x=1', '/evento/demo/subir?x=1'],
    ['/f/abc123', '/f/abc123'],
  ])('acepta la página del evento %s', (redirect, expected) => {
    expect(resolveParticipantRedirect(redirect)).toBe(expected);
  });

  it.each([
    [undefined],
    [''],
    ['/'],
    ['/evento'],
    ['/evento/'],
    ['/e/demo/album'],
    ['/e/demo'],
    ['/eventos'],
    ['/admin/eventos'],
    ['https://otro.sitio/evento/demo'],
    ['//otro.sitio/evento/demo'],
    ['/\\otro.sitio'],
    ['/evento/demo\\..\\otro'],
    ['/evento/demo\n'],
    ['javascript:alert(1)'],
  ])('ignora %s', (redirect) => {
    expect(resolveParticipantRedirect(redirect)).toBeNull();
  });
});
