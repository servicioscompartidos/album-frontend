import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { registerPhone } from '@/test/participant';
import { renderApp } from '@/test/render-app';

describe('páginas del evento', () => {
  it.each([
    ['/e/demo', '/e/demo'],
    ['/e/demo/album', '/e/demo/album'],
    ['/e/demo/boleto', '/e/demo/boleto'],
    ['/e/demo/subir', '/e/demo/subir'],
    ['/e/demo/presentacion', '/e/demo/presentacion'],
    ['/f/abc123', '/f/abc123'],
  ])('sin registro, %s manda a /?redirect=…', async (path, redirect) => {
    const { router } = renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toEqual({ redirect });
  });

  it('con registro, la página pasa (sigue en "Próximamente")', async () => {
    registerPhone();
    const { router } = renderApp('/e/demo/album');
    expect(await screen.findByRole('heading', { level: 1, name: 'Álbum' })).toBeInTheDocument();
    expect(screen.getByText('Próximamente')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/e/demo/album');
  });
});
