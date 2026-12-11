import { useCallback, useEffect, useRef, useState } from 'react';

/** Sin actividad por este tiempo, los controles y el cursor se esconden. */
export const CONTROLS_HIDE_MS = 3_000;

/**
 * Controles de la presentación que aparecen con la actividad (mover el mouse, tocar, teclas) y se
 * esconden a los 3 segundos sin ella. `poke` marca actividad; `keepVisible` los deja a la vista
 * (por ejemplo mientras el foco está en un botón).
 */
export function useIdleControls() {
  const [visible, setVisible] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const poke = useCallback(() => {
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => {
    timer.current = setTimeout(() => setVisible(false), CONTROLS_HIDE_MS);
    return () => clearTimeout(timer.current);
  }, []);

  return { visible, poke };
}
