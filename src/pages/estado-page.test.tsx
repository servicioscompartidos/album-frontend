import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { healthDbDownHandler } from '@/mocks/handlers/health.handlers';
import { server } from '@/mocks/node';
import { renderApp } from '@/test/render-app';

describe('/estado', () => {
  it('muestra "API en línea", la base ok, el uptime y el ambiente con el health en 200', async () => {
    renderApp('/estado', { env: 'local' });
    expect(await screen.findByText('API en línea')).toBeInTheDocument();
    expect(await screen.findByText('ok')).toBeInTheDocument();
    expect(screen.getByText('42 s')).toBeInTheDocument();
    expect(screen.getByText('local')).toBeInTheDocument();
  });

  it('muestra la base "caída" con el 503', async () => {
    server.use(healthDbDownHandler);
    renderApp('/estado');
    expect(await screen.findByText('caída')).toBeInTheDocument();
    expect(screen.getByText('Servicio degradado')).toBeInTheDocument();
    // La API sigue viva: el liveness no toca la base.
    expect(await screen.findByText('API en línea')).toBeInTheDocument();
  });

  it('muestra "API sin respuesta" con el title y message del error si no hay red', async () => {
    server.use(
      http.get('/api/health/live', () => HttpResponse.error()),
      http.get('/api/health', () => HttpResponse.error()),
    );
    renderApp('/estado');
    expect(await screen.findByText('API sin respuesta')).toBeInTheDocument();
    expect(screen.getAllByText('Sin conexión').length).toBeGreaterThan(0);
  });

  it('"Actualizar" vuelve a consultar el health', async () => {
    let calls = 0;
    server.use(
      http.get('/api/health/live', () => {
        calls += 1;
        return HttpResponse.json({
          statusCode: 200,
          title: 'Servicio activo',
          message: 'El servicio está en funcionamiento.',
          success: true,
          data: { status: 'live', uptimeSeconds: 60 * calls },
        });
      }),
    );
    renderApp('/estado');
    expect(await screen.findByText('1 min')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /actualizar/i }));
    expect(await screen.findByText('2 min')).toBeInTheDocument();
  });
});
