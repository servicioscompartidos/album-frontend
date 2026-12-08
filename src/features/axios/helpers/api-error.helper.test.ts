import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { notFoundBody } from '@/mocks/handlers/health.handlers';
import { server } from '@/mocks/node';
import { getHealthLive } from '@/services/core/health.service';
import { api } from '@/features/axios/lib/axios.lib';

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba un error');
}

describe('getApiErrorInfo', () => {
  it('el service devuelve data validado con el esquema del contrato', async () => {
    await expect(getHealthLive()).resolves.toEqual({ status: 'live', uptimeSeconds: 42 });
  });

  it('lee title, message y data de un ApiError del servidor', async () => {
    server.use(http.get('/api/no-existe', () => HttpResponse.json(notFoundBody, { status: 404 })));
    const info = getApiErrorInfo(await caught(api.get('/no-existe')));
    expect(info).toEqual({
      status: 404,
      title: 'No encontrado',
      message: 'No existe la ruta GET /api/no-existe.',
      data: null,
      kind: 'server',
    });
  });

  it('conserva data en los errores de validación', async () => {
    const issues = [{ path: 'nombre', message: 'Requerido' }];
    server.use(
      http.post('/api/contactos', () =>
        HttpResponse.json(
          {
            statusCode: 400,
            title: 'Datos inválidos',
            message: 'Revisa los campos marcados.',
            success: false,
            data: issues,
          },
          { status: 400 },
        ),
      ),
    );
    const info = getApiErrorInfo(await caught(api.post('/contactos', {})));
    expect(info.status).toBe(400);
    expect(info.data).toEqual(issues);
  });

  it('un error de red da "Sin conexión" con status 0', async () => {
    server.use(http.get('/api/health/live', () => HttpResponse.error()));
    const info = getApiErrorInfo(await caught(getHealthLive()));
    expect(info.status).toBe(0);
    expect(info.title).toBe('Sin conexión');
    expect(info.message).toMatch(/intenta de nuevo/i);
    expect(info.kind).toBe('network');
  });

  it('una respuesta que no cumple el esquema da "Respuesta inesperada"', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    server.use(
      http.get('/api/health/live', () =>
        HttpResponse.json({
          statusCode: 200,
          title: 'Servicio activo',
          message: 'El servicio está en funcionamiento.',
          success: true,
          data: { status: 'live', uptimeSeconds: 'mucho' },
        }),
      ),
    );
    const info = getApiErrorInfo(await caught(getHealthLive()));
    expect(info.title).toBe('Respuesta inesperada');
    expect(info.kind).toBe('invalid-response');
    // En desarrollo (vitest corre con DEV=true) el detalle va a la consola.
    expect(consoleError).toHaveBeenCalled();
  });

  it('una respuesta sin la convención ApiResponse da "Respuesta inesperada"', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server.use(http.get('/api/health/live', () => HttpResponse.text('<html></html>')));
    const info = getApiErrorInfo(await caught(getHealthLive()));
    expect(info.title).toBe('Respuesta inesperada');
  });

  it('un 502 sin cuerpo de la API (el backend no está) da "Servidor no disponible"', async () => {
    server.use(
      http.get('/api/health/live', () => HttpResponse.text('Bad Gateway', { status: 502 })),
    );
    const info = getApiErrorInfo(await caught(getHealthLive()));
    expect(info.title).toBe('Servidor no disponible');
    expect(info.status).toBe(502);
  });

  it('cualquier otro error da "Algo salió mal"', () => {
    expect(getApiErrorInfo(new Error('bug')).kind).toBe('unknown');
  });
});
