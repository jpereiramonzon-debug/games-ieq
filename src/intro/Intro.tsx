/**
 * Opening "Guardiões da Palavra": an animated scene built from layers cut out of the title art
 * (public/media/imagens/abertura). No music or sound.
 *
 *  0.0 s  night: the camera flies over the landscape from the left; the cast is in silhouette
 *  3.6 s  the camera pulls back to the whole scene while the sky brightens
 *  4.6 s  each hero lights up in turn with a flash, a pop and a burst of pixel sparks
 *  7.6 s  the animals roar (camera shake)
 *  8.0 s  the title drops in with a bounce, light rays start turning behind it
 *  9.0 s  "Toque para começar"; the scene keeps living (breathing, doves, clouds, waterfalls,
 *         palms swaying, motes of light) until the tap, then a mosaic wipe opens the menu.
 *
 * A tap during the sequence jumps to the end. The art is drawn on one canvas in art pixels
 * (1672x941) through a camera transform: it covers the screen in landscape and fits inside it,
 * over a blurred copy, in portrait.
 */
import { useEffect, useRef, useState } from 'react';
import * as ART from '../games/pixel/art';
import { enterFullscreen } from '../ui/fullscreen';
import { cx } from '../ui/kit';
import { PixelTitle } from '../ui/PixelTitle';
import { ART_H, ART_W, LAYERS, type LayerId } from './layers';
import { Mosaic } from './Mosaic';

const DIR = '/media/imagens/abertura/';
/** Back to front (who stands in front of whom in the art). */
const DRAW: LayerId[] = ['noe', 'pedro', 'jesus', 'tentador', 'golias', 'ester', 'jose', 'davi', 'rei'];
/** Order in which the heroes light up. */
const REVEAL: LayerId[] = ['jesus', 'pedro', 'noe', 'ester', 'golias', 'tentador', 'jose', 'davi', 'rei'];
const BEASTS: LayerId[] = ['bear', 'lion', 'camel'];

const T_PULL = 3.6;
const T_REVEAL = 4.6;
const STEP = 0.32;
const T_BEASTS = T_REVEAL + REVEAL.length * STEP;
const T_LOGO = T_BEASTS + 0.4;
const T_READY = T_LOGO + 1.1;

type Img = HTMLImageElement;
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  s: number;
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function bounce(x: number) {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

/** Same shape as the layer, filled with one colour (silhouette / flash). */
function tinted(img: Img, color: string) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function load(src: string) {
  return new Promise<Img>((ok, bad) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => ok(i);
    i.onerror = bad;
    i.src = src;
  });
}

const GAME_NAME: Record<string, string> = { life: 'Jesus: o caminho', run: 'Corrida da fé', david: 'Davi', samson: 'Sansão', peter: 'Pedro', joseph: 'José' };
export const LAST_KEY = 'gp-last';
function lastGame() {
  try {
    const g = localStorage.getItem(LAST_KEY);
    return g && GAME_NAME[g] ? g : null;
  } catch {
    return null;
  }
}

/** The cast gallery ("Personagens"): the figures of the opening, with who they are. */
const CAST_INFO: { id: LayerId; name: string; role: string; ref: string; villain?: boolean }[] = [
  { id: 'jesus', name: 'Jesus', role: 'O Filho de Deus, que cura, ensina e vence a morte.', ref: 'Evangelhos' },
  { id: 'pedro', name: 'Pedro', role: 'O pescador que andou sobre as águas e recebeu as chaves.', ref: 'Mateus 14; 16' },
  { id: 'noe', name: 'Noé', role: 'Construiu a arca e salvou a sua família e os animais.', ref: 'Gênesis 6–9' },
  { id: 'ester', name: 'Ester', role: 'A rainha corajosa que salvou o seu povo.', ref: 'Ester 4:14' },
  { id: 'golias', name: 'Golias', role: 'O gigante filisteu derrubado por uma pedra.', ref: '1 Samuel 17', villain: true },
  { id: 'tentador', name: 'O tentador', role: 'O inimigo que tentou Jesus no deserto.', ref: 'Mateus 4', villain: true },
  { id: 'jose', name: 'José', role: 'O sonhador que governou o Egito e perdoou os irmãos.', ref: 'Gênesis 37–50' },
  { id: 'davi', name: 'Davi', role: 'O pastor de Belém, da funda e da harpa.', ref: '1 Samuel 16–17' },
  { id: 'rei', name: 'O rei', role: 'O trono de Israel que Davi um dia herdaria.', ref: '1 Samuel' },
  { id: 'lion', name: 'Leão', role: 'Davi e Sansão enfrentaram leões com a força de Deus.', ref: 'Juízes 14; 1 Samuel 17:34' },
  { id: 'bear', name: 'Urso', role: 'Davi livrou as ovelhas do urso.', ref: '1 Samuel 17:34-36' },
  { id: 'camel', name: 'Camelo', role: 'As caravanas que levaram José ao Egito.', ref: 'Gênesis 37:25' },
];

