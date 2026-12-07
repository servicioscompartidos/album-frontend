import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ApiClientError, apiGet, apiPost } from '@/api/client';
import { healthLiveDataSchema } from '@/api/contracts/core';
import { notFoundBody } from '@/mocks/handlers/health';
import { server } from '@/mocks/node';

async function catchError(promise: Promise<unknown>): Promise<ApiClientError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiClientError) return error;
    throw error;
  }
  throw new Error('Se esperaba un ApiClientError');
}

describe('cliente HTTP', () => {
  it('devuelve data validado con el esquema del contrato', async () => {
    const data = await apiGet('/api/health/live', healthLiveDataSchema);
    expect(data).toEqual({ status: 'live', uptimeSeconds: 42 });
  });

  it('envía credentials, Accept y el body como JSON', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    server.use(
      http.post('/api/eco', async ({ request }) => {
        return HttpResponse.json({
          statusCode: 201,
          title: 'Creado',
          message: 'Listo.',
          success: true,
          data: await request.json(),
        });
      }),
    );
    const data = await apiPost('/api/eco', { nombre: 'Ana' }, z.object({ nombre: z.string() }));
    expect(data).toEqual({ nombre: 'Ana' });
    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('include');
    expect(init?.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
    expect(init?.body).toBe(JSON.stringify({ nombre: 'Ana' }));
  });

  it('convierte un ApiError del servidor en ApiClientError', async () => {
    server.use(http.get('/api/no-existe', () => HttpResponse.json(notFoundBody, { status: 404 })));
    const error = await catchError(apiGet('/api/no-existe', z.null()));
    expect(error.statusCode).toBe(404);
    expect(error.title).toBe('No encontrado');
    expect(error.message).toBe('No existe la ruta GET /api/no-existe.');
    expect(error.data).toBeNull();
    expect(error.kind).toBe('server');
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
    const error = await catchError(apiPost('/api/contactos', {}, z.null()));
    expect(error.statusCode).toBe(400);
    expect(error.data).toEqual(issues);
  });

  it('un error de red da "Sin conexión" con statusCode 0', async () => {
    server.use(http.get('/api/health/live', () => HttpResponse.error()));
    const error = await catchError(apiGet('/api/health/live', healthLiveDataSchema));
    expect(error.statusCode).toBe(0);
    expect(error.title).toBe('Sin conexión');
    expect(error.message).toMatch(/intenta de nuevo/i);
    expect(error.kind).toBe('network');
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
    const error = await catchError(apiGet('/api/health/live', healthLiveDataSchema));
    expect(error.title).toBe('Respuesta inesperada');
    expect(error.kind).toBe('invalid-response');
    // En desarrollo (vitest corre con DEV=true) el detalle va a la consola.
    expect(consoleError).toHaveBeenCalled();
  });

  it('una respuesta sin la convención ApiResponse da "Respuesta inesperada"', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server.use(http.get('/api/health/live', () => HttpResponse.text('<html></html>')));
    const error = await catchError(apiGet('/api/health/live', healthLiveDataSchema));
    expect(error.title).toBe('Respuesta inesperada');
  });

  it('rechaza rutas que no son /api/...', async () => {
    await expect(apiGet('https://otro.sitio/api/x', z.null())).rejects.toThrow(/rutas relativas/);
  });
});
