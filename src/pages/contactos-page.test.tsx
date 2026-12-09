import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setMockSession } from '@/mocks/handlers/auth.handlers';
import {
  addManyContactsMock,
  MOCK_PRIZE_CONTACT_ID,
  setRunningImportMock,
} from '@/mocks/handlers/contacts.handlers';
import { server } from '@/mocks/node';
import { useContactImportStore } from '@/store/contact-import.store';
import { FakeEventSource } from '@/test/event-source';
import { renderApp } from '@/test/render-app';

const PATH = '/admin/participantes';

async function openPage(path = PATH) {
  const result = renderApp(path);
  // La primera carga de la ruta (code splitting) puede tardar con la máquina ocupada.
  await screen.findByRole('heading', { level: 1, name: 'Participantes' }, { timeout: 8000 });
  return result;
}

function rowOf(name: string) {
  return within(screen.getByRole('table')).getByText(name).closest('tr') as HTMLElement;
}

describe('/admin/participantes', () => {
  beforeEach(() => {
    setMockSession(true);
    FakeEventSource.install();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('lista', () => {
    it('muestra el resumen y la tabla con los datos del mock', async () => {
      await openPage();
      expect(await screen.findByText('Ana Torres')).toBeInTheDocument();

      const resumen = screen.getByLabelText('Resumen de participantes');
      expect(within(resumen).getByText('Participantes').previousElementSibling).toHaveTextContent(
        '5',
      );
      expect(within(resumen).getByText('Activos').previousElementSibling).toHaveTextContent('3');
      expect(within(resumen).getByText('Desactivados').previousElementSibling).toHaveTextContent(
        '2',
      );
      expect(
        within(resumen).getByText('Desactivados por ganar').previousElementSibling,
      ).toHaveTextContent('1');

      // Sin la columna "#" (el número de participante es de cada rifa).
      const headers = within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
      expect(headers).toEqual(['Nombre', 'Identidad', 'Estado', 'Acciones']);

      expect(
        within(rowOf('Ana Pérez')).getByRole('switch', { name: 'Activar a Ana Pérez' }),
      ).not.toBeChecked();
      expect(within(rowOf('Ana Pérez')).getByText(/Smart TV 55"/)).toBeInTheDocument();
      expect(within(rowOf('Beto Mejía')).getByText('Desactivado')).toBeInTheDocument();
      expect(within(rowOf('Ana Torres')).getByText('Activo')).toBeInTheDocument();
    });

    it('el motivo de un desactivado va debajo del estado; un activo no lo muestra', async () => {
      await openPage();
      await screen.findByText('Ana Torres');
      const state = within(rowOf('Beto Mejía')).getByText('Desactivado');
      expect(state.parentElement?.nextElementSibling).toHaveTextContent('Desactivado manualmente');
      expect(within(rowOf('Ana Torres')).queryByText(/manualmente/)).not.toBeInTheDocument();
      expect(screen.queryByRole('columnheader', { name: 'Motivo' })).not.toBeInTheDocument();
    });

    it('el filtro elegido se ve seleccionado', async () => {
      await openPage();
      await screen.findByText('Ana Torres');
      const group = screen.getByLabelText('Filtrar por estado');
      const todos = within(group).getByRole('radio', { name: 'Todos' });
      expect(todos).toHaveAttribute('data-state', 'on');
      expect(todos).toHaveClass('data-[state=on]:bg-brand');
      expect(within(group).getByRole('radio', { name: 'Activos' })).toHaveAttribute(
        'data-state',
        'off',
      );
    });

    it('muestra el Skeleton mientras carga y el vacío sin participantes', async () => {
      server.use(
        http.get('/api/contactos', () =>
          HttpResponse.json({
            statusCode: 200,
            title: 'Contactos',
            message: 'Lista de contactos.',
            success: true,
            data: {
              contactos: [],
              paginacion: { pagina: 1, porPagina: 50, total: 0, totalPaginas: 0 },
              resumen: { total: 0, activos: 0, desactivados: 0, desactivadosPorPremio: 0 },
            },
          }),
        ),
      );
      await openPage();
      expect(screen.getByRole('status', { name: 'Cargando participantes' })).toBeInTheDocument();
      expect(
        await screen.findByText('Todavía no hay participantes. Agregá uno o importá una lista.'),
      ).toBeInTheDocument();
    });

    it('sin resultados de búsqueda lo dice', async () => {
      await openPage(`${PATH}?buscar=zzzz`);
      expect(
        await screen.findByText('No hay participantes que coincidan con la búsqueda.'),
      ).toBeInTheDocument();
    });

    it('la búsqueda ignora tildes y la identidad parcial sin guiones encuentra al participante', async () => {
      const { router } = await openPage(`${PATH}?buscar=jose`);
      expect(await screen.findByText('José Ramírez')).toBeInTheDocument();
      expect(screen.queryByText('Ana Torres')).not.toBeInTheDocument();
      expect(router.state.location.search).toMatchObject({ buscar: 'jose' });
    });

    it('un error al cargar muestra title y message con "Reintentar"', async () => {
      server.use(
        http.get('/api/contactos', () =>
          HttpResponse.json(
            {
              statusCode: 403,
              title: 'Sin permiso',
              message: 'No podés ver los contactos.',
              success: false,
              data: null,
            },
            { status: 403 },
          ),
        ),
      );
      await openPage();
      expect(await screen.findByText('Sin permiso')).toBeInTheDocument();
      expect(screen.getByText('No podés ver los contactos.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });

    it('la paginación muestra "Página 2 de 3 · 125 participantes" y avanza con Siguiente', async () => {
      addManyContactsMock(120);
      const { router } = await openPage(`${PATH}?pagina=2`);
      expect(await screen.findByText('Página 2 de 3 · 125 participantes')).toBeInTheDocument();

      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: /Siguiente/ }));
      expect(await screen.findByText('Página 3 de 3 · 125 participantes')).toBeInTheDocument();
      expect(router.state.location.search).toMatchObject({ pagina: 3 });
      expect(screen.getByRole('button', { name: /Siguiente/ })).toBeDisabled();
    });

    it('la búsqueda tiene debounce, actualiza la URL y vuelve a la página 1', async () => {
      addManyContactsMock(120);
      const { router } = await openPage(`${PATH}?pagina=2`);
      await screen.findByText('Página 2 de 3 · 125 participantes');

      // Timers falsos desde aquí: el debounce se prueba por tiempo simulado, no por el reloj real.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fireEvent.change(screen.getByLabelText('Buscar por nombre o identidad'), {
        target: { value: 'torres' },
      });
      // A los 299 ms la URL sigue igual; a los 300 ms cambia.
      act(() => vi.advanceTimersByTime(299));
      expect(router.state.location.search).toMatchObject({ pagina: 2 });
      act(() => vi.advanceTimersByTime(1));
      vi.useRealTimers(); // lo que sigue espera trabajo real (red simulada, render).

      await waitFor(() => expect(router.state.location.search).toMatchObject({ buscar: 'torres' }));
      // Página 1 = URL limpia (sin `pagina`).
      expect(router.state.location.search).not.toHaveProperty('pagina');
      expect(
        await screen.findByText('Página 1 de 1 · 1 participante', {}, { timeout: 5000 }),
      ).toBeInTheDocument();
    });

    it('cambiar el filtro actualiza la URL y vuelve a la página 1', async () => {
      addManyContactsMock(120);
      const { router } = await openPage(`${PATH}?pagina=2`);
      await screen.findByText('Página 2 de 3 · 125 participantes');

      const user = userEvent.setup();
      await user.click(screen.getByRole('radio', { name: 'Desactivados' }));
      await waitFor(() =>
        expect(router.state.location.search).toMatchObject({ estado: 'desactivados' }),
      );
      expect(router.state.location.search).not.toHaveProperty('pagina');
      expect(await screen.findByText('Página 1 de 1 · 2 participantes')).toBeInTheDocument();
      expect(screen.queryByText('Ana Torres')).not.toBeInTheDocument();
    });

    it('en móvil las filas pasan a tarjetas', async () => {
      vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
      await openPage();
      const cards = await screen.findByRole('list', { name: 'Participantes' });
      expect(within(cards).getAllByRole('listitem')).toHaveLength(5);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('alta', () => {
    it('agrega el contacto, avisa y limpia el formulario', async () => {
      await openPage();
      await screen.findByText('Ana Torres');
      const user = userEvent.setup();
      const alta = screen.getByRole('button', { name: 'Agregar participante' }).closest('form')!;
      await user.type(within(alta).getByLabelText('Nombre'), 'Carla Núñez');
      await user.type(within(alta).getByLabelText('Identidad'), '0801199911111');
      expect(within(alta).getByLabelText('Identidad')).toHaveValue('0801-1999-11111');
      await user.click(within(alta).getByRole('button', { name: 'Agregar participante' }));

      expect(await screen.findByText('Participante agregado')).toBeInTheDocument();
      expect(await screen.findByText('Carla Núñez')).toBeInTheDocument();
      expect(within(alta).getByLabelText('Nombre')).toHaveValue('');
      expect(within(alta).getByLabelText('Identidad')).toHaveValue('');
    });

    it('un 409 de identidad repetida va en el campo identidad', async () => {
      await openPage();
      await screen.findByText('Ana Torres');
      const user = userEvent.setup();
      const alta = screen.getByRole('button', { name: 'Agregar participante' }).closest('form')!;
      await user.type(within(alta).getByLabelText('Nombre'), 'Otra Persona');
      await user.type(within(alta).getByLabelText('Identidad'), '0801199001234');
      await user.click(within(alta).getByRole('button', { name: 'Agregar participante' }));

      expect(
        await within(alta).findByText('Ya hay un contacto con esa identidad: Ana Torres.'),
      ).toBeInTheDocument();
      expect(within(alta).getByLabelText('Identidad')).toHaveAttribute('aria-invalid', 'true');
      // Ya no es un toast.
      expect(screen.queryByText('Identidad repetida')).not.toBeInTheDocument();
    });

    it('un 400 del servidor va en el campo', async () => {
      server.use(
        http.post('/api/contactos', () =>
          HttpResponse.json(
            {
              statusCode: 400,
              title: 'Datos inválidos',
              message: 'Revisa los campos marcados.',
              success: false,
              data: [{ path: 'name', message: 'Nombre raro' }],
            },
            { status: 400 },
          ),
        ),
      );
      await openPage();
      await screen.findByText('Ana Torres');
      const user = userEvent.setup();
      const alta = screen.getByRole('button', { name: 'Agregar participante' }).closest('form')!;
      await user.type(within(alta).getByLabelText('Nombre'), 'Carla Núñez');
      await user.type(within(alta).getByLabelText('Identidad'), '0801199911111');
      await user.click(within(alta).getByRole('button', { name: 'Agregar participante' }));
      expect(await within(alta).findByText('Nombre raro')).toBeInTheDocument();
    });
  });

  describe('acciones', () => {
    async function openActions(name: string) {
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: `Acciones de ${name}` }));
      return user;
    }

    it('el menú solo tiene Editar y Eliminar', async () => {
      await openPage();
      await openActions('Ana Torres');
      expect(await screen.findByRole('menuitem', { name: /Editar/ })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Eliminar/ })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: /Desactivar/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: /Reactivar/ })).not.toBeInTheDocument();
    });

    it('apagar el switch desactiva y avisa', async () => {
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Desactivar a Ana Torres' }));
      expect(await screen.findByText('Participante desactivado')).toBeInTheDocument();
      expect(await screen.findByRole('switch', { name: 'Activar a Ana Torres' })).not.toBeChecked();
      expect(within(rowOf('Ana Torres')).getByText('Desactivado')).toBeInTheDocument();
    });

    it('si desactivar falla, el switch sigue encendido y se muestra el error', async () => {
      server.use(
        http.post('/api/contactos/:id/desactivar', () =>
          HttpResponse.json(
            {
              statusCode: 403,
              title: 'Sin permiso',
              message: 'Falló todo.',
              success: false,
              data: null,
            },
            { status: 403 },
          ),
        ),
      );
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Desactivar a Ana Torres' }));
      expect(await screen.findByText('Sin permiso')).toBeInTheDocument();
      expect(screen.getByText('Falló todo.')).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole('switch', { name: 'Desactivar a Ana Torres' })).toBeEnabled(),
      );
      expect(screen.getByRole('switch', { name: 'Desactivar a Ana Torres' })).toBeChecked();
    });

    it('encender un contacto común reactiva directo', async () => {
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Activar a Beto Mejía' }));
      expect(await screen.findByText('Participante reactivado')).toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('encender a un ganador pide confirmación con el motivo y manda confirmar: true', async () => {
      let body: unknown;
      server.events.on('request:start', async ({ request }) => {
        if (request.url.endsWith(`${MOCK_PRIZE_CONTACT_ID}/reactivar`)) {
          body = await request.clone().json();
        }
      });
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Activar a Ana Pérez' }));

      const dialog = await screen.findByRole('alertdialog');
      expect(dialog).toHaveTextContent('Ana Pérez ganó Smart TV 55" · Bloque 1.');
      expect(dialog).toHaveTextContent('Si lo reactivás, vuelve a entrar en los sorteos.');
      await user.click(within(dialog).getByRole('button', { name: 'Reactivar' }));

      await waitFor(() => expect(body).toEqual({ confirmar: true }));
      expect(await screen.findAllByText('Participante reactivado')).not.toHaveLength(0);
      server.events.removeAllListeners();
    });

    it('cancelar la confirmación de un ganador deja el switch apagado', async () => {
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Activar a Ana Pérez' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(screen.getByRole('switch', { name: 'Activar a Ana Pérez' })).not.toBeChecked();
    });

    it('si la API pide confirmación aunque el contacto no figure como ganador, abre el mismo diálogo', async () => {
      server.use(
        http.post('/api/contactos/:id/reactivar', ({ request }) =>
          request.headers.get('content-length') === '2'
            ? HttpResponse.json(
                {
                  statusCode: 409,
                  title: 'Confirmación necesaria',
                  message: 'Beto Mejía ganó un premio.',
                  success: false,
                  data: { requiereConfirmacion: true, motivo: 'Una bicicleta' },
                },
                { status: 409 },
              )
            : HttpResponse.json({}, { status: 500 }),
        ),
      );
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('switch', { name: 'Activar a Beto Mejía' }));
      expect(await screen.findByRole('alertdialog')).toHaveTextContent('Si lo reactivás');
    });

    it('eliminar pide confirmación y borra el contacto', async () => {
      await openPage();
      const user = await openActions('Ana Torres');
      await user.click(await screen.findByRole('menuitem', { name: /Eliminar/ }));

      const dialog = await screen.findByRole('alertdialog');
      expect(dialog).toHaveTextContent('¿Eliminar a Ana Torres?');
      expect(dialog).toHaveTextContent(
        'Se borra de la lista y su teléfono tiene que volver a registrarse.',
      );
      await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
      expect(await screen.findByText('Participante eliminado')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByText('Ana Torres')).not.toBeInTheDocument());
    });

    it('eliminar a alguien con premio (409) muestra title y message y ofrece Desactivar', async () => {
      await openPage();
      const user = await openActions('Ana Pérez');
      await user.click(await screen.findByRole('menuitem', { name: /Eliminar/ }));
      await user.click(await screen.findByRole('button', { name: 'Eliminar' }));

      const dialog = await screen.findByRole('alertdialog');
      expect(await within(dialog).findByText('No se puede eliminar')).toBeInTheDocument();
      expect(dialog).toHaveTextContent(
        'Este contacto tiene un premio asignado. Desactivalo en su lugar.',
      );
      expect(within(dialog).getByRole('button', { name: 'Desactivar' })).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
    });

    it('editar abre un diálogo; el 409 de identidad va en el campo y al guardar actualiza', async () => {
      await openPage();
      const user = await openActions('Ana Torres');
      await user.click(await screen.findByRole('menuitem', { name: /Editar/ }));

      const dialog = await screen.findByRole('dialog');
      const identidad = within(dialog).getByLabelText('Identidad');
      await user.clear(identidad);
      await user.type(identidad, '0801198505678');
      await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
      expect(
        await within(dialog).findByText('Ya hay un contacto con esa identidad: Beto Mejía.'),
      ).toBeInTheDocument();

      const name = within(dialog).getByLabelText('Nombre');
      await user.clear(name);
      await user.type(name, 'Ana Torres Díaz');
      await user.clear(identidad);
      await user.type(identidad, '0801199022222');
      await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
      expect(await screen.findByText('Participante actualizado')).toBeInTheDocument();
      expect(await screen.findByText('Ana Torres Díaz')).toBeInTheDocument();
    });

    it('editar un contacto que ya no existe (404) avisa con el message y cierra', async () => {
      server.use(
        http.patch('/api/contactos/:id', () =>
          HttpResponse.json(
            {
              statusCode: 404,
              title: 'Contacto no encontrado',
              message: 'Puede que lo hayan eliminado. Actualizá la lista.',
              success: false,
              data: null,
            },
            { status: 404 },
          ),
        ),
      );
      await openPage();
      const user = await openActions('Ana Torres');
      await user.click(await screen.findByRole('menuitem', { name: /Editar/ }));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
      expect(
        await screen.findByText('Puede que lo hayan eliminado. Actualizá la lista.'),
      ).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('importación', () => {
    const csv = (rows: string[]) =>
      new File([['Nombre,Identidad', ...rows].join('\n')], 'lista.csv', { type: 'text/csv' });

    async function startImport(file: File) {
      await openPage();
      await screen.findByText('Ana Torres');
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: 'Importar' }));
      const dialog = await screen.findByRole('dialog');
      await user.upload(within(dialog).getByLabelText(/Archivo/), file);
      await user.click(within(dialog).getByRole('button', { name: 'Importar' }));
      return { user, dialog };
    }

    it('el selector de archivo está en español y muestra el nombre del archivo elegido', async () => {
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Importar' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Ningún archivo elegido')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Elegir archivo' })).toBeInTheDocument();
      await user.upload(within(dialog).getByLabelText(/Archivo/), csv(['Ana,0801199911111']));
      expect(within(dialog).getByText('lista.csv')).toBeInTheDocument();
      expect(within(dialog).queryByText('Ningún archivo elegido')).not.toBeInTheDocument();
    });

    it('descarga la plantilla desde el diálogo', async () => {
      await openPage();
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Importar' }));
      const create = vi.fn(() => 'blob:plantilla');
      URL.createObjectURL = create;
      URL.revokeObjectURL = vi.fn();
      await user.click(await screen.findByRole('button', { name: /Descargar plantilla/ }));
      expect(create).toHaveBeenCalledTimes(1);
    });

    it('un archivo sin las columnas muestra el error del diálogo y no manda nada', async () => {
      let calls = 0;
      server.events.on('request:start', ({ request }) => {
        if (request.url.endsWith('/importaciones')) calls += 1;
      });
      await startImport(new File(['A,B\n1,2'], 'x.csv'));
      expect(
        await screen.findByText('El archivo tiene que tener las columnas Nombre e Identidad.'),
      ).toBeInTheDocument();
      expect(calls).toBe(0);
      server.events.removeAllListeners();
    });

    it('la barra pasa por "Importando… x de y" y muestra el resultado con los avisos', async () => {
      const { user, dialog } = await startImport(
        csv([
          'Carla Núñez,0801199911111',
          'Mala,123',
          'Doble,0801199911111',
          'Ana Torres,0801199001234',
        ]),
      );

      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      const source = FakeEventSource.last;
      expect(source.url).toMatch(/^\/api\/contactos\/importaciones\/.+\/eventos$/);

      const importacion = {
        id: 'imp-1',
        estado: 'procesando',
        total: 40_000,
        procesadas: 12_500,
        creadas: 12_000,
        yaExistian: 400,
        invalidas: 100,
        repetidas: 0,
      };
      act(() =>
        source.emit('progreso', {
          statusCode: 200,
          title: 'Importando contactos',
          message: 'Procesadas 12500 de 40000 filas.',
          success: true,
          data: { importacion },
        }),
      );
      expect(await within(dialog).findByText('Importando… 12.500 de 40.000')).toBeInTheDocument();
      // El botón de la pantalla sigue el avance aunque el diálogo se cierre.
      expect(screen.getAllByText('Importando… 31 %').length).toBeGreaterThan(0);

      act(() =>
        source.emit('fin', {
          statusCode: 200,
          title: 'Importación terminada',
          message: 'Se agregaron 1 contacto. 1 ya existía y 2 filas se saltearon.',
          success: true,
          data: {
            importacion: {
              ...importacion,
              nombreArchivo: 'lista.csv',
              avisosOmitidos: 7,
              estado: 'terminada',
              total: 4,
              procesadas: 4,
              creadas: 1,
              yaExistian: 1,
              invalidas: 1,
              repetidas: 1,
            },
          },
          warnings: [
            { fila: 3, identidad: '123', motivo: 'Identidad inválida' },
            { fila: 4, identidad: '0801199911111', motivo: 'Repetida en la fila 2' },
          ],
        }),
      );
      expect(
        await within(dialog).findByText(
          'Se agregaron 1 contacto. 1 ya existía y 2 filas se saltearon.',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByText('Identidad inválida')).toBeInTheDocument();
      expect(within(dialog).getByText('Repetida en la fila 2')).toBeInTheDocument();
      expect(within(dialog).getByText('y 7 más')).toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: /Descargar avisos \(CSV\)/ }),
      ).toBeInTheDocument();
      // `fin` cierra el EventSource (si no, se reconecta solo).
      expect(source.readyState).toBe(FakeEventSource.CLOSED);

      await user.click(within(dialog).getByRole('button', { name: 'Listo' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(useContactImportStore.getState().phase.kind).toBe('idle');
    });

    it('un 409 "Importación en curso" se engancha a esa importación', async () => {
      setRunningImportMock('imp-en-curso');
      await startImport(csv(['Carla Núñez,0801199911111']));
      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      expect(FakeEventSource.last.url).toBe('/api/contactos/importaciones/imp-en-curso/eventos');
      expect(screen.queryByText('Importación en curso')).not.toBeInTheDocument();
    });

    it('se puede cerrar el diálogo mientras importa y al volver a abrirlo se reengancha', async () => {
      const { user, dialog } = await startImport(csv(['Carla Núñez,0801199911111']));
      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      act(() =>
        FakeEventSource.last.emit('progreso', {
          statusCode: 200,
          title: 'Importando contactos',
          message: 'x',
          success: true,
          data: {
            importacion: {
              id: 'imp-1',
              estado: 'procesando',
              total: 200,
              procesadas: 90,
              creadas: 90,
              yaExistian: 0,
              invalidas: 0,
              repetidas: 0,
            },
          },
        }),
      );
      expect(await within(dialog).findByText('Importando… 90 de 200')).toBeInTheDocument();

      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      // Sigue conectado y el botón muestra el avance.
      expect(FakeEventSource.last.readyState).not.toBe(FakeEventSource.CLOSED);
      const button = screen.getByRole('button', { name: 'Importando… 45 %' });
      await user.click(button);
      expect(await screen.findByText('Importando… 90 de 200')).toBeInTheDocument();
    });

    it('un `fallo` muestra title y message y aclara que lo agregado quedó guardado', async () => {
      const { dialog } = await startImport(csv(['Carla Núñez,0801199911111']));
      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      act(() =>
        FakeEventSource.last.emit('fallo', {
          statusCode: 500,
          title: 'La importación se interrumpió',
          message:
            'Se agregaron 3 contactos antes de que se interrumpiera. Podés volver a importar el mismo archivo: lo que ya existe se saltea.',
          success: false,
          data: {
            importacion: {
              id: 'imp-1',
              nombreArchivo: 'lista.csv',
              estado: 'fallida',
              total: 10,
              procesadas: 3,
              creadas: 3,
              yaExistian: 0,
              invalidas: 0,
              repetidas: 0,
              avisosOmitidos: 0,
            },
          },
        }),
      );
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('La importación se interrumpió');
      expect(alert).toHaveTextContent('Se agregaron 3 contactos antes de que se interrumpiera.');
      expect(FakeEventSource.last.readyState).toBe(FakeEventSource.CLOSED);
    });

    it('si el stream se corta pide el estado por Axios y muestra el resultado', async () => {
      const { dialog } = await startImport(csv(['Carla Núñez,0801199911111']));
      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      act(() => FakeEventSource.last.fail(true));
      // El mock ya terminó de procesar: GET /importaciones/:id responde el `fin` completo.
      server.use(
        http.get('/api/contactos/importaciones/:id', () =>
          HttpResponse.json({
            statusCode: 200,
            title: 'Importación',
            message: 'Procesadas 1 de 1 filas.',
            success: true,
            data: {
              importacion: {
                id: 'imp-1',
                nombreArchivo: 'lista.csv',
                avisosOmitidos: 0,
                estado: 'terminada',
                total: 1,
                procesadas: 1,
                creadas: 1,
                yaExistian: 0,
                invalidas: 0,
                repetidas: 0,
              },
            },
            warnings: [],
          }),
        ),
      );
      // El resultado se arma con la misma redacción que el evento `fin`.
      expect(await within(dialog).findByText('Se agregó 1 contacto.')).toBeInTheDocument();
    });

    it('si el stream se corta y la importación ya no existe (404) lo dice', async () => {
      const { dialog } = await startImport(csv(['Carla Núñez,0801199911111']));
      await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
      server.use(
        http.get('/api/contactos/importaciones/:id', () =>
          HttpResponse.json(
            {
              statusCode: 404,
              title: 'Importación no encontrada',
              message: 'La importación venció o no existe.',
              success: false,
              data: null,
            },
            { status: 404 },
          ),
        ),
      );
      act(() => FakeEventSource.last.fail(true));
      expect(
        await within(dialog).findByText(
          'La importación ya no está disponible. Revisá la lista: lo importado quedó guardado.',
        ),
      ).toBeInTheDocument();
    });
  });
});
