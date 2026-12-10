import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { registerPhone } from '@/test/participant';
import { renderApp } from '@/test/render-app';

describe('páginas del evento', () => {
  it.each([
    ['/evento/demo', '/evento/demo'],
    ['/evento/demo/album', '/evento/demo/album'],
    ['/evento/demo/boleto', '/evento/demo/boleto'],
    ['/evento/demo/subir', '/evento/demo/subir'],
    ['/evento/demo/presentacion', '/evento/demo/presentacion'],
    ['/f/abc123', '/f/abc123'],
  ])('sin registro, %s manda a /?redirect=…', async (path, redirect) => {
    const { router } = renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Registro' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toEqual({ redirect });
  });

  it('con registro (y en la lista), la página pasa (presentacion sigue en "Próximamente")', async () => {
    registerPhone();
    const { router } = renderApp('/evento/fiesta-de-fin-de-ano/presentacion');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Presentación' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Próximamente')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/evento/fiesta-de-fin-de-ano/presentacion');
  });
});
