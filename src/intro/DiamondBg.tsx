/**
 * Selector background: blue diamonds on black, big in the middle and shrinking to dots at the
 * edges (the 16-bit "tile" pattern). Drawn on a small canvas, scaled up crisp. When the cover
 * strip (`scroller`) is swiped, the pattern slides sideways with it, slower (parallax).
 */
import { useEffect, useRef, type RefObject } from 'react';

export function DiamondBg({ scroller }: { scroller?: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    let raf = 0;
    const draw = () => {
      raf = 0;
      // Half-resolution canvas: 0.3 of the strip's scroll in CSS px = 0.15 here.
      const shift = (scroller?.current?.scrollLeft ?? 0) * 0.15;
      const W = (cv.width = Math.ceil(innerWidth / 2));
      const H = (cv.height = Math.ceil(innerHeight / 2));
      const g = cv.getContext('2d')!;
      g.fillStyle = '#02040c';
      g.fillRect(0, 0, W, H);
      const S = 14;
      const maxD = Math.hypot(W / 2, H / 2);
      for (let y = 0; y <= H + S; y += S)
        for (let x0 = (y / S) % 2 ? S / 2 : 0; x0 <= W + S * 2; x0 += S) {
          const x = x0 - (shift % S) - S;
          const d = Math.hypot((x - W / 2) * 0.8, y - H / 2) / maxD;
          const k = Math.max(0, 1 - d * 1.3);
          if (k <= 0.04) continue;
          const r = Math.max(1, Math.round(S * 0.62 * Math.pow(k, 0.7)));
          // Lighter blue in the middle, deeper toward the edges.
          const l = Math.round(24 + 26 * k);
          g.fillStyle = `hsl(220 68% ${l}%)`;
          g.beginPath();
          g.moveTo(x, y - r);
          g.lineTo(x + r, y);
          g.lineTo(x, y + r);
          g.lineTo(x - r, y);
          g.fill();
        }
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    const el = scroller?.current;
    addEventListener('resize', ask);
    el?.addEventListener('scroll', ask, { passive: true });
    return () => {
      removeEventListener('resize', ask);
      el?.removeEventListener('scroll', ask);
      cancelAnimationFrame(raf);
    };
  }, [scroller]);
  return <canvas ref={ref} className="pixelated pointer-events-none absolute inset-0 -z-10 h-full w-full" aria-hidden />;
}
