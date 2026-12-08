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

/**
 * El isotipo oficial de UNO en su recuadro blanco con anillo. Es la imagen oficial: no se
 * redibuja ni se recolorea.
 */
export function LogoUnoBadge({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto flex size-20 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg ring-4 ring-white/20',
        className,
      )}
    >
      <img
        src="/images/registro/logo-uno-icono.jpg"
        alt="UNO"
        width={64}
        height={64}
        className="size-16 object-contain"
      />
    </div>
  );
}
