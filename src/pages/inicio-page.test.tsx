import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/mocks/node';
import { participantMeOptions } from '@/queries/participants/participants.queries';
import { useModalUnauthorizedStore } from '@/store/modal-unauthorized.store';
import { useParticipantStore } from '@/store/participant.store';
import { registerPhone } from '@/test/participant';
import { renderApp } from '@/test/render-app';

describe('/ con registro: listado de álbumes', () => {
  it('muestra el saludo, "Álbumes" y el estado vacío', async () => {
    registerPhone();
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbumes' })).toBeInTheDocument();
    expect(screen.getByText('Hola, María')).toBeInTheDocument();
    expect(
      screen.getByText('Todavía no hay álbumes. Cuando haya un evento, aparece acá.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Número de identidad')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('valida el registro guardado con GET /participantes/me y el X-Device-Token', async () => {
    registerPhone();
    let deviceToken: string | null = null;
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/participantes/me')) {
        deviceToken = request.headers.get('x-device-token');
      }
    });
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Álbumes' });
    expect(deviceToken).toBe(useParticipantStore.getState().token);
    server.events.removeAllListeners();
  });

  it('si me responde 401, borra el registro y muestra el formulario (sin el modal del Admin)', async () => {
    registerPhone('token-que-ya-no-vale');
    const { queryClient } = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument();
    expect(useParticipantStore.getState()).toMatchObject({ token: null, participante: null });
    expect(useModalUnauthorizedStore.getState().isOpen).toBe(false);
    expect(queryClient.getQueryData(participantMeOptions().queryKey)).toBeUndefined();
  });

  it('sin conexión, confía en el registro guardado y muestra el listado', async () => {
    registerPhone();
    server.use(http.get('/api/participantes/me', () => HttpResponse.error()));
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbumes' })).toBeInTheDocument();
    expect(useParticipantStore.getState().token).not.toBeNull();
  });

  it('un 500 tampoco borra el registro', async () => {
    registerPhone();
    server.use(
      http.get('/api/participantes/me', () =>
        HttpResponse.json(
          { statusCode: 500, title: 'Error', message: 'Falló.', success: false, data: null },
          { status: 500 },
        ),
      ),
    );
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbumes' })).toBeInTheDocument();
    expect(useParticipantStore.getState().token).not.toBeNull();
  });

  it('"Cambiar de persona" borra el registro y vuelve al formulario', async () => {
    registerPhone();
    renderApp('/');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: '¿No sos vos? Cambiar de persona' }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument();
    expect(useParticipantStore.getState()).toMatchObject({ token: null, participante: null });
  });

  it('después de cambiar de persona, el nuevo registro muestra su nombre', async () => {
    registerPhone();
    renderApp('/');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: '¿No sos vos? Cambiar de persona' }),
    );
    await user.type(await screen.findByLabelText('Número de identidad'), '0802199900001');
    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Torres');
    await user.click(screen.getByRole('button', { name: 'Registrarse' }));
    expect(await screen.findByText('Hola, Ana')).toBeInTheDocument();
    await waitFor(() =>
      expect(useParticipantStore.getState().participante?.identidad).toBe('0802-1999-00001'),
    );
  });
});
