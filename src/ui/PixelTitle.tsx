/**
 * Title lettering of "Guardiões da Palavra": the pixel title font with a metallic gold face
 * (banded from pale gold to bronze), bevel highlights, a bronze extrusion for relief, a dark
 * outline, a royal-blue rim and a drop shadow. It appears pixel by pixel, a band of light
 * crosses it every few seconds and the glow pulses softly.
 *
 * Drawn on a canvas in font pixels and scaled with crisp pixels to fit its box (never wider
 * than the container, never taller than `maxH`), so it is never cut or distorted.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementType } from 'react';
import { cx } from './kit';
import { CAP, rasterLine, TOP } from './pixelFont';

export interface TitleLine {
  text: string;
  /** Size of this line: 1 = normal, 2 = double. */
  k?: number;
}

const GOLD = ['#fff7c8', '#ffe98a', '#ffd84a', '#ffc828', '#f4ae1c', '#c8780e', '#e8a024', '#f6c040', '#e8a21e', '#c07010', '#8e4a08'];
const HI = '#fffdf0';
const LOW = '#9a520a';
const EXTRUDE = ['#6e3808', '#4a2404'];
const OUTLINE = '#160802';
const RIM = '#1c3290';
const RIM_LOW = '#0d1a5a';
const PAD = 4;

const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** One line with all its effects, in font pixels. */
function renderLine(text: string, reveal: number, shine: number | null) {
  const { w: iw, h: ih, ink } = rasterLine(text);
  const w = iw + PAD * 2;
  const h = ih + PAD * 2;
  const at = (x: number, y: number) => (x < PAD || y < PAD || x >= iw + PAD || y >= ih + PAD ? 0 : ink[(y - PAD) * iw + (x - PAD)]);
  const show = (x: number, y: number) => reveal >= 1 || hash(x >> 1, y >> 1) < reveal;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const put = (x: number, y: number, hex: string, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    img.data[i] = parseInt(hex.slice(1, 3), 16);
    img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
    img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
    img.data[i + 3] = a;
  };
  // Solid shape = face + extrusion (2 px down).
  const solid = (x: number, y: number) => at(x, y) || at(x, y - 1) || at(x, y - 2);
  const near = (x: number, y: number, f: (x: number, y: number) => number | boolean) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (f(x + dx, y + dy)) return true;
    return false;
  };
  const outl = (x: number, y: number) => solid(x, y) || near(x, y, solid);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!show(x, y)) continue;
      if (at(x, y)) {
        const r = y - PAD - TOP;
        let col = GOLD[Math.max(0, Math.min(CAP - 1, r))];
        if (!at(x, y - 1)) col = HI;
        else if (!at(x, y + 1)) col = LOW;
        else if (!at(x - 1, y) && r < CAP - 2) col = GOLD[Math.max(0, r - 2)];
        if (shine !== null && Math.abs(x - y * 0.5 - shine) < 1.5) col = HI;
        put(x, y, col);
      } else if (at(x, y - 1) || at(x, y - 2)) put(x, y, at(x, y - 1) ? EXTRUDE[0] : EXTRUDE[1]);
      else if (near(x, y, solid)) put(x, y, OUTLINE);
      else if (near(x, y, outl)) put(x, y, y > PAD + TOP + CAP / 2 ? RIM_LOW : RIM);
      else if (near(x - 1, y - 2, outl)) put(x, y, '#000000', 110);
    }
  g.putImageData(img, 0, 0);
  return c;
}

/** All lines stacked and centred; each line drawn at its own size. */
function compose(lines: TitleLine[], reveal: number, shine: number | null, out?: HTMLCanvasElement) {
  const parts = lines.map((l) => ({ c: renderLine(l.text, reveal, shine === null ? null : shine), k: l.k ?? 1 }));
  const W = Math.max(...parts.map((p) => p.c.width * p.k));
  const H = parts.reduce((s, p, i) => s + p.c.height * p.k - (i ? 6 * p.k : 0), 0);
  const c = out ?? document.createElement('canvas');
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  let y = 0;
  parts.forEach((p, i) => {
    if (i) y -= 6 * p.k;
    g.drawImage(p.c, Math.round((W - p.c.width * p.k) / 2), y, p.c.width * p.k, p.c.height * p.k);
    y += p.c.height * p.k;
  });
  return { W, H };
}

export function PixelTitle({
  lines,
  maxH,
  as: Tag = 'h1',
  className,
  animate = true,
  sparkles = false,
}: {
  lines: TitleLine[];
  /** Largest height in CSS pixels. */
  maxH: number;
  as?: ElementType;
  className?: string;
  animate?: boolean;
  sparkles?: boolean;
}) {
  const box = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const key = lines.map((l) => `${l.text}|${l.k ?? 1}`).join('/');
  const size = useMemo(() => {
    const c = document.createElement('canvas');
    return compose(lines, 1, null, c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const [scale, setScale] = useState(1);

  // Fit: the biggest scale that fits the width and maxH; whole steps when large (crisp pixels).
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => {
      const avail = el.parentElement ? el.parentElement.clientWidth : el.clientWidth;
      let s = Math.min(avail / size.W, maxH / size.H);
      if (s >= 2) s = Math.floor(s);
      setScale(Math.max(0.25, s));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [size, maxH]);

  useEffect(() => {
    const c = cv.current!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduce) {
      compose(lines, 1, null, c);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const REVEAL = 900;
    const EVERY = 4500;
    const SWEEP = 900;
    let lastDraw = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = now - t0;
      const reveal = Math.min(1, t / REVEAL);
      const cyc = (t - REVEAL - 600) % EVERY;
      const sweeping = t > REVEAL + 600 && cyc < SWEEP;
      // Redraw only while something changes (the reveal or a sweep).
      const state = reveal < 1 ? t : sweeping ? Math.floor(cyc / 30) : -2;
      if (state === lastDraw) return;
      lastDraw = state;
      const shine = sweeping ? (cyc / SWEEP) * (size.W + 40) - 20 : null;
      compose(lines, reveal, shine, c);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, animate]);

  const label = lines.map((l) => l.text).join(' ');
  return (
    <Tag ref={box} className={cx('relative mx-auto block w-fit leading-none', className)}>
      <span className="sr-only">{label}</span>
      <canvas
        ref={cv}
        aria-hidden
        className={cx('pixelated block', animate && 'pt-glow')}
        style={{ width: Math.round(size.W * scale), height: Math.round(size.H * scale) }}
      />
      {sparkles &&
        [
          [6, 18, 0],
          [92, 12, 0.7],
          [50, -4, 1.3],
          [20, 88, 0.4],
          [80, 90, 1],
        ].map(([x, y, d], i) => <span key={i} className="pt-spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} aria-hidden />)}
    </Tag>
  );
}
