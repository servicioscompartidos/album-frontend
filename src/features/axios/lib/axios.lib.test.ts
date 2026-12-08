import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API_TIMEOUT } from '@/features/axios/constants/axios.constants';
import { api } from '@/features/axios/lib/axios.lib';
import { server } from '@/mocks/node';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';
import { useParticipantStore } from '@/store/participant.store';
import { registerPhone } from '@/test/participant';

async function settle(promise: Promise<unknown>): Promise<void> {
  await promise.catch(() => undefined);
}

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

  it('manda X-Device-Token solo si el teléfono está registrado', async () => {
    const received: Array<string | null> = [];
    server.use(
      http.get('/api/eco', ({ request }) => {
        received.push(request.headers.get('x-device-token'));
        return HttpResponse.json({
          statusCode: 200,
          title: 'Ok',
          message: 'Ok.',
          success: true,
          data: null,
        });
      }),
    );
    await api.get('/eco');
    registerPhone('token-del-telefono');
    await api.get('/eco');
    expect(received).toEqual([null, 'token-del-telefono']);
  });

  it('un 401 de un endpoint del participante borra el registro, sin el modal del Admin', async () => {
    registerPhone('token-que-ya-no-vale');
    await settle(api.get('/participantes/me'));
    expect(useParticipantStore.getState()).toMatchObject({ token: null, participante: null });
    expect(useModalUnauthorizedStore.getState().isOpen).toBe(false);
  });

  it('un 401 de un endpoint de gestión abre el modal y no toca el registro', async () => {
    registerPhone();
    server.use(
      http.get('/api/admin/eventos', () =>
        HttpResponse.json(
          {
            statusCode: 401,
            title: 'Sesión expirada',
            message: 'Tu sesión terminó.',
            success: false,
            data: null,
          },
          { status: 401 },
        ),
      ),
    );
    await settle(api.get('/admin/eventos'));
    expect(useModalUnauthorizedStore.getState().isOpen).toBe(true);
    expect(useParticipantStore.getState().token).not.toBeNull();
  });
});
