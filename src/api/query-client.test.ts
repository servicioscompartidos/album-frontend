import { describe, expect, it } from 'vitest';

import { ApiClientError } from '@/api/client';
import { retryDelay, shouldRetry } from '@/api/query-client';

const error = (statusCode: number, kind: ApiClientError['kind'] = 'server') =>
  new ApiClientError({ statusCode, title: 't', message: 'm', kind });

describe('reglas de reintento', () => {
  it('no reintenta los 4xx', () => {
    expect(shouldRetry(0, error(400))).toBe(false);
    expect(shouldRetry(0, error(404))).toBe(false);
  });

  it('reintenta hasta 3 veces los errores de red y los 5xx', () => {
    expect(shouldRetry(0, error(0, 'network'))).toBe(true);
    expect(shouldRetry(2, error(500))).toBe(true);
    expect(shouldRetry(3, error(503))).toBe(false);
  });

  it('no reintenta respuestas que no cumplen el contrato', () => {
    expect(shouldRetry(0, error(200, 'invalid-response'))).toBe(false);
  });

  it('espera cada vez más', () => {
    expect(retryDelay(0)).toBeLessThan(retryDelay(1));
    expect(retryDelay(1)).toBeLessThan(retryDelay(2));
  });
});
