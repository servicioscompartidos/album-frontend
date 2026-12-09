import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** Tarjeta de vidrio esmerilado sobre la foto (registro y listado de `/`). */
export function GlassCard({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        // La sombra del texto lo despega de las zonas claras de la foto (el techo de la estación).
        'w-full max-w-sm space-y-6 rounded-2xl border border-white/20 bg-white/10 p-8 text-white shadow-2xl backdrop-blur-lg text-shadow-xs text-shadow-noche/50',
        className,
      )}
      {...props}
    />
  );
}
