/**
 * Diamond mosaic wipe (the 16-bit "pixel tiles" transition). `out` covers the screen from the
 * centre outward; `in` uncovers it. Calls `onEnd` when finished. Pure canvas, ~0.7 s.
 */
import { useEffect, useRef } from 'react';

/** `edges`: with `out`, the picture breaks up from the edges in (the centre goes last). */
export function Mosaic({ mode, onEnd, ms = 700, color = '#05070f', edges = false }: { mode: 'in' | 'out'; onEnd?: () => void; ms?: number; color?: string; edges?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const W = (cv.width = Math.ceil(innerWidth / 2));
    const H = (cv.height = Math.ceil(innerHeight / 2));
    const S = 14;
    const maxD = Math.hypot(W / 2, H / 2);
    const t0 = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      for (let y = 0; y <= H + S; y += S)
        for (let x = (y / S) % 2 ? S / 2 : 0; x <= W + S; x += S) {
          const d0 = Math.hypot(x - W / 2, y - H / 2) / maxD;
          const d = edges ? 1 - d0 : d0;
          // Each tile grows (out) or shrinks (in) a little after the tiles nearer the centre.
          let s = Math.max(0, Math.min(1, k * 1.8 - d * 0.8));
          if (mode === 'in') s = 1 - s;
          if (s <= 0) continue;
          const r = (S * 0.75) * s;
          ctx.beginPath();
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r, y);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r, y);
          ctx.fill();
        }
      if (k < 1) raf = requestAnimationFrame(draw);
      else end.current?.();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mode, ms, color, edges]);
  return <canvas ref={ref} className="pixelated pointer-events-none fixed inset-0 z-[60] h-full w-full" aria-hidden />;
}
