import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EnvBannerFrame } from '@/components/layout/env-banner';
import type { AppEnv } from '@/config/runtime-config';
import { RuntimeConfigContext } from '@/config/runtime-config-context';

function renderWithEnv(env: AppEnv) {
  return render(
    <RuntimeConfigContext.Provider value={{ env }}>
      <EnvBannerFrame>
        <p>contenido</p>
      </EnvBannerFrame>
    </RuntimeConfigContext.Provider>,
  );
}

describe('franja de ambiente', () => {
  it('muestra "Ambiente de pruebas" con env pruebas', () => {
    renderWithEnv('pruebas');
    expect(screen.getByText('Ambiente de pruebas')).toBeInTheDocument();
  });

  it('no muestra "Ambiente de pruebas" en local (solo la franja "Local")', () => {
    renderWithEnv('local');
    expect(screen.queryByText('Ambiente de pruebas')).not.toBeInTheDocument();
    expect(screen.getByText('Local')).toBeInTheDocument();
  });

  it('no muestra ninguna franja en prod', () => {
    renderWithEnv('prod');
    expect(screen.queryByText('Ambiente de pruebas')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('contenido')).toBeInTheDocument();
  });
});
