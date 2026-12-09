import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';

import { setMockSession } from '@/mocks/handlers/auth.handlers';
import { server } from '@/mocks/node';
import { renderApp } from '@/test/render-app';

async function openPage(path = '/admin/eventos') {
  const result = renderApp(path);
  await screen.findByRole('heading', { level: 1, name: 'Eventos' }, { timeout: 8000 });
  return result;
}

function cardOf(name: string) {
  return within(screen.getByRole('list', { name: 'Eventos' }))
    .getByText(name)
    .closest('li') as HTMLElement;
}

async function openAction(user: ReturnType<typeof userEvent.setup>, name: string, action: string) {
  await user.click(await screen.findByRole('button', { name: `Más acciones de ${name}` }));
  await user.click(await screen.findByRole('menuitem', { name: action }));
}

describe('/admin/eventos', () => {
  it('lista los eventos del más reciente al más viejo con su fecha en español y su URL', async () => {
    setMockSession(true);
    await openPage();
    expect(await screen.findByText('Fiesta de fin de año')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const cards = within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole('listitem');
    expect(cards[0]).toHaveTextContent('Fiesta de fin de año');
    expect(cards[1]).toHaveTextContent('Día de la familia UNO');
    expect(cardOf('Fiesta de fin de año')).toHaveTextContent('20 de diciembre de 2026');
    expect(cardOf('Fiesta de fin de año')).toHaveTextContent('/evento/fiesta-de-fin-de-ano');
  });

  it('cada tarjeta tiene lápiz, "Ver QR" y un menú solo con Copiar enlace y Eliminar', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    const card = within(
      await screen.findByText('Fiesta de fin de año').then(() => cardOf('Fiesta de fin de año')),
    );
    expect(card.getByRole('button', { name: 'Editar Fiesta de fin de año' })).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Ver QR' })).toBeInTheDocument();
    await user.click(card.getByRole('button', { name: 'Más acciones de Fiesta de fin de año' }));
    expect(await screen.findByRole('menuitem', { name: /Copiar enlace/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Eliminar/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Editar/ })).not.toBeInTheDocument();
  });

  it('muestra el Skeleton al cargar y el vacío sin eventos', async () => {
    setMockSession(true);
    server.use(
      http.get('/api/eventos', () =>
        HttpResponse.json({
          statusCode: 200,
          title: 'Eventos',
          message: 'Lista de eventos.',
          success: true,
          data: { eventos: [] },
        }),
      ),
    );
    await openPage();
    expect(screen.getByRole('status', { name: 'Cargando eventos' })).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Todavía no hay eventos. Creá el primero para armar su lista de participantes.',
      ),
    ).toBeInTheDocument();
  });

  it('muestra el error de la lista con Reintentar', async () => {
    setMockSession(true);
    server.use(
      http.get('/api/eventos', () =>
        HttpResponse.json(
          {
            statusCode: 500,
            title: 'Error del servidor',
            message: 'Falló.',
            success: false,
            data: null,
          },
          { status: 500 },
        ),
      ),
    );
    await openPage();
    expect(
      await screen.findByText('Error del servidor', {}, { timeout: 15_000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  }, 20_000);

  it('crea un evento: la vista previa sigue el nombre y el slug sale generado', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await user.click(await screen.findByRole('button', { name: 'Nuevo evento' }));

    const dialog = await screen.findByRole('dialog', { name: 'Nuevo evento' });
    await user.type(within(dialog).getByLabelText('Nombre'), 'Cena de Gala Año 2027');
    expect(within(dialog).getByTestId('slug-preview')).toHaveTextContent(
      '/evento/cena-de-gala-ano-2027',
    );
    await user.type(within(dialog).getByLabelText('Fecha'), '2027-01-15');
    await user.click(within(dialog).getByRole('button', { name: 'Crear evento' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Cena de Gala Año 2027')).toBeInTheDocument();
    expect(cardOf('Cena de Gala Año 2027')).toHaveTextContent('/evento/cena-de-gala-ano-2027');
  });

  it('valida el formulario sin llamar a la API', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await user.click(await screen.findByRole('button', { name: 'Nuevo evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo evento' });
    await user.click(within(dialog).getByRole('button', { name: 'Crear evento' }));
    expect(
      await within(dialog).findByText('Escribí el nombre del evento (3 a 120 caracteres).'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Elegí la fecha del evento.')).toBeInTheDocument();
  });

  it('pone el 409 del slug en el campo Dirección', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await user.click(await screen.findByRole('button', { name: 'Nuevo evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo evento' });
    await user.type(within(dialog).getByLabelText('Nombre'), 'Otra fiesta');
    await user.type(within(dialog).getByLabelText('Fecha'), '2027-01-15');
    await user.type(within(dialog).getByLabelText(/Dirección/), 'fiesta-de-fin-de-ano');
    await user.click(within(dialog).getByRole('button', { name: 'Crear evento' }));

    expect(
      await within(dialog).findByText('Ya hay un evento con esa dirección. Elegí otra.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Dirección/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('al editar la dirección avisa antes de guardar y muestra el warnings de la API', async () => {
    setMockSession(true);
    const warning = vi.spyOn(toast, 'warning');
    const user = userEvent.setup();
    await openPage();
    await user.click(await screen.findByRole('button', { name: 'Editar Fiesta de fin de año' }));

    const dialog = await screen.findByRole('dialog', { name: 'Editar evento' });
    expect(within(dialog).queryByRole('note')).not.toBeInTheDocument();
    const slug = within(dialog).getByLabelText(/Dirección/);
    await user.clear(slug);
    await user.type(slug, 'fiesta-2026');
    expect(within(dialog).getByRole('note')).toHaveTextContent(
      'Si cambiás la dirección, los QR impresos dejan de funcionar.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        'La dirección del evento cambió: los QR impresos antes dejan de funcionar.',
        expect.anything(),
      ),
    );
    expect(await screen.findByText('/evento/fiesta-2026')).toBeInTheDocument();
  });

  it('el QR muestra la imagen y los dos botones de descarga', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await user.click(
      within(
        await screen.findByText('Fiesta de fin de año').then(() => cardOf('Fiesta de fin de año')),
      ).getByRole('button', { name: 'Ver QR' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'QR del evento' });
    expect(within(dialog).getByText('Fiesta de fin de año')).toBeInTheDocument();
    expect(within(dialog).getByText(/\/evento\/fiesta-de-fin-de-ano$/)).toBeInTheDocument();
    expect(await within(dialog).findByRole('img', { name: /Código QR/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Descargar PNG' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Descargar SVG' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Copiar enlace' })).toBeInTheDocument();
  });

  it('elimina un evento tras confirmar', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await openAction(user, 'Fiesta de fin de año', 'Eliminar');
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('¿Eliminar «Fiesta de fin de año»?');
    expect(dialog).toHaveTextContent('Se borra el evento y su dirección deja de funcionar.');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByText('Fiesta de fin de año')).not.toBeInTheDocument());
  });

  it('muestra el 409 al eliminar con su title y message', async () => {
    setMockSession(true);
    const user = userEvent.setup();
    await openPage();
    await openAction(user, 'Día de la familia UNO', 'Eliminar');
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    expect(await within(dialog).findByText('No se puede eliminar')).toBeInTheDocument();
    expect(
      within(dialog).getByText('El evento ya tiene participantes, fotos o rifas.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Día de la familia UNO')).toBeInTheDocument();
  });
});

describe('sidebar y rutas', () => {
  it('marca Participantes como activo en /admin/participantes', async () => {
    setMockSession(true);
    renderApp('/admin/participantes');
    await screen.findByRole('heading', { level: 1, name: 'Participantes' }, { timeout: 8000 });
    const nav = screen.getByRole('link', { name: 'Participantes' });
    expect(nav.closest('[data-active]')).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('link', { name: 'Eventos' })).toHaveAttribute('data-active', 'false');
    const labels = screen.getAllByRole('link').map((link) => link.textContent);
    expect(labels.indexOf('Eventos')).toBeLessThan(labels.indexOf('Participantes'));
    expect(labels.indexOf('Participantes')).toBeLessThan(labels.indexOf('Rifas'));
  });

  it('/admin/contactos redirige a /admin/participantes conservando la búsqueda', async () => {
    setMockSession(true);
    const { router } = renderApp('/admin/contactos?buscar=ana');
    await screen.findByRole('heading', { level: 1, name: 'Participantes' }, { timeout: 8000 });
    expect(router.state.location.pathname).toBe('/admin/participantes');
    expect(router.state.location.search).toMatchObject({ buscar: 'ana' });
  });
});
