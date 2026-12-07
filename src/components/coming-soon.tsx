import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** Pantalla vacía de las rutas que se implementan en fases siguientes. */
export function ComingSoon({
  title,
  children,
  className,
}: {
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <h1 className="text-2xl font-black tracking-wide uppercase md:text-3xl">{title}</h1>
      <p className="text-lg">Próximamente</p>
      {children && <div className="text-sm opacity-80">{children}</div>}
    </section>
  );
}
