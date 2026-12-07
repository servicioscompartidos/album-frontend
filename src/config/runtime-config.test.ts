import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { loadRuntimeConfig } from '@/config/runtime-config';
import { server } from '@/mocks/node';

describe('loadRuntimeConfig', () => {
  it('lee el ambiente de /config.json', async () => {
    server.use(http.get('/config.json', () => HttpResponse.json({ env: 'pruebas' })));
    await expect(loadRuntimeConfig()).resolves.toEqual({ env: 'pruebas' });
  });

  it('funciona como prod si /config.json no carga', async () => {
    server.use(http.get('/config.json', () => new HttpResponse(null, { status: 404 })));
    await expect(loadRuntimeConfig()).resolves.toEqual({ env: 'prod' });
  });

  it('funciona como prod si /config.json no cumple el esquema', async () => {
    server.use(http.get('/config.json', () => HttpResponse.json({ env: 'otro' })));
    await expect(loadRuntimeConfig()).resolves.toEqual({ env: 'prod' });
  });
});
