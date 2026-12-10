import { ArrowUp } from 'lucide-react';

/** `↑ N fotos nuevas`: aparece cuando llegan fotos y la persona está más abajo en la grilla. */
export function NewPhotosPill({ count, onClick }: { count: number; onClick: () => void }) {
  if (count <= 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--env-banner-h)+5rem)] z-40 flex justify-center px-4">
      <button
        type="button"
        onClick={onClick}
        aria-live="polite"
        className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2"
      >
        <ArrowUp aria-hidden="true" className="size-4" />
        {count === 1 ? '1 foto nueva' : `${count} fotos nuevas`}
      </button>
    </div>
  );
}
