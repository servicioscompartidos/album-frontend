import { cn } from '@/lib/utils';

/**
 * El isotipo oficial de UNO en su recuadro blanco con esquinas redondeadas. Es la imagen oficial
 * (`public/images/registro/logo-uno-icono.jpg`): no se redibuja ni se recolorea.
 * `size="lg"` es el del registro; `size="sm"` el de los headers del panel y de las pantallas públicas.
 */
export function LogoUnoBadge({
  className,
  size = 'lg',
}: {
  className?: string;
  size?: 'sm' | 'lg';
}) {
  const small = size === 'sm';
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-white',
        small ? 'size-11 rounded-xl' : 'mx-auto size-20 rounded-2xl shadow-lg ring-4 ring-white/20',
        className,
      )}
    >
      <img
        src="/images/registro/logo-uno-icono.jpg"
        alt="UNO"
        width={64}
        height={64}
        className={cn('object-contain', small ? 'size-9' : 'size-16')}
      />
    </div>
  );
}
