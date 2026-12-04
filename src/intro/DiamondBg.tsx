/**
 * Selector background: blue diamonds on black, big in the middle and shrinking to dots at the
 * edges (the 16-bit "tile" pattern). Drawn on a small canvas, scaled up crisp.
 *
 * It is always in motion: the pattern drifts slowly sideways and gently breathes; when the
 * cover strip (`scroller`) is swiped it also slides with it, slower (parallax).
 */
import { useEffect, useRef, type RefObject } from 'react';

/** Drift speed in canvas px per second (the canvas is half the screen resolution). */
const DRIFT = 7;

/** `dim`: a quieter version for screens with a lot of text on top (game menus). */
export function DiamondBg({ scroller, dim = false, className }: { scroller?: RefObject<HTMLElement | null>; dim?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    const resize = () => {
      W = cv.width = Math.ceil(innerWidth / 2);
      H = cv.height = Math.ceil(innerHeight / 2);
    };
    resize();
    const S = 14;
    const draw = (t: number) => {
      // 0.3 of the strip's scroll in CSS px = 0.15 on this half-size canvas.
      const shift = (scroller?.current?.scrollLeft ?? 0) * 0.15 + (still ? 0 : (t / 1000) * DRIFT);
      const breathe = still ? 1 : 0.92 + 0.08 * Math.sin(t / 900);
      g.fillStyle = '#02040c';
      g.fillRect(0, 0, W, H);
      const maxD = Math.hypot(W / 2, H / 2);
      const off = shift % S;
      for (let y = 0; y <= H + S; y += S)
        for (let x0 = (y / S) % 2 ? S / 2 : 0; x0 <= W + S * 2; x0 += S) {
          const x = x0 - off - S;
          const d = Math.hypot((x - W / 2) * 0.8, y - H / 2) / maxD;
          const k = Math.max(0, 1 - d * 1.3);
          if (k <= 0.04) continue;
          const r = Math.max(1, Math.round(S * 0.62 * Math.pow(k, 0.7) * breathe));
          // Lighter blue in the middle, deeper toward the edges.
          g.fillStyle = dim ? `hsl(222 55% ${Math.round(12 + 14 * k)}%)` : `hsl(220 68% ${Math.round(24 + 26 * k)}%)`;
          g.beginPath();
          g.moveTo(x, y - r);
          g.lineTo(x + r, y);
          g.lineTo(x, y + r);
          g.lineTo(x - r, y);
          g.fill();
        }
    };
    // ~30 fps is plenty for pixel tiles and spares the battery.
    let raf = 0;
    let last = -1e9;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return;
      last = t;
      draw(t);
    };
    const redraw = () => draw(performance.now());
    if (still) redraw();
    else raf = requestAnimationFrame(tick);
    const el = scroller?.current;
    const onResize = () => {
      resize();
      redraw();
    };
    addEventListener('resize', onResize);
    if (still) el?.addEventListener('scroll', redraw, { passive: true });
    return () => {
      removeEventListener('resize', onResize);
      el?.removeEventListener('scroll', redraw);
      cancelAnimationFrame(raf);
    };
  }, [scroller, dim]);
  return <canvas ref={ref} className={className ?? 'pixelated pointer-events-none absolute inset-0 -z-10 h-full w-full'} aria-hidden />;
}
