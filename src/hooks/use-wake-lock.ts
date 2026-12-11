import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}
interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

/**
 * Pide que la pantalla no se apague mientras `active`. `navigator.wakeLock` solo existe con HTTPS
 * (y en navegadores nuevos): si no existe o el pedido falla, no pasa nada (sin avisos ni errores).
 * El navegador suelta el bloqueo al ocultar la pestaña: se vuelve a pedir al volver.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
    if (!active || !wakeLock) return undefined;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const acquire = () => {
      wakeLock
        .request('screen')
        .then((lock) => {
          if (cancelled) void lock.release().catch(() => {});
          else sentinel = lock;
        })
        .catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquire();
    };

    acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
