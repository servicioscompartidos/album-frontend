import { cn } from '@/lib/utils';

/**
 * Lugar reservado para el logo UNO. El logo nunca se redibuja: este rectángulo
 * se reemplaza por el archivo oficial cuando esté disponible.
 */
export function LogoPlaceholder({
  className,
  tone = 'on-dark',
}: {
  className?: string;
  tone?: 'on-dark' | 'on-light';
}) {
  return (
    <span
      role="img"
      aria-label="Logo UNO"
      className={cn(
        'inline-flex h-9 shrink-0 items-center rounded-md border border-dashed px-3 text-xs font-bold tracking-[0.2em] select-none',
        tone === 'on-dark'
          ? 'border-brand-foreground/60 text-brand-foreground'
          : 'border-brand/60 text-brand',
        className,
      )}
    >
      UNO
    </span>
  );
}