export function Intro({ onDone, onSettings }: { onDone: (game: string | null) => void; onSettings: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [out, setOut] = useState<false | { game: string | null }>(false);
  const [menu, setMenu] = useState(false);
  const [cast, setCast] = useState(false);
  const last = useState(lastGame)[0];
  const menuRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const skip = useRef(false);

  useEffect(() => {
    const canvas = cv.current!;
    const ctx = canvas.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let alive = true;
    let start = 0;
    let readyShown = false;
    const ids = Object.keys(LAYERS) as LayerId[];
    const img = {} as Record<LayerId, Img>;
    const dark = {} as Record<LayerId, HTMLCanvasElement>;
    const white = {} as Record<LayerId, HTMLCanvasElement>;
    let base: Img | null = null;
    let blur: HTMLCanvasElement | null = null;
    const parts: Particle[] = [];
    const flashed = new Set<LayerId>();
    let logoBurst = false;
    let shake = 0;

    Promise.all([load(DIR + 'base.webp'), ...ids.map((k) => load(`${DIR}${k}.webp`))])
      .then(([b, ...ls]) => {
        if (!alive) return;
        base = b;
        ids.forEach((k, i) => {
          img[k] = ls[i];
          dark[k] = tinted(ls[i], '#070b1e');
          white[k] = tinted(ls[i], '#ffffff');
        });
        // Tiny copy of the scene: scaled up, it is the blurred backdrop for portrait screens.
        blur = document.createElement('canvas');
        blur.width = 84;
        blur.height = 47;
        blur.getContext('2d')!.drawImage(b, 0, 0, 84, 47);
        start = performance.now();
        if (reduce) skip.current = true;
        setLoaded(true);
        raf = requestAnimationFrame(frame);
      })
      .catch(() => alive && onDone(null));

    const burst = (x: number, y: number, n: number, colors: string[], speed = 260, up = 0) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.65);
        const max = 0.5 + Math.random() * 0.7;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: max, max, c: colors[i % colors.length], s: 4 + Math.round(Math.random() * 2) * 2 });
      }
    };

    // Clouds drifting across the sky (pixel clouds, 4 art pixels per pixel like the art).
    const clouds = [
      { x: 80, y: 18, s: 34, seed: 3, v: 7 },
      { x: 1160, y: 8, s: 28, seed: 7, v: 5 },
      { x: 620, y: 52, s: 22, seed: 11, v: 9 },
    ];

    let last = performance.now();
    function frame(now: number) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let t = (now - start) / 1000;
      if (skip.current && t < T_READY) {
        start = now - T_READY * 1000;
        t = T_READY;
        for (const k of REVEAL) flashed.add(k);
        logoBurst = true;
      }
      if (t >= T_READY && !readyShown) {
        readyShown = true;
        setReady(true);
      }

      // ---- canvas size (device pixels, capped for phones)
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(canvas.clientWidth * dpr);
      const H = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      if (!base || !blur) return;

      // ---- camera: zoomed over the cast at night, then the whole scene
      const portrait = H > W;
      const fit = portrait ? W / ART_W : Math.max(W / ART_W, H / ART_H);
      const pull = ease((t - T_PULL) / 1.0);
      const pan = ease(t / T_PULL);
      let zoom = lerp(lerp(1.85, 1.6, pan), 1, pull);
      let cx = lerp(lerp(300, 1360, pan), ART_W / 2, pull);
      let cy = lerp(520, ART_H / 2, pull);
      // Slow drift once everything is on screen.
      const idle = Math.max(0, t - T_READY);
      zoom *= 1 + 0.015 * Math.sin(idle * 0.25);
      cx += Math.sin(idle * 0.2) * 10;
      const s = fit * zoom;
      const vw = W / s;
      const vh = H / s;
      if (!portrait) {
        cx = Math.max(vw / 2, Math.min(ART_W - vw / 2, cx));
        // When the art is taller than the screen, keep the title: crop more from the bottom.
        const minY = vh / 2;
        const maxY = ART_H - vh / 2;
        cy = pull >= 1 ? lerp(minY, maxY, 0.08) : Math.max(minY, Math.min(maxY, cy));
      }
      if (shake > 0) {
        cx += (Math.random() - 0.5) * shake * 12;
        cy += (Math.random() - 0.5) * shake * 12;
        shake = Math.max(0, shake - dt * 2.5);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.fillStyle = '#05070f';
      ctx.fillRect(0, 0, W, H);
      if (portrait) {
        ctx.globalAlpha = 0.7;
        const bs = Math.max(W / 84, H / 47);
        ctx.drawImage(blur, W / 2 - 42 * bs, H / 2 - 23.5 * bs, 84 * bs, 47 * bs);
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(s, 0, 0, s, W / 2 - cx * s, H / 2 - cy * s);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, ART_W, ART_H);
      ctx.clip();
      ctx.imageSmoothingQuality = s < 1 ? 'high' : 'low';

      // ---- background
      ctx.drawImage(base, 0, 0);
      // Waterfalls: bright streaks running down.
      for (const [x0, y0, w, h] of [
        [84, 286, 58, 96],
        [1004, 772, 100, 150],
      ]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, w, h);
        ctx.clip();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 7; i++) {
          const x = x0 + ((i * 37) % w);
          const y = y0 + ((t * 120 + i * 53) % (h + 30)) - 30;
          ctx.fillRect(x, y, 4, 22);
        }
        ctx.restore();
      }
      // Palms swaying: thin slices of the tree tops shifted, more at the top.
      for (const [x0, y0, w, h, k] of [
        [1540, 196, 132, 150, 5],
        [1222, 330, 92, 80, 3],
        [1276, 276, 50, 40, 2],
      ]) {
        const sway = Math.sin(t * 1.4 + x0) * k;
        for (let y = 0; y < h; y += 4) {
          const off = Math.round(sway * (1 - y / h));
          if (off) ctx.drawImage(base, x0, y0 + y, w, 4, x0 + off, y0 + y, w, 4);
        }
      }
      // Foreground bushes rustling.
      for (const [x0, y0, w, h] of [
        [700, 820, 260, 121],
        [1480, 780, 192, 161],
      ]) {
        const sway = Math.sin(t * 1.9 + x0) * 2;
        for (let y = 0; y < h; y += 4) {
          const off = Math.round(sway * (1 - y / h));
          if (off) ctx.drawImage(base, x0, y0 + y, w, 4, x0 + off, y0 + y, w, 4);
        }
      }
      // Clouds.
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.scale(4, 4);
      for (const c of clouds) {
        const x = (((c.x + t * c.v) % (ART_W + 300)) - 150) / 4;
        ART.cloud(ctx, Math.round(x), c.y / 4, c.s, c.seed);
      }
      ctx.restore();

      // ---- light: sunburst behind the title
      const sunX = 845;
      const sunY = 190;
      const dawn = ease((t - 1.5) / (T_LOGO - 1.5));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 420);
      g.addColorStop(0, `rgba(255,246,200,${0.2 * dawn})`);
      g.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sunX - 520, sunY - 520, 1040, 1040);
      ctx.translate(sunX, sunY);
      ctx.rotate(t * 0.06);
      ctx.fillStyle = `rgba(255,240,170,${0.22 * dawn * (0.85 + 0.15 * Math.sin(t * 2))})`;
      for (let i = 0; i < 16; i++) {
        ctx.rotate((Math.PI * 2) / 16);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-34, -640);
        ctx.lineTo(34, -640);
        ctx.fill();
      }
      ctx.restore();

      // ---- doves gliding in loops, wings beating (squash)
      for (const [k, ph] of [
        ['dove1', 0],
        ['dove2', 2],
      ] as const) {
        const [x, y, w, h] = LAYERS[k];
        const dx = Math.sin(t * 0.7 + ph) * 40;
        const dy = Math.sin(t * 1.4 + ph) * 14;
        const flap = 0.82 + 0.18 * Math.abs(Math.sin(t * 5 + ph));
        ctx.drawImage(img[k], x + dx, y + dy + (h * (1 - flap)) / 2, w, h * flap);
      }

      // ---- the cast
      const night = 1 - ease((t - 0.3) / (T_LOGO - 0.3));
      const drawActor = (k: LayerId, revealAt: number, i: number) => {
        const [x, y, w, h] = LAYERS[k];
        const since = t - revealAt;
        const lit = since >= 0;
        const breathe = 1 + 0.014 * Math.sin(t * 2.2 + i * 1.3);
        // Pop when lit: stretch up, settle with a small bounce.
        const pop = lit && since < 0.45 ? Math.sin((since / 0.45) * Math.PI) * 0.07 : 0;
        const sy = breathe + pop;
        const sx = 1 + pop * 0.4 - (breathe - 1) * 0.5;
        const fx = x + w / 2;
        const fy = y + h;
        const dw = w * sx;
        const dh = h * sy;
        const src = lit ? img[k] : dark[k];
        ctx.drawImage(src, fx - dw / 2, fy - dh, dw, dh);
        if (lit && since < 0.5) {
          ctx.globalAlpha = 1 - since / 0.5;
          ctx.drawImage(white[k], fx - dw / 2, fy - dh, dw, dh);
          ctx.globalAlpha = 1;
        }
        if (lit && !flashed.has(k)) {
          flashed.add(k);
          burst(fx, y + h * 0.4, 26, ['#fff6b0', '#ffd23a', '#ffffff', '#8ad8ff']);
          burst(fx, fy - 4, 10, ['#e8d8b0', '#c8b088'], 120, 40);
        }
      };
      DRAW.forEach((k, i) => drawActor(k, T_REVEAL + REVEAL.indexOf(k) * STEP, i));
      // The tempter's eyes glow.
      if (t > T_REVEAL + 5 * STEP) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const a = 0.35 + 0.3 * Math.sin(t * 3);
        for (const ex of [1013, 1031]) {
          const eg = ctx.createRadialGradient(ex, 463, 0, ex, 463, 14);
          eg.addColorStop(0, `rgba(255,60,40,${a})`);
          eg.addColorStop(1, 'rgba(255,60,40,0)');
          ctx.fillStyle = eg;
          ctx.fillRect(ex - 14, 449, 28, 28);
        }
        ctx.restore();
      }
      if (t >= T_BEASTS && !flashed.has('lion')) {
        shake = 1;
        flashed.add('lion');
      }
      BEASTS.forEach((k, i) => drawActor(k, T_BEASTS, i + 3));

      // ---- night tint over everything drawn so far
      if (night > 0) {
        ctx.fillStyle = `rgba(6,10,40,${0.72 * night})`;
        ctx.fillRect(-50, -50, ART_W + 100, ART_H + 100);
      }

      // ---- title drops in with a bounce
      if (t >= T_LOGO) {
        const [x, y, w, h] = LAYERS.logo;
        const k = Math.min(1, (t - T_LOGO) / 0.9);
        const dy = (1 - bounce(k)) * -(y + h + 40);
        const pulse = 1 + 0.012 * Math.sin(t * 2);
        ctx.drawImage(img.logo, x + (w * (1 - pulse)) / 2, y + dy + (h * (1 - pulse)) / 2, w * pulse, h * pulse);
        // A band of light crossing the title every few seconds.
        const sweep = ((t - T_LOGO - 0.8) % 4) / 1.2;
        if (sweep > 0 && sweep < 1 && k >= 1) {
          // Only the title's own pixels light up: a vertical band of its white silhouette.
          const bx = x + sweep * (w + 160) - 80;
          ctx.save();
          ctx.beginPath();
          ctx.rect(bx - 50, y, 100, h);
          ctx.clip();
          ctx.globalAlpha = 0.28;
          ctx.drawImage(white.logo, x, y, w, h);
          ctx.beginPath();
          ctx.rect(bx - 20, y, 40, h);
          ctx.clip();
          ctx.drawImage(white.logo, x, y, w, h);
          ctx.restore();
        }
        if (k >= 0.36 && !logoBurst) {
          logoBurst = true;
          shake = 0.6;
          burst(sunX, 230, 50, ['#fff6b0', '#ffd23a', '#ffffff', '#ffb02a'], 420);
        }
      }

      // ---- motes of light floating up, sparkles around the title
      if (t > T_PULL && Math.random() < 0.25) {
        parts.push({ x: Math.random() * ART_W, y: ART_H + 10, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 40, life: 6, max: 6, c: '#fff2a8', s: 4 });
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.max < 3) {
          p.vx *= 0.94;
          p.vy = p.vy * 0.94 + 260 * dt;
        }
        ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      }
      ctx.globalAlpha = 1;
      if (t > T_LOGO + 0.6)
        for (let i = 0; i < 9; i++) ART.sparkle(ctx, 470 + ((i * 97) % 760), 50 + ((i * 53) % 290), 6 + (i % 3) * 2, t * (1.6 + (i % 3) * 0.5) + i * 1.7);

      ctx.restore();
      // ---- flash when the title lands, fade from black at the start
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const fl = t - T_LOGO - 0.33;
      if (fl > 0 && fl < 0.45) {
        ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - fl / 0.45)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (t < 0.9) {
        ctx.fillStyle = `rgba(5,7,15,${1 - t / 0.9})`;
        ctx.fillRect(0, 0, W, H);
      }
      // Vignette.
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = () => {
    enterFullscreen();
    if (!ready) skip.current = true;
    else if (!menu) setMenu(true);
  };
  const leave = (game: string | null) => !out && setOut({ game });

  // Focus the first option when the menu opens; arrows move between the plaques.
  useEffect(() => {
    if (menu && !cast) menuRef.current?.querySelector('button')?.focus();
  }, [menu, cast]);

  useEffect(() => {
    // Capture phase: the key is the intro's alone, so it never reaches the selector underneath.
    const k = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (cast) {
        if (e.key === 'Escape') setCast(false);
        return;
      }
      if (menu) {
        const bs = [...(menuRef.current?.querySelectorAll('button') ?? [])];
        const i = bs.indexOf(document.activeElement as HTMLButtonElement);
        const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
        if (d && bs.length) {
          e.preventDefault();
          bs[(i + d + bs.length) % bs.length].focus();
        }
        return; // Enter / Space press the focused plaque.
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-[#05070f]"
      onPointerDown={go}
      role="button"
      tabIndex={0}
      aria-label="Guardiões da Palavra. Toque para começar."
    >
      <canvas ref={cv} className="absolute inset-0 h-full w-full" aria-hidden />
      {!loaded && <span className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-4 border-[#e8b830] border-t-transparent" aria-label="Carregando" />}
      {ready && !menu && (
        <p className="intro-tap rpg-text pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8 text-center text-xl">
          Toque para começar
        </p>
      )}
      {menu && (
        <nav
          ref={menuRef}
          aria-label="Menu principal"
          className="animate-rise absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="mx-auto grid max-w-xl grid-cols-1 gap-2 landscape:grid-cols-2 sm:grid-cols-2">
            <button className="rpg-wood rpg-plaque min-h-12 px-4 text-lg short:min-h-11" onClick={() => leave(null)}>
              Iniciar jogo
            </button>
            <button className="rpg-wood rpg-plaque min-h-12 px-4 text-lg disabled:opacity-45 short:min-h-11" disabled={!last} onClick={() => last && leave(last)} title={last ? GAME_NAME[last] : 'Nenhum jogo começado ainda'}>
              Continuar{last && <span className="ml-1 text-sm normal-case tracking-normal opacity-85">· {GAME_NAME[last]}</span>}
            </button>
            <button className="rpg-wood rpg-plaque min-h-12 px-4 text-lg short:min-h-11" onClick={() => setCast(true)}>
              Personagens
            </button>
            <button className="rpg-wood rpg-plaque min-h-12 px-4 text-lg short:min-h-11" onClick={onSettings}>
              Configurações
            </button>
          </div>
        </nav>
      )}
      {cast && (
        <div className="animate-rise absolute inset-0 z-10 flex flex-col bg-[#050a24]/95" role="dialog" aria-modal="true" aria-label="Personagens" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex shrink-0 items-center gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
            <div className="min-w-0 flex-1">
              <PixelTitle as="h2" lines={[{ text: 'Personagens' }]} maxH={34} className="!mx-0" />
            </div>
            <button className="rpg-wood rpg-plaque min-h-11 px-4" onClick={() => setCast(false)} autoFocus>
              Voltar
            </button>
          </div>
          <ul className="grid flex-1 grid-cols-2 gap-3 overflow-y-auto p-4 sm:grid-cols-3 lg:grid-cols-4 landscape:grid-cols-4">
            {CAST_INFO.map((c) => (
              <li key={c.id} className="rpg-frame font-pixel flex flex-col items-center gap-1 p-2 text-center">
                <span className="grid h-28 w-full place-items-center overflow-hidden rounded-sm bg-gradient-to-b from-[#7ab8f0] to-[#2a5ac8]">
                  <img src={`${DIR}${c.id}.webp`} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                </span>
                <span className={cx('t-sub text-sm', c.villain && '!text-[#ff8a7a]')}>
                  {c.name}
                  {c.villain && <span className="ml-1 text-[10px] tracking-normal">(vilão)</span>}
                </span>
                <span className="text-xs leading-snug text-[#3a2414]">{c.role}</span>
                <span className="text-[10px] text-[#7a5a3a]">{c.ref}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {out && <Mosaic mode="out" onEnd={() => onDone(out.game)} />}
    </div>
  );
}
