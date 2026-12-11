/**
 * Drawing of the Arena: the eight stages (static layers rendered once per size, then lights and
 * particles animated on top), the fighters with their sprites, wings and auras, and every effect.
 */
import { frame, FW, FH, PIVOT_X, PIVOT_Y } from '../platform/rig';
import { SCALE } from '../pixel/stage';
import { FLOOR, type Fight, type FState } from './engine';
import type { Fighter, StageId } from './fighters';
import { SHEETS } from './sheets';

const VH = 180;
/** Fighters are drawn at twice the rig's logical size. */
export const SPRITE = 2;

type Ctx = CanvasRenderingContext2D;
const r = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
function grad(ctx: Ctx, w: number, stops: string[], h = VH) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
/** Ridge line from a few sines (stable per seed). */
function ridge(ctx: Ctx, w: number, base: number, amp: number, color: string, seed: number, freq = 0.02) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VH);
  for (let x = 0; x <= w; x += 2) {
    const y = base - amp * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 1.7) + 0.15 * Math.sin(x * freq * 5.1 + seed * 3.1));
    ctx.lineTo(x, Math.round(y));
  }
  ctx.lineTo(w, VH);
  ctx.fill();
}
function stars(ctx: Ctx, w: number, n: number, maxY: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const x = (Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233 + seed) * 12345.678) % 1;
    r(ctx, Math.abs(x) * w, Math.abs(y) * maxY, 1, 1, i % 5 ? '#ffffff88' : '#ffffffdd');
  }
}
function column(ctx: Ctx, x: number, top: number, h: number, wd: number, light: string, dark: string, cap: string) {
  r(ctx, x, top, wd, h, light);
  r(ctx, x + wd * 0.65, top, wd * 0.35, h, dark);
  for (let k = 0; k < 3; k++) r(ctx, x + 2 + k * (wd / 3), top + 6, 1, h - 12, dark + '88');
  r(ctx, x - 3, top - 5, wd + 6, 6, cap);
  r(ctx, x - 3, top + h - 2, wd + 6, 5, cap);
}
/** Floor: tiles or ground from FLOOR down, with a lit edge. */
function floor(ctx: Ctx, w: number, a: string, b: string, edge: string, tile = 24) {
  r(ctx, 0, FLOOR, w, VH - FLOOR, a);
  for (let x = 0; x < w; x += tile) {
    r(ctx, x, FLOOR + 1, 1, VH - FLOOR, b);
    r(ctx, x + tile / 2, FLOOR + 10, 1, VH - FLOOR, b);
  }
  r(ctx, 0, FLOOR + 9, w, 1, b);
  r(ctx, 0, FLOOR, w, 2, edge);
}
function tent(ctx: Ctx, x: number, y: number, s: number, c: string, d: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 14 * s, y - 14 * s);
  ctx.lineTo(x + 28 * s, y);
  ctx.fill();
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.moveTo(x + 14 * s, y - 14 * s);
  ctx.lineTo(x + 28 * s, y);
  ctx.lineTo(x + 18 * s, y);
  ctx.fill();
}

