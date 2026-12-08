import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API_TIMEOUT } from '@/features/axios/constants/axios.constants';
import { api } from '@/features/axios/lib/axios.lib';
import { server } from '@/mocks/node';

describe('instancia de Axios', () => {
  it('usa /api, la cookie de sesión (withCredentials) y un timeout de 10 s', () => {
    expect(api.defaults.baseURL).toBe('/api');
    expect(api.defaults.withCredentials).toBe(true);
    expect(api.defaults.timeout).toBe(API_TIMEOUT);
    expect(API_TIMEOUT).toBe(10_000);
  });

  it('pide a /api/... y manda el body como JSON', async () => {
    let received: { url: string; contentType: string | null; body: unknown } | undefined;
    server.use(
      http.post('/api/eco', async ({ request }) => {
        received = {
          url: new URL(request.url).pathname,
          contentType: request.headers.get('content-type'),
          body: await request.json(),
        };
        return HttpResponse.json({
          statusCode: 201,
          title: 'Creado',
          message: 'Listo.',
          success: true,
          data: null,
        });
      }),
    );
    await api.post('/eco', { nombre: 'Ana' });
    expect(received?.url).toBe('/api/eco');
    expect(received?.contentType).toContain('application/json');
    expect(received?.body).toEqual({ nombre: 'Ana' });
  });
});
