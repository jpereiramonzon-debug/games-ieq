/**
 * Selector background: blue diamonds on black, big in the middle and shrinking to dots at the
 * edges (the 16-bit "tile" pattern). Drawn once per resize on a small canvas, scaled up crisp.
 */
import { useEffect, useRef } from 'react';

export function DiamondBg() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const draw = () => {
      const W = (cv.width = Math.ceil(innerWidth / 2));
      const H = (cv.height = Math.ceil(innerHeight / 2));
      const g = cv.getContext('2d')!;
      g.fillStyle = '#02040c';
      g.fillRect(0, 0, W, H);
      const S = 14;
      const maxD = Math.hypot(W / 2, H / 2);
      for (let y = 0; y <= H + S; y += S)
        for (let x = (y / S) % 2 ? S / 2 : 0; x <= W + S; x += S) {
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
    draw();
    addEventListener('resize', draw);
    return () => removeEventListener('resize', draw);
  }, []);
  return <canvas ref={ref} className="pixelated pointer-events-none absolute inset-0 -z-10 h-full w-full" aria-hidden />;
}