function paintStatic(ctx: Ctx, w: number, id: StageId) {
  switch (id) {
    case 'ela': {
      grad(ctx, w, ['#5aa0e0', '#9ad0f0', '#e8f0e0'], FLOOR);
      ctx.fillStyle = '#fff8d0';
      ctx.beginPath();
      ctx.arc(w * 0.82, 30, 12, 0, 7);
      ctx.fill();
      ridge(ctx, w, 98, 18, '#8aa8b8', 1.3, 0.015);
      ridge(ctx, w, 120, 14, '#7a9a5a', 2.1, 0.02);
      ridge(ctx, w, 140, 8, '#6a8a44', 4.2, 0.03);
      for (let k = 0; k < 4; k++) tent(ctx, 12 + k * 24, 140, 0.8, '#e8dcc0', '#b8a888');
      for (let k = 0; k < 4; k++) tent(ctx, w - 110 + k * 24, 140, 0.8, '#c86a4a', '#8a3a2a');
      r(ctx, w * 0.45, 150, w * 0.1, 4, '#5a9ad0');
      floor(ctx, w, '#c8a868', '#a88a48', '#e8d090', 30);
      break;
    }
    case 'egito': {
      grad(ctx, w, ['#e8783a', '#f8b860', '#fde8b0'], FLOOR);
      ctx.fillStyle = '#fff0b0';
      ctx.beginPath();
      ctx.arc(w * 0.5, 70, 18, 0, 7);
      ctx.fill();
      for (const [x, s] of [
        [w * 0.12, 1],
        [w * 0.3, 0.7],
        [w * 0.78, 0.85],
      ] as const) {
        ctx.fillStyle = '#d89a50';
        ctx.beginPath();
        ctx.moveTo(x - 40 * s, 140);
        ctx.lineTo(x, 140 - 56 * s);
        ctx.lineTo(x + 40 * s, 140);
        ctx.fill();
        ctx.fillStyle = '#b87a38';
        ctx.beginPath();
        ctx.moveTo(x, 140 - 56 * s);
        ctx.lineTo(x + 40 * s, 140);
        ctx.lineTo(x + 6 * s, 140);
        ctx.fill();
      }
      for (let x = 6; x < w; x += 64) {
        column(ctx, x, 40, 120, 14, '#f0dcb0', '#c8a878', '#e8b830');
        for (let y = 60; y < 150; y += 18) r(ctx, x, y, 14, 3, ['#2a5ad8', '#3aa04a', '#d8382a'][(y / 18) % 3 | 0]);
      }
      r(ctx, 0, 34, w, 6, '#e8b830');
      floor(ctx, w, '#d8b070', '#b8904a', '#f0d090', 24);
      break;
    }
    case 'carmelo': {
      grad(ctx, w, ['#3a2a6a', '#a84a6a', '#f8a060'], FLOOR);
      stars(ctx, w, 20, 40, 3);
      ctx.fillStyle = '#4a2a3a';
      ctx.beginPath();
      ctx.moveTo(w * 0.2, 160);
      ctx.lineTo(w * 0.5, 50);
      ctx.lineTo(w * 0.8, 160);
      ctx.fill();
      ridge(ctx, w, 135, 12, '#5a3a3a', 5.1, 0.025);
      // The altar of twelve stones on the top (1 Kings 18:31).
      for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) r(ctx, w * 0.5 - 12 + j * 8, 50 - k * 4, 7, 4, k % 2 ? '#8a7a6a' : '#a89a8a');
      floor(ctx, w, '#6a5040', '#4a3424', '#a88a68', 28);
      break;
    }
    case 'jerusalem': {
      grad(ctx, w, ['#0a0e2a', '#1e2a5a', '#3a3a6a'], FLOOR);
      stars(ctx, w, 50, 70, 7);
      ctx.fillStyle = '#f0f0e0';
      ctx.beginPath();
      ctx.arc(w * 0.15, 28, 9, 0, 7);
      ctx.fill();
      r(ctx, 0, 62, w, 98, '#3a3248');
      for (let x = 0; x < w; x += 46) {
        r(ctx, x + 8, 76, 30, 84, '#141024');
        ctx.fillStyle = '#141024';
        ctx.beginPath();
        ctx.arc(x + 23, 76, 15, Math.PI, 0);
        ctx.fill();
        column(ctx, x, 62, 98, 8, '#e8e0d0', '#a8a090', '#e8b830');
      }
      r(ctx, 0, 56, w, 7, '#e8b830');
      floor(ctx, w, '#d8d0c8', '#a8a098', '#f8f0e8', 20);
      for (let x = 0; x < w; x += 40) r(ctx, x, FLOOR + 2, 20, VH - FLOOR, '#c8c0b844');
      break;
    }
    case 'babilonia': {
      grad(ctx, w, ['#3a1018', '#a83a2a', '#f8904a'], FLOOR);
      // Ziggurat.
      for (let k = 0; k < 5; k++) r(ctx, w * 0.5 - 70 + k * 14, 140 - k * 18, 140 - k * 28, 18, k % 2 ? '#8a4a2a' : '#a85a32');
      // Walls of blue glazed bricks with golden lions, like the Ishtar Gate.
      for (const gx of [0, w * 0.78]) {
        const gw = w * 0.22;
        r(ctx, gx, 70, gw, 90, '#2a4aa8');
        for (let y = 70; y < 160; y += 5) {
          r(ctx, gx, y, gw, 1, '#1e3a8a');
          for (let x = gx + ((y / 5) % 2) * 5; x < gx + gw; x += 10) r(ctx, x, y, 1, 5, '#1e3a8a');
        }
        r(ctx, gx, 70, gw, 4, '#e8b830');
        r(ctx, gx, 156, gw, 4, '#e8b830');
        for (const ly of [92, 124]) {
          const lx = gx + gw / 2 - 12;
          r(ctx, lx, ly, 18, 7, '#e8b830');
          r(ctx, lx + 14, ly - 4, 8, 8, '#e8b830');
          r(ctx, lx + 19, ly - 2, 2, 2, '#2a4aa8');
          r(ctx, lx + 1, ly + 7, 3, 5, '#e8b830');
          r(ctx, lx + 13, ly + 7, 3, 5, '#e8b830');
          r(ctx, lx - 4, ly - 1, 5, 2, '#e8b830');
        }
      }
      floor(ctx, w, '#8a5a3a', '#6a3a22', '#c8905a', 16);
      break;
    }
    case 'dagom': {
      r(ctx, 0, 0, w, FLOOR, '#2a2018');
      for (let y = 0; y < FLOOR; y += 12) for (let x = ((y / 12) % 2) * 14; x < w; x += 28) r(ctx, x + 1, y + 1, 26, 10, (x + y) % 3 ? '#3a2e22' : '#44362a');
      // The two middle pillars (Judges 16:29).
      column(ctx, w * 0.12, 20, 140, 22, '#8a7a6a', '#5a4a3a', '#a89060');
      column(ctx, w * 0.82, 20, 140, 22, '#8a7a6a', '#5a4a3a', '#a89060');
      r(ctx, 0, 12, w, 10, '#5a4a3a');
      floor(ctx, w, '#4a3a2a', '#2e2418', '#7a6a50', 26);
      break;
    }
    case 'sombras': {
      grad(ctx, w, ['#0a1410', '#1e2e24', '#3a4a3a'], FLOOR);
      ridge(ctx, w, 110, 20, '#16241c', 2.4, 0.02);
      ridge(ctx, w, 135, 12, '#1e2e22', 6.2, 0.03);
      // Dead trees: crooked trunks with bare branches.
      ctx.strokeStyle = '#0e1a12';
      ctx.lineCap = 'round';
      for (const [x, s2] of [
        [w * 0.1, 1],
        [w * 0.36, 0.75],
        [w * 0.68, 0.9],
        [w * 0.93, 1.1],
      ] as const) {
        const branch = (x0: number, y0: number, a: number, len: number, wd: number, depth: number) => {
          const x1 = x0 + Math.cos(a) * len;
          const y1 = y0 + Math.sin(a) * len;
          ctx.lineWidth = wd;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          if (depth > 0) {
            branch(x1, y1, a - 0.5, len * 0.68, wd * 0.6, depth - 1);
            branch(x1, y1, a + 0.45, len * 0.62, wd * 0.6, depth - 1);
          }
        };
        branch(x, FLOOR, -Math.PI / 2 + 0.08, 28 * s2, 4 * s2, 3);
      }
      floor(ctx, w, '#2a3424', '#1a2216', '#4a5a40', 30);
      break;
    }
    case 'deserto': {
      // The Judean wilderness at dusk, where Jesus was tempted (Matthew 4:1).
      grad(ctx, w, ['#2a1a4a', '#c8604a', '#f8c070'], FLOOR);
      ctx.fillStyle = '#ffe0a0';
      ctx.beginPath();
      ctx.arc(w * 0.72, 92, 16, 0, 7);
      ctx.fill();
      ridge(ctx, w, 120, 16, '#8a4a3a', 1.7, 0.018);
      ridge(ctx, w, 140, 10, '#b8704a', 3.9, 0.03);
      for (const [x, hgt] of [
        [w * 0.18, 26],
        [w * 0.86, 20],
      ] as const) {
        r(ctx, x, FLOOR - hgt, 14, hgt, '#7a4a32');
        r(ctx, x + 2, FLOOR - hgt - 6, 10, 6, '#8a5a3a');
        r(ctx, x + 10, FLOOR - hgt, 4, hgt, '#5a3424');
      }
      floor(ctx, w, '#c8905a', '#a8703e', '#e8b87a', 32);
      break;
    }
    case 'abismo': {
      grad(ctx, w, ['#05020c', '#1e0a2e', '#3a0a2a'], FLOOR);
      stars(ctx, w, 30, 100, 11);
      // Floating rocks.
      for (const [x, y, s] of [
        [w * 0.15, 60, 1],
        [w * 0.6, 40, 0.7],
        [w * 0.85, 80, 0.9],
      ] as const) {
        ctx.fillStyle = '#2a1a2a';
        ctx.beginPath();
        ctx.moveTo(x - 20 * s, y);
        ctx.lineTo(x + 20 * s, y);
        ctx.lineTo(x + 6 * s, y + 22 * s);
        ctx.lineTo(x - 8 * s, y + 18 * s);
        ctx.fill();
        r(ctx, x - 20 * s, y, 40 * s, 2, '#5a2a4a');
      }
      ridge(ctx, w, 140, 16, '#14081a', 3.3, 0.03);
      floor(ctx, w, '#1a0e1a', '#0a040a', '#5a1a3a', 28);
      break;
    }
  }
}

