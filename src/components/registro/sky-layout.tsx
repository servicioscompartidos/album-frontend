import type { ReactNode } from 'react';

import { SkyBackground } from '@/components/registro/sky-background';

/**
 * Pantalla completa de `/` (registro y listado): el fondo de la estación y el contenido centrado.
 * Ocupa `100svh` menos la franja de ambiente. Usa `min-h` (no un alto fijo ni `overflow-hidden`)
 * para que, si el teclado del celular tapa la tarjeta, se pueda hacer scroll. Al vivir en la ruta,
 * el fondo no se vuelve a montar (ni a animar) al pasar del registro al listado.
 */
export function SkyLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-[calc(100svh-var(--env-banner-h))] items-center justify-center p-4">
      <SkyBackground />
      {children}
    </main>
  );
}
