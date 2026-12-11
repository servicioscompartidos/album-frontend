import { useCallback, useEffect, useState, type RefObject } from 'react';

/** Pantalla completa del elemento dado (si el navegador lo permite; si no, no hace nada). */
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const update = () => setActive(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const toggle = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void target.current?.requestFullscreen?.().catch(() => {});
    }
  }, [target]);

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  }, []);

  return {
    active,
    toggle,
    exit,
    supported: typeof document.documentElement.requestFullscreen === 'function',
  };
}