const cache = new Map<string, HTMLCanvasElement>();
function staticLayer(id: StageId, w: number) {
  const key = `${id}|${w}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w * SCALE;
    c.height = VH * SCALE;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    paintStatic(ctx, w, id);
    if (cache.size > 12) cache.clear();
    cache.set(key, c);
  }
  return c;
}

/** Animated lights of each stage: torches, the altar fire, the furnace, lava cracks, fog. */
function paintLive(ctx: Ctx, w: number, id: StageId, t: number) {
  const flame = (x: number, y: number, s = 1) => {
    const f = Math.sin(t * 12 + x) * 0.5 + 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 22 * s);
    g.addColorStop(0, '#ffcc6688');
    g.addColorStop(1, '#ff660000');
    ctx.fillStyle = g;
    ctx.fillRect(x - 22 * s, y - 22 * s, 44 * s, 44 * s);
    r(ctx, x - 2 * s, y - (4 + f * 3) * s, 4 * s, (5 + f * 3) * s, '#ff8a2a');
    r(ctx, x - 1 * s, y - (3 + f * 2) * s, 2 * s, (3 + f * 2) * s, '#ffe080');
  };
  switch (id) {
    case 'carmelo':
      flame(w * 0.5, 46, 1.6);
      break;
    case 'jerusalem':
      for (let x = 23; x < w; x += 92) flame(x, 96, 1);
      break;
    case 'dagom':
      flame(w * 0.12 + 11, 60, 1.2);
      flame(w * 0.82 + 11, 60, 1.2);
      break;
    case 'babilonia': {
      // The furnace glowing at the foot of the ziggurat (Daniel 3).
      const x = w * 0.5;
      const g = ctx.createRadialGradient(x, 132, 2, x, 132, 40);
      g.addColorStop(0, '#ffe080cc');
      g.addColorStop(0.5, '#ff6a1a66');
      g.addColorStop(1, '#ff3a0000');
      ctx.fillStyle = g;
      ctx.fillRect(x - 40, 92, 80, 70);
      r(ctx, x - 12, 124, 24, 16, '#2a0a04');
      for (let k = 0; k < 4; k++) r(ctx, x - 10 + k * 6, 132 - Math.abs(Math.sin(t * 9 + k)) * 6, 4, 8, k % 2 ? '#ffb040' : '#ff6a1a');
      break;
    }
    case 'abismo': {
      for (let x = 10; x < w; x += 54) {
        ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 2 + x);
        ctx.strokeStyle = '#ff3a5a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, FLOOR + 4);
        ctx.lineTo(x + 7, FLOOR + 8);
        ctx.lineTo(x + 5, FLOOR + 13);
        ctx.lineTo(x + 14, FLOOR + 17);
        ctx.moveTo(x + 7, FLOOR + 8);
        ctx.lineTo(x + 16, FLOOR + 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (Math.sin(t * 0.9) > 0.985) {
        ctx.fillStyle = '#c86aff33';
        ctx.fillRect(0, 0, w, VH);
      }
      break;
    }
    case 'sombras': {
      ctx.globalAlpha = 0.18;
      for (let k = 0; k < 3; k++) r(ctx, ((t * (6 + k * 3) + k * 90) % (w + 120)) - 120, 128 + k * 10, 120, 8, '#a8c8b8');
      ctx.globalAlpha = 1;
      break;
    }
  }
}

/** Floating particles: dust, embers, fireflies. */
function paintAmbient(ctx: Ctx, w: number, id: StageId, t: number) {
  const kind = id === 'babilonia' || id === 'abismo' || id === 'carmelo' ? 'ember' : id === 'sombras' ? 'fly' : 'dust';
  for (let i = 0; i < 18; i++) {
    const s = Math.sin(i * 91.7) * 0.5 + 0.5;
    const x = (s * w + Math.sin(t * 0.6 + i) * 14 + (kind === 'dust' ? t * 8 : 0)) % w;
    const y = kind === 'ember' ? VH - ((t * (12 + s * 18) + i * 23) % VH) : 40 + ((i * 37) % 110) + Math.sin(t * 1.3 + i) * 6;
    const c = kind === 'ember' ? (id === 'abismo' ? '#c86aff' : '#ffb040') : kind === 'fly' ? '#d8ff8a' : '#fff8e0';
    ctx.globalAlpha = kind === 'fly' ? 0.4 + 0.6 * (Math.sin(t * 3 + i) * 0.5 + 0.5) : 0.6;
    r(ctx, x, y, 1, 1, c);
  }
  ctx.globalAlpha = 1;
}

export function drawStage(ctx: Ctx, w: number, id: StageId, t: number) {
  ctx.drawImage(staticLayer(id, w), 0, 0, w, VH);
  paintLive(ctx, w, id, t);
  paintAmbient(ctx, w, id, t);
}

// ------------------------------------------------------------------ fighters

function wings(ctx: Ctx, s: FState, t: number) {
  const k = SPRITE * s.size;
  const flap = Math.sin(t * 4) * 2;
  const back = -s.face;
  // Shoulder blades, a little behind the body.
  const sx = s.x + back * 3 * k;
  const sy = s.y - 27 * k;
  for (const [dx, light, dark] of [
    [4, '#d8d0f0', '#a89ad0'],
    [0, '#fbf8ff', '#c8c0e8'],
  ] as const) {
    const x0 = sx + back * dx;
    // Wing outline: up and back from the shoulder, feathers fanning down.
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x0, sy);
    ctx.lineTo(x0 + back * 10 * k, sy - (16 + flap) * k * 0.5 - 10);
    ctx.lineTo(x0 + back * 17 * k, sy - (12 + flap) * k * 0.5 - 14);
    ctx.lineTo(x0 + back * 15 * k, sy + 2);
    ctx.lineTo(x0 + back * 11 * k, sy + 10 * k * 0.5 + 6);
    ctx.lineTo(x0 + back * 4 * k, sy + 14 * k * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    for (let f = 0; f < 4; f++) {
      const fx = x0 + back * (5 + f * 3) * k;
      ctx.fillRect(Math.round(Math.min(fx, fx + back * 2)), Math.round(sy - 4 - f * 3 - flap), 2, Math.round(10 + f * 3));
    }
  }
}

function aura(ctx: Ctx, s: FState, color: string, t: number) {
  const k = SPRITE * s.size;
  const g = ctx.createRadialGradient(s.x, s.y - 20 * k, 4, s.x, s.y - 20 * k, 30 * k);
  const a = 0.35 + Math.sin(t * 3) * 0.1;
  g.addColorStop(0, color + Math.round(a * 255).toString(16).padStart(2, '0'));
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(s.x - 30 * k, s.y - 50 * k, 60 * k, 52 * k);
}

// ------------------------------------------------------------------ painted spritesheets

const sheetImgs = new Map<string, HTMLImageElement>();
/** The strip image of a fighter's sheet (loads it the first time; null until ready). */
export function sheetImage(f: Fighter): HTMLImageElement | null {
  if (!f.sheet || !SHEETS[f.sheet]) return null;
  let img = sheetImgs.get(f.sheet);
  if (!img) {
    img = new Image();
    img.src = `${import.meta.env.BASE_URL}media/arena/sheets/${f.sheet}.webp`;
    sheetImgs.set(f.sheet, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
/** Index of a named drawing in a fighter's sheet, trying fallbacks in order (always finds one). */
export function sheetFrame(sheet: string, ...names: string[]): number {
  const list = SHEETS[sheet]?.frames ?? [];
  for (const n of names) {
    const i = list.indexOf(n);
    if (i >= 0) return i;
  }
  return Math.max(0, list.indexOf('idle'));
}

/**
 * Which painted frame to show and how to move it: the sheet has one drawing per action, the
 * motion in between (breathing, steps, lunge, recoil, fall) is done here.
 */
function sheetPose(s: FState, t: number) {
  const id = s.f.sheet!;
  const fr = (...n: string[]) => sheetFrame(id, ...n);
  let k = fr('idle');
  let dx = 0;
  let dy = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  switch (s.mode) {
    case 'attack': {
      const a = s.atk!;
      if (s.t < a.startup) {
        k = fr('defend', 'idle');
        dx = -2;
      } else {
        k = a.kind === 'heavy' ? fr('heavy', 'attack') : fr('attack');
        const p = Math.min(1, (s.t - a.startup) / (a.active + a.recover * 0.5));
        dx = Math.sin(p * Math.PI) * (a.kind === 'heavy' ? 7 : 4);
      }
      break;
    }
    case 'special':
      // Gather power, then release.
      k = s.t < 0.22 ? fr('charge', 'special') : fr('special', 'charge');
      sy = 1 + Math.sin(s.t * 30) * 0.012;
      break;
    case 'block':
      k = fr('defend');
      dx = s.flash > 0 ? -2 : 0;
      break;
    case 'dodge':
      k = fr('land', 'run');
      if (!SHEETS[id].frames.includes('land')) sx = -1;
      break;
    case 'hurt':
    case 'stun':
      k = fr('hurt');
      dx = s.t < 0.15 ? -4 * (1 - s.t / 0.15) + Math.sin(t * 90) : 0;
      break;
    case 'ko':
      if (SHEETS[id].frames.includes('down') && s.t > 0.25) k = fr('down');
      else {
        k = fr('hurt');
        if (!SHEETS[id].frames.includes('down')) {
          rot = -Math.min(1, s.t * 3) * (Math.PI / 2);
          dy = -Math.min(1, s.t * 3) * 20;
        }
      }
      break;
    case 'win':
      k = fr('win', 'idle');
      dy = -Math.abs(Math.sin(t * 5)) * 3;
      break;
    default:
      if (s.y < FLOOR - 1) {
        k = fr('jump');
        sy = s.vy < 0 ? 1.04 : 1;
      } else if (Math.abs(s.vx) > 8) {
        // Alternating drawings for the steps, with a bob.
        const fast = Math.abs(s.vx) > 80;
        const ph = Math.floor(s.anim * (fast ? 9 : 6)) % 2;
        k = fast ? (ph ? fr('run') : fr('walk')) : ph ? fr('walk') : fr('idle');
        dy = -Math.abs(Math.sin(s.anim * (fast ? 14 : 9))) * 2;
      } else {
        sy = 1 + Math.sin(s.anim * 2.6) * 0.012;
        sx = 1 - Math.sin(s.anim * 2.6) * 0.006;
      }
  }
  return { k, dx, dy, sx, sy, rot };
}

function drawSheetFighter(ctx: Ctx, img: HTMLImageElement, s: FState, t: number) {
  const m = SHEETS[s.f.sheet!];
  const p = sheetPose(s, t);
  // Backing pixels to world units; a touch smaller than the rig's 2x frames so heads line up.
  const k = (s.size * 0.5 * 88) / 88;
  const blink = s.inv > 0 && s.mode === 'dodge' && Math.floor(t * 30) % 2;
  ctx.save();
  ctx.translate(Math.round(s.x + p.dx * s.face), Math.round(s.y + p.dy));
  if (p.rot) ctx.rotate(p.rot * s.face);
  ctx.scale(s.face * p.sx * k, p.sy * k);
  if (blink) ctx.globalAlpha = 0.45;
  if (s.flash > 0) ctx.filter = 'brightness(2.6)';
  ctx.drawImage(img, p.k * m.w, 0, m.w, m.h, -m.ox, -m.oy, m.w, m.h);
  ctx.restore();
  // Dust under the feet when running fast, and when landing.
  if (s.y >= FLOOR - 1 && Math.abs(s.vx) > 80 && Math.floor(t * 20) % 3 === 0) {
    ctx.fillStyle = '#e8d8b8aa';
    ctx.fillRect(Math.round(s.x - s.face * 10 + (Math.random() - 0.5) * 6), FLOOR - 2 - Math.random() * 3, 2, 2);
  }
}

/** Motion arc in front of the fist while a blow is out (like a pixel smear). */
function swoosh(ctx: Ctx, s: FState, k: number) {
  const a = s.atk;
  if (s.mode !== 'attack' || !a || s.t < a.startup || s.t > a.startup + a.active + a.recover * 0.4) return;
  const p = (s.t - a.startup) / (a.active + a.recover * 0.4);
  const heavy = a.kind === 'heavy';
  const cx = s.x + s.face * (heavy ? 22 : 18) * k * 0.5;
  const cy = s.y - 28 * k * 0.5 * 1.1;
  const rad = (heavy ? 16 : 11) * k * 0.5;
  ctx.globalAlpha = 1 - p;
  for (let n = 0; n < 3; n++) {
    ctx.strokeStyle = n === 0 ? '#ffffff' : heavy ? '#ffd23a' : '#9ad8ff';
    ctx.lineWidth = 3 - n;
    ctx.beginPath();
    const st = s.face > 0 ? -1.1 : Math.PI + 1.1;
    ctx.arc(cx - s.face * n * 3, cy, rad - n * 2, s.face > 0 ? st : st - 2.2, s.face > 0 ? st + 2.2 : st);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Little dust puffs when running and right after landing. */
function dust(ctx: Ctx, s: FState, t: number) {
  if (s.y < FLOOR - 1) return;
  const run = Math.abs(s.vx) > 80 && s.mode === 'free';
  if (!run && s.mode !== 'dodge') return;
  for (let n = 0; n < 3; n++) {
    const ph = (t * 6 + n / 3) % 1;
    ctx.globalAlpha = 0.6 * (1 - ph);
    r(ctx, s.x - s.face * (8 + ph * 14), FLOOR - 2 - ph * 6, 3 - ph * 2, 3 - ph * 2, '#e8dcc0');
  }
  ctx.globalAlpha = 1;
}

export function drawFighter(ctx: Ctx, f: Fight, s: FState, t: number) {
  const k = SPRITE * s.size;
  // Shadow on the floor.
  const lift = Math.max(0, FLOOR - s.y);
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(s.x, FLOOR + 1, Math.max(6, 13 * k * 0.5 - lift * 0.05), 3, 0, 0, 7);
  ctx.fill();
  if (s.f.aura) aura(ctx, s, s.f.aura, t);
  // Painted sheets bring their own wings.
  if (s.f.wings && !s.f.sheet) wings(ctx, s, t);
  const sheet = sheetImage(s.f);
  if (sheet) {
    drawSheetFighter(ctx, sheet, s, t);
    overlays(ctx, s, t, k);
    return;
  }
  const { anim, i } = f.pose(s);
  const img = frame(s.f.cast, anim, i, s.face < 0);
  swoosh(ctx, s, k);
  dust(ctx, s, t);
  const blink = s.inv > 0 && s.mode === 'dodge' && Math.floor(t * 30) % 2;
  if (blink) ctx.globalAlpha = 0.45;
  if (s.flash > 0) ctx.filter = 'brightness(2.6)';
  ctx.drawImage(img, Math.round(s.x - PIVOT_X * k), Math.round(s.y - (PIVOT_Y + 1) * k), FW * k, FH * k);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  overlays(ctx, s, t, k);
}

/** Shields, dizziness and the special's charge glow, drawn over any kind of sprite. */
function overlays(ctx: Ctx, s: FState, t: number, k: number) {
  // Daniel's protection: a ring of light around him.
  if (s.guard > 0) {
    ctx.strokeStyle = `rgba(255, 240, 160, ${0.5 + 0.3 * Math.sin(t * 10)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 22 * k, 16 * k, 24 * k, 0, 0, 7);
    ctx.stroke();
  }
  // Blocking: a shield of light in front.
  if (s.mode === 'block') {
    ctx.strokeStyle = '#9ad8ffcc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x + s.face * 6, s.y - 22 * k, 20 * k * 0.6, -Math.PI / 2.4 + (s.face < 0 ? Math.PI : 0), Math.PI / 2.4 + (s.face < 0 ? Math.PI : 0));
    ctx.stroke();
  }
  if (s.mode === 'stun') {
    for (let n = 0; n < 3; n++) {
      const a = t * 6 + (n * Math.PI * 2) / 3;
      r(ctx, s.x + Math.cos(a) * 10, s.y - 46 * k + Math.sin(a) * 3, 2, 2, '#ffe08a');
    }
  }
  if (s.mode === 'special' && s.t < 0.3) {
    ctx.globalAlpha = 0.5 * (1 - s.t / 0.3);
    const g = ctx.createRadialGradient(s.x, s.y - 22 * k, 2, s.x, s.y - 22 * k, 34 * k * 0.6);
    g.addColorStop(0, s.f.special.glow);
    g.addColorStop(1, s.f.special.glow + '00');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 30 * k, s.y - 50 * k, 60 * k, 56 * k);
    ctx.globalAlpha = 1;
  }
}

