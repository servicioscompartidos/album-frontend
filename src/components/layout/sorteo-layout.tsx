import type { ReactNode } from 'react';

/** Layout de la pantalla de sorteo: pantalla completa, sin header ni sidebar. */
export function SorteoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100svh-var(--env-banner-h))] w-full flex-col bg-brand text-brand-foreground">
      {children}
    </div>
  );
}
