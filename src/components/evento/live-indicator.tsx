import { selectLiveStatus, useAlbumLiveStore } from '@/store/album-live.store';
import { cn } from '@/lib/utils';

/** `En vivo` (punto verde) / `Reconectando…` / `Conectando…`: el estado del canal en tiempo real. */
export function LiveIndicator({ slug }: { slug: string }) {
  const status = useAlbumLiveStore(selectLiveStatus(slug));
  const label =
    status === 'en-vivo'
      ? 'En vivo'
      : status === 'reconectando'
        ? 'Reconectando…'
        : status === 'detenido'
          ? 'Sin conexión en vivo'
          : 'Conectando…';
  return (
    <span
      data-testid="live-indicator"
      data-status={status}
      role="status"
      className="inline-flex items-center gap-2 text-sm font-medium"
    >
      <i
        aria-hidden="true"
        className={cn(
          'size-2.5 rounded-full',
          status === 'en-vivo' ? 'bg-success motion-safe:animate-pulse' : 'bg-muted-foreground',
        )}
      />
      <span className={cn(status === 'en-vivo' ? 'text-success' : 'text-muted-foreground')}>
        {label}
      </span>
    </span>
  );
}
