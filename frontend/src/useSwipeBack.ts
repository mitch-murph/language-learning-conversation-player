import { useRef, type TouchEvent } from "react";

/** Touch handlers: a mostly-horizontal swipe to the right calls `onBack`. */
export function useSwipeBack(onBack: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      // A second finger means a pinch, not a swipe.
      start.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.x;
      const dy = e.changedTouches[0].clientY - from.y;
      if (dx > 70 && dx > 2 * Math.abs(dy)) onBack(); // scrolling is mostly vertical
    },
  };
}
