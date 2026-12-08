import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { registroTooManyAttemptsHandler } from '@/mocks/handlers/participants.handlers';
import { server } from '@/mocks/node';
import { PARTICIPANT_STORAGE_KEY, useParticipantStore } from '@/store/participant.store';
import { renderApp } from '@/test/render-app';

async function fillAndSubmit(name: string, identidad: string) {
  const user = userEvent.setup();
  const nameInput = await screen.findByLabelText('Nombre');
  if (name) await user.type(nameInput, name);
  if (identidad) await user.type(screen.getByLabelText('Identidad'), identidad);
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  return user;
}

describe('/ sin registro: formulario', () => {
  it('muestra nombre, identidad con máscara, el aviso de privacidad y "Entrar"', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Registrate' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Logo UNO' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('autocomplete', 'name');
    const identidad = screen.getByLabelText('Identidad');
    expect(identidad).toHaveAttribute('inputmode', 'numeric');
    expect(identidad).toHaveAttribute('maxlength', '15');
    expect(identidad).toHaveAttribute('placeholder', '0000-0000-00000');
    expect(
      screen.getByText(
        'Las fotos que compartas serán visibles para los asistentes de los eventos.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('la máscara pone los guiones mientras se escribe', async () => {
    renderApp('/');
    const user = userEvent.setup();
    const identidad = await screen.findByLabelText('Identidad');
    await user.type(identidad, '0801199704643');
    expect(identidad).toHaveValue('0801-1997-04643');
  });

  it('pegar con guiones queda igual y sin guiones se formatea', async () => {
    renderApp('/');
    const user = userEvent.setup();
    const identidad = await screen.findByLabelText('Identidad');
    await user.click(identidad);
    await user.paste('0801-1997-04643');
    expect(identidad).toHaveValue('0801-1997-04643');
    await user.clear(identidad);
    await user.paste('0801199704643');
    expect(identidad).toHaveValue('0801-1997-04643');
  });

  it('no deja escribir más de 13 dígitos', async () => {
    renderApp('/');
    const user = userEvent.setup();
    const identidad = await screen.findByLabelText('Identidad');
    await user.type(identidad, '080119970464399');
    expect(identidad).toHaveValue('0801-1997-04643');
  });

  it('valida los campos sin llamar a la API', async () => {
    let calls = 0;
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/participantes/registro')) calls += 1;
    });
    renderApp('/');
    await fillAndSubmit('', '0801-1997');
    expect(await screen.findByText('Escribí tu nombre.')).toBeInTheDocument();
    expect(screen.getByText('Escribí una identidad válida (0000-0000-00000).')).toBeInTheDocument();
    expect(screen.getByLabelText('Identidad')).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toBe(0);
    server.events.removeAllListeners();
  });

  it('un 400 del servidor pone el error en su campo', async () => {
    server.use(
      http.post('/api/participantes/registro', () =>
        HttpResponse.json(
          {
            message: 'Revisa los campos marcados.',
            data: [{ path: 'identidad', message: 'Identidad rechazada por el servidor.' }],
            title: 'Datos inválidos',
            success: false,
            statusCode: 400,
          },
          { status: 400 },
        ),
      ),
    );
    renderApp('/');
    await fillAndSubmit('Ana Torres', '0801199704643');
    expect(await screen.findByText('Identidad rechazada por el servidor.')).toBeInTheDocument();
    expect(screen.getByLabelText('Identidad')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Datos inválidos')).not.toBeInTheDocument();
  });

  it('un 429 muestra la alerta con title y message', async () => {
    server.use(registroTooManyAttemptsHandler);
    renderApp('/');
    await fillAndSubmit('Ana Torres', '0801199704643');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Demasiados intentos');
    expect(alert).toHaveTextContent('Esperá un minuto y volvé a probar.');
  });

  it('sin conexión muestra la alerta "Sin conexión"', async () => {
    server.use(http.post('/api/participantes/registro', () => HttpResponse.error()));
    renderApp('/');
    await fillAndSubmit('Ana Torres', '0801199704643');
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(useParticipantStore.getState().token).toBeNull();
  });

  it('mientras espera, el botón dice "Entrando…" y se deshabilita', async () => {
    let release: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('/api/participantes/registro', async () => {
        await pending;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    renderApp('/');
    await fillAndSubmit('Ana Torres', '0801199704643');
    expect(await screen.findByRole('button', { name: 'Entrando…' })).toBeDisabled();
    release();
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('con éxito guarda el registro y se queda en / mostrando el listado', async () => {
    const { router } = renderApp('/');
    await fillAndSubmit('  Ana Torres ', '0802199900001');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbumes' })).toBeInTheDocument();
    expect(screen.getByText('Hola, Ana')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');

    const { token, participante } = useParticipantStore.getState();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(participante).toMatchObject({ name: 'Ana Torres', identidad: '0802-1999-00001' });
    // Persistido en localStorage (sobrevive a recargas), nunca en la URL.
    expect(localStorage.getItem(PARTICIPANT_STORAGE_KEY)).toContain(token);
    expect(router.state.location.href).not.toContain(token);
  });

  it('con una identidad ya registrada muestra el nombre guardado, no el escrito', async () => {
    renderApp('/');
    await fillAndSubmit('Otra Persona', '0801199704643');
    expect(await screen.findByText('Hola, María')).toBeInTheDocument();
    expect(useParticipantStore.getState().participante?.name).toBe('María López');
  });

  it('con éxito vuelve al redirect de la URL (página del evento)', async () => {
    const { router } = renderApp('/?redirect=%2Fe%2Fdemo%2Falbum');
    await fillAndSubmit('Ana Torres', '0802199900001');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbum' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/e/demo/album');
  });

  it('ignora un redirect externo y se queda en / con el listado', async () => {
    const { router } = renderApp('/?redirect=https%3A%2F%2Fotro.sitio%2Fe%2Fdemo');
    await fillAndSubmit('Ana Torres', '0802199900001');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbumes' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.href).not.toContain('otro.sitio');
  });
});
