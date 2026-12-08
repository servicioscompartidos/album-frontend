import type { CSSProperties, ReactNode } from 'react';

import type { AppEnv } from '@/config/runtime-config';
import { useRuntimeConfig } from '@/config/runtime-config-context';
import { cn } from '@/lib/utils';

const BANNER_HEIGHT: Record<AppEnv, string> = {
  pruebas: '2rem',
  local: '1.25rem',
  prod: '0px',
};

/**
 * Franja fija arriba que indica el ambiente: "Ambiente de pruebas" en pruebas (solo el ensayo local
 * del compose de despliegue), una franja chica "Local" en local y nada en prod. Envuelve toda la app y publica su alto en `--env-banner-h`
 * para que el resto de los layouts (incluido el sidebar fijo) se corra hacia abajo.
 */
export function EnvBannerFrame({ children }: { children: ReactNode }) {
  const { env } = useRuntimeConfig();
  const style = { '--env-banner-h': BANNER_HEIGHT[env] } as CSSProperties;

  return (
    <div style={style} className="pt-(--env-banner-h)">
      {env !== 'prod' && (
        <div
          role="status"
          aria-label={env === 'pruebas' ? 'Ambiente de pruebas' : 'Ambiente local'}
          className={cn(
            'fixed inset-x-0 top-0 z-[100] flex h-(--env-banner-h) items-center justify-center font-bold tracking-widest uppercase',
            env === 'pruebas'
              ? 'bg-primary text-sm text-primary-foreground'
              : 'bg-muted text-[11px] text-muted-foreground',
          )}
        >
          {env === 'pruebas' ? 'Ambiente de pruebas' : 'Local'}
        </div>
      )}
      {children}
    </div>
  );
}
