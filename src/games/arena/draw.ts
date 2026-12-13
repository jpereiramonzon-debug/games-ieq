/**
 * Drawing of the Arena: the eight stages (static layers rendered once per size, then lights and
 * particles animated on top), the fighters with their sprites, wings and auras, and every effect.
 */
import { drawStageHD } from './stages';
import { FLOOR, type Fight, type FState } from './engine';
import type { Fighter, StageId } from './fighters';
import { ensureAnim, type PixelSheetMeta } from './px/sheet';
import { ANIM_DEFS, type AnimName } from './px/anims';


type Ctx = CanvasRenderingContext2D;
const r = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** Draw a stage (pixel-art layers with parallax, see stages.ts); cam is -1..1 across the arena. */
export function drawStage(ctx: Ctx, w: number, id: StageId, t: number, cam = 0) {
  drawStageHD(ctx, w, id, t, cam);
}

// ------------------------------------------------------------------ fighters

/** Body scale used by the effects around a fighter (the pixel sprites are ~70 units tall). */
const BODY = 1.6;

function aura(ctx: Ctx, s: FState, color: string, t: number) {
  const k = BODY * s.size;
  const g = ctx.createRadialGradient(s.x, s.y - 20 * k, 4, s.x, s.y - 20 * k, 30 * k);
  const a = 0.35 + Math.sin(t * 3) * 0.1;
  g.addColorStop(0, color + Math.round(a * 255).toString(16).padStart(2, '0'));
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(s.x - 30 * k, s.y - 50 * k, 60 * k, 52 * k);
}

// ------------------------------------------------------------------ pixel-art spritesheets

/** A fighter's pixel-art sheet with the given animation row drawn. */
export function pixelSheet(f: Fighter, anim: AnimName = 'idle'): { img: HTMLCanvasElement; meta: PixelSheetMeta } | null {
  const s = ensureAnim(f.id, anim);
  return s ? { img: s.canvas, meta: s.meta } : null;
}

/** Remembers when a fighter touched down, to play the landing frames. */
const landing = new WeakMap<FState, { air: boolean; at: number }>();

/** Which animation and frame of the sheet shows a fighter's current state. */
export function pixelFrame(s: FState, t: number): { anim: AnimName; i: number } {
  const at = (anim: AnimName, time: number) => {
    const d = ANIM_DEFS[anim];
    const i = Math.floor(time * d.fps);
    return { anim, i: d.loop ? i % d.frames : Math.min(d.frames - 1, i) };
  };
  const air = s.y < FLOOR - 1;
  const l = landing.get(s) ?? { air: false, at: -9 };
  if (l.air && !air) l.at = t;
  l.air = air;
  landing.set(s, l);
  switch (s.mode) {
    case 'attack': {
      const a = s.atk!;
      const heavy = a.kind === 'heavy';
      const e = s.t - a.startup;
      if (e < 0) return { anim: heavy ? 'heavy' : 'attack', i: heavy && s.t > a.startup * 0.5 ? 1 : 0 };
      if (e < a.active) return { anim: heavy ? 'heavy' : 'attack', i: heavy ? 2 : 1 };
      const r = (e - a.active) / Math.max(0.01, a.recover);
      return heavy ? { anim: 'heavy', i: r < 0.5 ? 3 : 4 } : { anim: 'attack', i: r < 0.5 ? 2 : 3 };
    }
    case 'special':
      return { anim: 'power', i: Math.min(ANIM_DEFS.power.frames - 1, Math.floor((s.t / 0.6) * ANIM_DEFS.power.frames)) };
    case 'block':
      return { anim: 'block', i: s.flash > 0 ? 1 : 0 };
    case 'dodge':
      return { anim: 'dodge', i: Math.min(2, Math.floor((s.t / 0.3) * 3)) };
    case 'hurt':
      return { anim: 'hurt', i: Math.min(2, Math.floor((s.t / 0.3) * 3)) };
    case 'stun':
      return { anim: 'hurt', i: Math.floor(s.anim * 4) % 2 };
    case 'ko':
      return at('death', s.t);
    case 'win':
      return at('win', s.anim);
    default:
      if (air) return s.vy < -60 ? { anim: 'jump', i: s.vy < -180 ? 1 : 2 } : at('fall', s.anim);
      if (t - l.at < 0.18) return { anim: 'land', i: Math.min(2, Math.floor(((t - l.at) / 0.18) * 3)) };
      if (Math.abs(s.vx) > 80) return at('run', s.anim);
      if (Math.abs(s.vx) > 8) return at('walk', s.anim);
      return at('idle', s.anim);
  }
}

/** Motion arc in front of the fist or weapon while a blow is out (a pixel smear). */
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

/** Little dust puffs when running, dodging and landing. */
function dust(ctx: Ctx, s: FState, t: number) {
  if (s.y < FLOOR - 1) return;
  const l = landing.get(s);
  const land = l && t - l.at < 0.25;
  const run = Math.abs(s.vx) > 80 && s.mode === 'free';
  if (!run && s.mode !== 'dodge' && !land) return;
  for (let n = 0; n < 3; n++) {
    const ph = (t * 6 + n / 3) % 1;
    ctx.globalAlpha = 0.6 * (1 - ph);
    r(ctx, s.x - s.face * (8 + ph * 14), FLOOR - 2 - ph * 6, 3 - ph * 2, 3 - ph * 2, '#e8dcc0');
    if (land) r(ctx, s.x + s.face * (8 + ph * 14), FLOOR - 2 - ph * 6, 3 - ph * 2, 3 - ph * 2, '#e8dcc0');
  }
  ctx.globalAlpha = 1;
}

export function drawFighter(ctx: Ctx, _f: Fight, s: FState, t: number) {
  const k = BODY * s.size;
  // Shadow on the floor.
  const lift = Math.max(0, FLOOR - s.y);
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(s.x, FLOOR + 1, Math.max(6, 13 * k * 0.5 - lift * 0.05), 3, 0, 0, 7);
  ctx.fill();
  if (s.f.aura) aura(ctx, s, s.f.aura, t);
  dust(ctx, s, t);
  const { anim, i } = pixelFrame(s, t);
  const sheet = pixelSheet(s.f, anim);
  if (sheet) {
    const { img, meta } = sheet;
    const row = meta.anims[anim];
    const k2 = 1 / meta.res;
    const blink = s.inv > 0 && s.mode === 'dodge' && Math.floor(t * 30) % 2;
    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.y));
    if (s.face < 0) ctx.scale(-1, 1);
    if (blink) ctx.globalAlpha = 0.45;
    if (s.flash > 0) ctx.filter = 'brightness(2.6)';
    ctx.drawImage(img, i * meta.w, row.row * meta.h, meta.w, meta.h, -meta.ox * k2, -meta.oy * k2, meta.w * k2, meta.h * k2);
    ctx.restore();
  }
  swoosh(ctx, s, k);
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