export function drawEffects(ctx: Ctx, f: Fight, t: number) {
  for (const b of f.strikes) {
    if (b.t < b.warn) {
      // Warning circle on the floor, then the strike from above.
      const a = 0.4 + 0.4 * Math.sin(b.t * 30);
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.glow;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(b.x, FLOOR, b.big ? 22 : 14, 4, 0, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const p = (b.t - b.warn) / 0.35;
      const wd = (b.big ? 26 : 16) * (1 - p * 0.6);
      const g = ctx.createLinearGradient(b.x - wd, 0, b.x + wd, 0);
      g.addColorStop(0, b.color + '00');
      g.addColorStop(0.5, b.glow);
      g.addColorStop(1, b.color + '00');
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = g;
      ctx.fillRect(b.x - wd, 0, wd * 2, FLOOR);
      r(ctx, b.x - wd * 0.25, 0, wd * 0.5, FLOOR, '#ffffffcc');
      ctx.globalAlpha = 1;
    }
  }
  for (const p of f.shots) {
    if (p.kind === 'projectile') {
      const rad = p.big ? 7 : 4.5;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 2.6);
      g.addColorStop(0, p.glow + 'cc');
      g.addColorStop(1, p.glow + '00');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - rad * 3, p.y - rad * 3, rad * 6, rad * 6);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, 7);
      ctx.fill();
      r(ctx, p.x - rad * 0.4, p.y - rad * 0.5, rad * 0.5, rad * 0.4, '#ffffffcc');
    } else {
      const h = p.big ? 34 : 24;
      for (let k = 0; k < 5; k++) {
        const x = p.x - Math.sign(p.vx) * k * 4;
        const hh = h * (1 - k * 0.16) * (0.85 + 0.15 * Math.sin(t * 20 + k));
        ctx.globalAlpha = 1 - k * 0.17;
        r(ctx, x - 3, FLOOR - hh, 6, hh, k % 2 ? p.glow : p.color);
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const g of f.rings) {
    ctx.globalAlpha = g.life / g.max;
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, g.r, g.y >= FLOOR - 1 ? g.r * 0.25 : g.r, 0, 0, 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const s of f.sparks) {
    ctx.globalAlpha = Math.min(1, s.life / s.max + 0.2);
    r(ctx, s.x, s.y, s.size, s.size, s.color);
  }
  ctx.globalAlpha = 1;
}

/** Floating texts (combo, block, special names) with a dark outline. */
export function drawPops(ctx: Ctx, f: Fight, font: string) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of f.pops) {
    const a = p.t < 0.8 ? 1 : 1 - (p.t - 0.8) / 0.3;
    const grow = p.t < 0.12 ? 0.6 + p.t * 3.4 : 1;
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `${Math.round((p.big ? 12 : 9) * grow)}px ${font}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a0a04';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}
