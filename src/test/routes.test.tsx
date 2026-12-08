import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { setMockSession } from '@/mocks/handlers/auth.handlers';
import { renderApp } from '@/test/render-app';

describe('ruteo', () => {
  // Las rutas de gestión piden sesión (ver require-admin.guard.test.tsx).
  beforeEach(() => setMockSession(true));

  it('una ruta inexistente muestra la página 404', async () => {
    renderApp('/no-existe');
    expect(await screen.findByText('Esta página no existe')).toBeInTheDocument();
  });

  it('la raíz redirige a /admin/eventos', async () => {
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Eventos' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/eventos');
  });

  it.each([
    ['/e/fiesta-2026', 'Registro'],
    ['/e/fiesta-2026/boleto', 'Boleto'],
    ['/e/fiesta-2026/album', 'Álbum'],
    ['/e/fiesta-2026/subir', 'Subir fotos'],
    ['/e/fiesta-2026/presentacion', 'Presentación'],
    ['/f/abc123', 'Foto'],
    ['/admin/eventos', 'Eventos'],
    ['/admin/eventos/7/fotos', 'Moderación de fotos'],
    ['/admin/contactos', 'Contactos'],
    ['/admin/rifas', 'Rifas'],
    ['/admin/rifas/3/bloques', 'Rifa: inventario y bloques'],
    ['/sorteo/3', 'Sorteo'],
  ])('%s muestra "%s" y "Próximamente"', async (path, title) => {
    renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByText('Próximamente')).toBeInTheDocument();
  });
});
