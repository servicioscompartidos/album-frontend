import { useRef, useState, type PointerEvent } from 'react';

/** Cuántos px hay que arrastrar de lado para pasar a la otra foto. */
export const SWIPE_DISTANCE = 60;
/** Desde cuántos px el gesto se reconoce como horizontal (y no un toque o un scroll). */
const LOCK_DISTANCE = 10;

interface Options {
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
}

/**
 * Deslizar a los lados con Pointer Events (sin dependencias). El contenedor tiene que tener
 * `touch-action: pan-y pinch-zoom`: el scroll vertical y el zoom los hace el navegador (y cancelan
 * el gesto con `pointercancel`); acá solo se reconoce el arrastre horizontal.
 * Arrastrar a la derecha va a la foto anterior (más nueva) y a la izquierda, a la siguiente.
 */
export function useSwipe({ onPrevious, onNext }: Options) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const locked = useRef(false);
  const [offset, setOffset] = useState(0);

  const reset = () => {
    start.current = null;
    locked.current = false;
    setOffset(0);
  };

  return {
    offset,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const origin = start.current;
        if (!origin || origin.id !== event.pointerId) return;
        const dx = event.clientX - origin.x;
        const dy = event.clientY - origin.y;
        if (!locked.current) {
          if (Math.abs(dx) < LOCK_DISTANCE || Math.abs(dx) < Math.abs(dy)) return;
          locked.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        // Sin foto de ese lado, el arrastre se frena (resistencia).
        const blocked = (dx > 0 && !onPrevious) || (dx < 0 && !onNext);
        setOffset(blocked ? dx / 4 : dx);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const origin = start.current;
        if (!origin || origin.id !== event.pointerId) return;
        const dx = event.clientX - origin.x;
        const wasSwipe = locked.current;
        reset();
        if (!wasSwipe || Math.abs(dx) < SWIPE_DISTANCE) return;
        if (dx > 0) onPrevious?.();
        else onNext?.();
      },
      onPointerCancel: reset,
    },
  };
}
