/**
 * Drawing of the Arena: the eight stages (static layers rendered once per size, then lights and
 * particles animated on top), the fighters with their sprites, wings and auras, and every effect.
 */
import { drawStageHD } from './stages';
import { FLOOR, type Fight, type FState, DOWN_FLY, DOWN_LIE, DOWN_UP, FALL, LANDING, LEAP, REACT, RUN } from './engine';
import type { Fighter, StageId } from './fighters';
import { ensureAnim, type PixelSheetMeta } from './px/sheet';
import { ANIM_DEFS, EXTRA_DEFS, PHASES, animDef, type AnimName, type AnyAnim, type ExtraName } from './px/anims';
import { CINE, CINE_WIND, kitOf, skillOf, specOf } from './kits';
import { movesOf } from './moves';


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

/** Remembers when a fighter touched down, for the dust. */
const landing = new WeakMap<FState, { air: boolean; at: number }>();

function touchdown(s: FState, t: number) {
  const air = s.y < FLOOR - 1;
  const l = landing.get(s) ?? { air: false, at: -9 };
  if (l.air && !air) l.at = t;
  l.air = air;
  landing.set(s, l);
}

export interface Look {
  anim: AnyAnim;
  i: number;
  /** The frame it is turning into, and how far along (used by the 3D sheets for smooth motion). */
  j?: number;
  mix?: number;
}

/** The animation of each answer to a blow (REACT in engine.ts). */
const REACTS: AnyAnim[] = ['hurt', 'hurt2', 'hurtl', 'stagger', 'airhit'];

/**
 * Which animation and frame shows a fighter's current state. The blows follow their own timing
 * (wind-up, hit, recovery); the moves of the heroes' kits have animations only the 3D sheets have.
 */
export function frameOf(s: FState, t: number, f?: Fight): Look {
  const at = (anim: AnyAnim, time: number): Look => {
    const d = animDef(anim);
    const p = Math.max(0, time * d.fps);
    const i = Math.floor(p);
    const mix = p - i;
    return d.loop ? { anim, i: i % d.frames, j: (i + 1) % d.frames, mix } : { anim, i: Math.min(d.frames - 1, i), j: Math.min(d.frames - 1, i + 1), mix };
  };
  /** Progress 0..1 through the whole animation. */
  const along = (anim: AnyAnim, k: number): Look => {
    const n = animDef(anim).frames;
    const p = Math.max(0, Math.min(0.999, k)) * n;
    const i = Math.floor(p);
    return { anim, i, j: Math.min(n - 1, i + 1), mix: p - i };
  };
  /** From one frame to the next at a place counted in frames. */
  const place = (anim: AnyAnim, p: number): Look => {
    const n = animDef(anim).frames;
    const i = Math.max(0, Math.min(n - 1, Math.floor(p)));
    return { anim, i, j: Math.min(n - 1, i + 1), mix: Math.max(0, Math.min(1, p - i)) };
  };
  touchdown(s, t);
  const air = s.y < FLOOR - 0.02;
  switch (s.mode) {
    case 'attack': {
      const a = s.atk;
      if (!a) return at('idle', s.anim);
      if (a.air) return { anim: 'air', i: s.t < a.startup ? 0 : s.t < a.startup + a.active ? 1 : 2 };
      const anim: AnyAnim = a.fin ? (a.fin === 1 ? 'fin1' : 'fin2') : a.kind === 'heavy' ? 'heavy' : a.alt ? 'attack2' : 'attack';
      const ph = PHASES[anim as keyof typeof PHASES];
      const pick = (list: readonly number[], p: number): Look => {
        const q = Math.max(0, Math.min(0.999, p)) * list.length;
        const i = Math.floor(q);
        const all = [...ph.startup, ...ph.active, ...ph.recover];
        return { anim, i: list[i], j: all[Math.min(all.length - 1, (all as number[]).indexOf(list[i]) + 1)], mix: q - i };
      };
      const e = s.t - a.startup;
      if (e < 0) {
        const p = s.t / Math.max(0.01, a.startup);
        // Who steps away to make room keeps the arm drawn until the feet are down, and only then thrusts.
        return pick(ph.startup, a.from ? (p < 0.82 ? p * 0.36 : 0.3 + ((p - 0.82) / 0.18) * 0.7) : p);
      }
      if (e < a.active) return pick(ph.active, e / Math.max(0.01, a.active));
      return pick(ph.recover, (e - a.active) / Math.max(0.01, a.recover));
    }
    case 'special': {
      if (s.skill === 'u') {
        // The supreme: wind-up, the held power, and the finish timed to the last blow.
        const c = f?.cine;
        if (!c) return along('ult', 0);
        if (c.t < CINE_WIND) return along('ult', (c.t / CINE_WIND) * 0.4);
        const last = CINE[c.id].ticks[CINE[c.id].ticks.length - 1];
        const e = c.t - CINE_WIND;
        if (e < last - 0.18) {
          const p = (e * 7) % 4;
          const k = p < 2 ? p : 4 - p;
          return { anim: 'ult', i: 4 + Math.floor(Math.min(1.99, k)), j: 4 + Math.min(2, Math.floor(k) + 1), mix: k % 1 };
        }
        return along('ult', 0.7 + Math.min(0.3, ((e - last + 0.18) / 0.62) * 0.3));
      }
      const own = skillOf(s);
      if (!own) return along('power', s.t / 0.6);
      const anim: AnyAnim = s.skill === 'f' ? 'skillf' : 'skilld';
      if (own.kind === 'grab') return s.grabT > 0 ? along(anim, 0.25 + (s.grabT / 0.6) * 0.5) : s.t < 0.36 ? along(anim, (s.t / 0.36) * 0.25) : along(anim, 0.75 + ((s.t - 0.36) / 0.26) * 0.25);
      if (own.kind === 'counter') return s.counterT > 0 ? along(anim, Math.min(0.5, s.t * 2.5)) : along(anim, 0.5 + (0.25 - Math.min(0.25, Math.max(0, own.time - s.t))) * 2);
      return along(anim, s.t / own.time);
    }
    case 'block':
      return { anim: 'block', i: s.hitT < s.len + 0.06 ? 1 : 0 };
    case 'dodge':
      return along('dodge', s.t / 0.3);
    case 'hurt':
      if (s.react === REACT.air) return place('airhit', (s.vy + 60) / 160);
      return along(REACTS[s.react] ?? 'hurt', s.t / s.len);
    case 'down':
    case 'ko': {
      const low = FLOOR - s.y < 12;
      const e = s.t - DOWN_FLY;
      if (s.mode === 'down' && s.t >= DOWN_LIE) {
        // Up by way of the elbow, the knee and the guard; who fell on the face is already on the hands.
        const q = (s.t - DOWN_LIE) / (DOWN_UP - DOWN_LIE);
        return s.fall === FALL.face ? place('getup', 1 + q * 3) : place('getup', q * 4);
      }
      if (s.fall === FALL.sweep) return e < -0.01 || !low ? place('sweep', (s.t / DOWN_FLY) * 2.2) : e < 0.07 ? { anim: 'sweep', i: 2 } : place('death', 4 + (e - 0.07) * 9);
      if (s.fall === FALL.face) return e < -0.01 || !low ? place('fallf', Math.min(1.2, s.t * 5)) : place('fallf', 1.4 + e * 9);
      if (low && e >= -0.01) return place('death', 3 + e * 16);
      // Folded by the blow on the way up, opening on the way down.
      return s.vy < 40 ? place('airhit', (s.vy + 130) / 120) : place('death', 2 + Math.min(1, (s.vy - 40) / 110));
    }
    case 'stun': {
      const a = REACTS[s.react] ?? 'hurt';
      if (s.react === REACT.air) return { anim: a, i: 0 };
      // The blow first, then they sway without knowing where they are.
      const n = animDef(a).frames;
      return s.t < 0.3 ? place(a, (s.t / 0.3) * (n - 1)) : at('dizzy', s.t - 0.3);
    }
    case 'win':
      return at('win', s.anim);
    default:
      if (s.squat > 0) return { anim: 'jump', i: 0 };
      // The leap follows the speed of the body, so each moment has its pose whatever the height: push, rise,
      // knees gathered at the top, legs looking for the floor.
      if (air) return s.vy < 90 ? place('jump', 1 + Math.max(0, s.vy + LEAP) / ((LEAP + 90) / 4)) : place('fall', (s.vy - 90) / 130);
      // The knees give at once and rise slowly.
      if (s.landT > 0) return place('land', Math.pow(1 - s.landT / LANDING, 0.7) * 3);
      // The legs move by the ground covered, so the feet never skate.
      if (Math.abs(s.vx) > 8) return Math.abs(s.vx) > RUN ? { anim: 'run', i: Math.floor(s.step * 10) % 10, j: Math.floor(s.step * 10 + 1) % 10, mix: (s.step * 10) % 1 } : { anim: 'walk', i: Math.floor(s.step * 10) % 10, j: Math.floor(s.step * 10 + 1) % 10, mix: (s.step * 10) % 1 };
      return at('idle', s.anim);
  }
}

/** The same for the pixel sheets, which have fewer animations. */
export function pixelFrame(s: FState, t: number, f?: Fight): { anim: AnimName; i: number } {
  const { anim, i } = frameOf(s, t, f);
  if (!(anim in EXTRA_DEFS)) return { anim: anim as AnimName, i };
  const d = EXTRA_DEFS[anim as ExtraName];
  return { anim: d.like, i: Math.min(ANIM_DEFS[d.like].frames - 1, Math.floor((i / d.frames) * ANIM_DEFS[d.like].frames)) };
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
    ctx.strokeStyle = n === 0 ? '#ffffff' : n === 1 ? movesOf(s.f.id).trail : heavy ? '#ffd23a' : '#9ad8ff';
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

/** Recent positions of fast movers, for the afterimages of rushes, dives and dodges. */
const ghosts = new WeakMap<FState, { x: number; y: number; anim: AnimName; i: number; face: number; at: number }[]>();

function fast(s: FState) {
  if (s.mode === 'dodge') return true;
  if (s.mode === 'special') return Math.abs(s.vx) > 200 || Math.abs(s.vy) > 250;
  return s.mode === 'attack' && s.atk?.mod === 'lunge' && Math.abs(s.vx) > 150;
}

function sprite(ctx: Ctx, s: FState, anim: AnimName, i: number, x: number, y: number, face: number) {
  const sheet = pixelSheet(s.f, anim);
  if (!sheet) return;
  const { img, meta } = sheet;
  const row = meta.anims[anim];
  const k2 = 1 / meta.res;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (face < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, i * meta.w, row.row * meta.h, meta.w, meta.h, -meta.ox * k2, -meta.oy * k2, meta.w * k2, meta.h * k2);
  ctx.restore();
}

export function drawFighter(ctx: Ctx, f: Fight, s: FState, t: number) {
  const k = BODY * s.size;
  // Shadow on the floor.
  const lift = Math.max(0, FLOOR - s.y);
  ctx.fillStyle = '#00000055';
  ctx.beginPath();
  ctx.ellipse(s.x, FLOOR + 1, Math.max(6, 13 * k * 0.5 - lift * 0.05), 3, 0, 0, 7);
  ctx.fill();
  if (s.f.aura) aura(ctx, s, s.f.aura, t);
  dust(ctx, s, t);
  const { anim, i } = pixelFrame(s, t, f);
  // Afterimages: the last few positions fade behind a fighter moving fast.
  const trail = ghosts.get(s) ?? [];
  if (fast(s) && (!trail.length || t - trail[trail.length - 1].at > 0.035)) trail.push({ x: s.x, y: s.y, anim, i, face: s.face, at: t });
  while (trail.length && (t - trail[0].at > 0.2 || trail.length > 5)) trail.shift();
  ghosts.set(s, trail);
  for (const g of trail) {
    ctx.globalAlpha = 0.28 * (1 - (t - g.at) / 0.2);
    ctx.filter = 'brightness(1.8) saturate(0.4)';
    sprite(ctx, s, g.anim, g.i, g.x, g.y, g.face);
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  const blink = s.inv > 0 && s.mode === 'dodge' && Math.floor(t * 30) % 2;
  // A blow lands: the body shakes for a moment.
  const jolt = s.flash > 0 ? (Math.floor(t * 60) % 2 ? 1.5 : -1.5) * (s.flash / 0.12) : 0;
  if (blink) ctx.globalAlpha = 0.45;
  if (s.flash > 0) ctx.filter = 'brightness(2.6)';
  sprite(ctx, s, anim, i, s.x + jolt, s.y, s.face);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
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
  // Caught in the net: a mesh over the body.
  if (s.netT > 0) {
    ctx.strokeStyle = '#e8d8b0';
    ctx.globalAlpha = Math.min(1, s.netT * 3);
    ctx.lineWidth = 1;
    const x0 = s.x - 13 * k * 0.6;
    const y0 = s.y - 44 * k * 0.6;
    const w = 26 * k * 0.6;
    const h = 44 * k * 0.6;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (w * i) / 4, y0);
      ctx.lineTo(x0 + (w * i) / 4 + 3, y0 + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, y0 + (h * i) / 4);
      ctx.lineTo(x0 + w, y0 + (h * i) / 4 + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Poisoned or burning: a tint around the body.
  if (s.dot > 0) {
    const g = ctx.createRadialGradient(s.x, s.y - 22 * k, 2, s.x, s.y - 22 * k, 26 * k * 0.6);
    const c = s.dotKind === 'burn' ? '#ff6a1a' : '#6ad02a';
    g.addColorStop(0, c + '00');
    g.addColorStop(0.7, c + Math.round((0.25 + 0.1 * Math.sin(t * 12)) * 255).toString(16).padStart(2, '0'));
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 30 * k, s.y - 50 * k, 60 * k, 56 * k);
  }
  // Solomon's stance: a ring of wisdom that turns.
  if (s.counterT > 0) {
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 1.5;
    for (let n = 0; n < 6; n++) {
      const a = t * 3 + (n * Math.PI) / 3;
      r(ctx, s.x + Math.cos(a) * 18 * k * 0.6 - 1, s.y - 24 * k + Math.sin(a) * 26 * k * 0.6 - 1, 3, 3, n % 2 ? '#ffffff' : '#ffe08a');
    }
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 14);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 24 * k, 18 * k * 0.6, 26 * k * 0.6, 0, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Armour: a golden outline flicker.
  if (s.armorT > 0 && Math.floor(t * 20) % 2) {
    ctx.strokeStyle = '#ffd23a99';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 24 * k, 15 * k * 0.6, 27 * k * 0.6, 0, 0, 7);
    ctx.stroke();
  }
  // Rays of light around Jesus while the light shines.
  const st = specOf(s);
  if (s.mode === 'special' && st.kind === 'flash' && st.style === 'light' && s.t > 0.18) {
    const p = Math.min(1, (s.t - 0.18) / 0.4);
    ctx.globalAlpha = 0.6 * (1 - p);
    ctx.fillStyle = '#fff6c8';
    const cx = s.x;
    const cy = s.y - 26 * k;
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6 + t * 0.6;
      const len = 30 + p * 140;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - 0.06) * len, cy + Math.sin(a - 0.06) * len);
      ctx.lineTo(cx + Math.cos(a + 0.06) * len, cy + Math.sin(a + 0.06) * len);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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

/** The final boss's darkness over the arena (drawn between the stage and the fighters). */
export function drawDarken(ctx: Ctx, f: Fight, w: number) {
  if (f.darken <= 0) return;
  ctx.globalAlpha = Math.min(0.6, f.darken * 0.55);
  ctx.fillStyle = '#0a0016';
  ctx.fillRect(0, 0, w, 180);
  ctx.globalAlpha = 1;
}

/** The supremes of the heroes' kits on phones without WebGL2: light, darkness and the blow. */
function drawCine(ctx: Ctx, f: Fight) {
  const c = f.cine;
  const u = c && kitOf(c.id)?.u;
  if (!c || !u) return;
  const e = c.t - CINE_WIND;
  const s = f[c.by];
  if (e < 0) return glowAt(ctx, s.x, s.y - 50 * s.size, 40 + c.t * 40, u.glow, 0.7);
  const { ticks } = CINE[c.id];
  const near = Math.max(0, ...ticks.map((k) => 1 - Math.abs(e - k) * 5));
  glowAt(ctx, c.x, FLOOR - 50, 50 + 40 * near, u.color, 0.5 + 0.5 * near);
  ctx.globalAlpha = 0.5 * near;
  r(ctx, c.x - 14, 0, 28, FLOOR, u.glow);
  ctx.globalAlpha = 1;
}

export function drawEffects(ctx: Ctx, f: Fight, t: number) {
  drawCine(ctx, f);
  for (const b of f.strikes) drawStrike(ctx, b, t);
  for (const p of f.shots) drawShot(ctx, p, t);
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
/** `at` maps a place of the fight to the screen (the 3D view has a camera). */
export function drawPops(ctx: Ctx, f: Fight, font: string, at: (x: number, y: number) => [number, number] = (x, y) => [x, y]) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of f.pops) {
    const a = p.t < 0.8 ? 1 : 1 - (p.t - 0.8) / 0.3;
    const grow = p.t < 0.12 ? 0.6 + p.t * 3.4 : 1;
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `${Math.round((p.big ? 12 : 9) * grow)}px ${font}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a0a04';
    const [x, y] = at(p.x, p.y);
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ special effects

type Strike = Fight['strikes'][number];
type Shot = Fight['shots'][number];

function glowAt(ctx: Ctx, x: number, y: number, rad: number, c: string, a = 0.8) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, c + Math.round(a * 255).toString(16).padStart(2, '0'));
  g.addColorStop(1, c + '00');
  ctx.fillStyle = g;
  ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

function drawStrike(ctx: Ctx, b: Strike, t: number) {
  if (b.t < 0) return;
  const big = b.big ? 1.4 : 1;
  if (b.t < b.warn) {
    // Warning mark on the floor.
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(b.t * 30);
    ctx.strokeStyle = b.glow;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(b.x, FLOOR, (b.style === 'grain' || b.style === 'hail' ? 8 : 15) * big, 3.5, 0, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Things that fall: seen coming down during the warning.
    const fall = b.t / b.warn;
    if (b.style === 'hail') {
      r(ctx, b.x - 2, FLOOR * fall - 12, 4, 4, '#e8f6ff');
      r(ctx, b.x - 1, FLOOR * fall - 18, 2, 6, '#a8d8f0aa');
    } else if (b.style === 'grain') {
      drawSheaf(ctx, b.x, FLOOR * fall - 6, 0.8);
    } else if (b.style === 'seal') {
      drawSeal(ctx, b.x, FLOOR * fall * 0.85 - 10, big, t);
    }
    return;
  }
  const p = (b.t - b.warn) / 0.35;
  ctx.globalAlpha = 1 - p;
  switch (b.style) {
    case 'rock': {
      // A spike of rock pushes out of the floor.
      const h = (22 + (b.big ? 8 : 0)) * Math.min(1, p * 4) * (1 - p * 0.4);
      ctx.fillStyle = '#7a5a3a';
      ctx.beginPath();
      ctx.moveTo(b.x - 9 * big, FLOOR);
      ctx.lineTo(b.x - 2, FLOOR - h);
      ctx.lineTo(b.x + 3, FLOOR - h * 0.8);
      ctx.lineTo(b.x + 9 * big, FLOOR);
      ctx.fill();
      ctx.fillStyle = '#a8845a';
      ctx.beginPath();
      ctx.moveTo(b.x - 5, FLOOR);
      ctx.lineTo(b.x - 2, FLOOR - h);
      ctx.lineTo(b.x + 1, FLOOR);
      ctx.fill();
      break;
    }
    case 'sheaf': {
      drawSheaf(ctx, b.x, FLOOR - 6, 1.6 * Math.min(1, p * 5));
      break;
    }
    case 'torch': {
      // A jar breaks and a torch flame rises.
      for (let n = 0; n < 6; n++) {
        const fh = (18 + n * 5) * (1 - p) * big;
        const fx = b.x + Math.sin(t * 30 + n) * 3;
        r(ctx, fx - 4 + n * 0.5, FLOOR - fh, 8 - n, fh, n % 2 ? '#ffe080' : '#ff7a1a');
      }
      glowAt(ctx, b.x, FLOOR - 16, 30 * big, '#ffb040', 0.6);
      break;
    }
    case 'hands':
    case 'claw': {
      // Shadow hands or claws of the abyss grab out of the floor.
      const h = (b.style === 'claw' ? 40 : 34) * big * Math.min(1, p * 5) * (1 - p * 0.3);
      const c = b.style === 'claw' ? '#3a7a1a' : '#2a0a3a';
      const c2 = b.style === 'claw' ? '#9af05a' : b.color;
      for (const side of [-1, 1]) {
        const bx = b.x + side * 7 * big;
        ctx.fillStyle = c;
        ctx.fillRect(Math.round(bx - 3), Math.round(FLOOR - h), 6, Math.round(h));
        for (let f = -1; f <= 1; f++) {
          ctx.fillStyle = c2;
          ctx.beginPath();
          ctx.moveTo(bx + f * 3, FLOOR - h);
          ctx.lineTo(bx + f * 3 - side * 6, FLOOR - h - 9 * big);
          ctx.lineTo(bx + f * 3 + 1.5, FLOOR - h);
          ctx.fill();
        }
      }
      glowAt(ctx, b.x, FLOOR - 8, 26 * big, c2, 0.45);
      break;
    }
    case 'hail':
    case 'grain': {
      // Small burst where it lands.
      for (let n = 0; n < 5; n++) r(ctx, b.x + (n - 2) * 3 * (1 + p * 3), FLOOR - 3 - p * 8 * (n % 2 ? 1 : 0.5), 2, 2, b.style === 'hail' ? '#e8f6ff' : '#ffe08a');
      break;
    }
    case 'seal': {
      drawSeal(ctx, b.x, FLOOR - 10, big, t);
      glowAt(ctx, b.x, FLOOR - 12, 34 * big, '#ff4040', 0.5);
      break;
    }
    case 'fire': {
      // Fire from heaven: a column of flame with tongues.
      const wd = (b.big ? 26 : 17) * (1 - p * 0.5);
      const g = ctx.createLinearGradient(b.x - wd, 0, b.x + wd, 0);
      g.addColorStop(0, '#ff3a0a00');
      g.addColorStop(0.5, '#ffb040');
      g.addColorStop(1, '#ff3a0a00');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - wd, 0, wd * 2, FLOOR);
      r(ctx, b.x - wd * 0.25, 0, wd * 0.5, FLOOR, '#fff0a0cc');
      for (let n = 0; n < 8; n++) {
        const fh = 10 + ((n * 37 + Math.floor(t * 40)) % 18);
        r(ctx, b.x - wd + n * (wd / 4), FLOOR - fh, 4, fh, n % 2 ? '#ffe080' : '#ff6a1a');
      }
      break;
    }
    default: {
      // Columns of light, of darkness or of judgement.
      const wd = (b.big ? 26 : 16) * (1 - p * 0.6);
      const g = ctx.createLinearGradient(b.x - wd, 0, b.x + wd, 0);
      g.addColorStop(0, b.color + '00');
      g.addColorStop(0.5, b.glow);
      g.addColorStop(1, b.color + '00');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - wd, 0, wd * 2, FLOOR);
      r(ctx, b.x - wd * 0.25, 0, wd * 0.5, FLOOR, b.style === 'dark' ? '#1a0024cc' : '#ffffffcc');
    }
  }
  ctx.globalAlpha = 1;
}

function drawSheaf(ctx: Ctx, x: number, y: number, k: number) {
  r(ctx, x - 1, y - 8 * k, 2, 12 * k, '#c89a30');
  r(ctx, x - 3, y - 10 * k, 6, 4 * k, '#ffe08a');
  r(ctx, x - 3, y - 1, 6, 2, '#8a6a20');
}

function drawSeal(ctx: Ctx, x: number, y: number, k: number, t: number) {
  const s = 9 * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 8) * 0.15);
  ctx.fillStyle = '#a81a1a';
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffd23a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.65, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd23a';
  ctx.fillRect(-2, -s * 0.4, 4, s * 0.8);
  ctx.restore();
}

function drawShot(ctx: Ctx, p: Shot, t: number) {
  if (p.t < 0) return;
  const dir = Math.sign(p.vx) || 1;
  if (p.kind === 'wall' || p.style === 'serpent') {
    // Pillar of fire that stays, or the staff turned serpent.
    if (p.style === 'serpent') {
      ctx.fillStyle = p.color;
      for (let k = 0; k < 9; k++) ctx.fillRect(p.x - dir * k * 4, FLOOR - 4 - Math.abs(Math.sin(t * 14 + k)) * 4 - (k < 2 ? 6 : 0), 4, 4);
      return;
    }
    for (let k = 0; k < 6; k++) r(ctx, p.x - 9 + k * 3, FLOOR - 40 - ((k * 37 + Math.floor(t * 30)) % 22), 4, 62, k % 2 ? '#ffe080' : '#ff7a1a');
    glowAt(ctx, p.x, FLOOR - 30, 40, '#ff8a2a', 0.5);
    return;
  }
  if (p.kind === 'wave') {
    if (p.style === 'water') {
      // A wall of water with foam on top.
      const h = (p.big ? 58 : 44) * (0.9 + 0.1 * Math.sin(t * 12));
      for (let k = 0; k < 7; k++) {
        const x = p.x - dir * k * 4;
        const hh = h * (1 - k * 0.12);
        ctx.globalAlpha = 0.9 - k * 0.1;
        r(ctx, x - 3, FLOOR - hh, 6, hh, k % 2 ? '#5aa8e8' : '#2a6ac0');
        r(ctx, x - 3, FLOOR - hh, 6, 3, '#e8f8ff');
      }
      ctx.globalAlpha = 1;
      return;
    }
    // Fire, grain or the default energy wave.
    const h = p.big ? 34 : 24;
    for (let k = 0; k < 5; k++) {
      const x = p.x - dir * k * 4;
      const hh = h * (1 - k * 0.16) * (0.85 + 0.15 * Math.sin(t * 20 + k));
      ctx.globalAlpha = 1 - k * 0.17;
      r(ctx, x - 3, FLOOR - hh, 6, hh, k % 2 ? p.glow : p.color);
    }
    ctx.globalAlpha = 1;
    if (p.style === 'furnace') glowAt(ctx, p.x, FLOOR - 12, 30, '#ff6a1a', 0.5);
    return;
  }
  const big = p.big ? 1.4 : 1;
  switch (p.style) {
    case 'stone': {
      const a = t * 30;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      r(ctx, -2.5 * big, -2 * big, 5 * big, 4 * big, '#8a8a90');
      r(ctx, -2 * big, -2 * big, 2 * big, 2 * big, '#c8c8d0');
      ctx.restore();
      ctx.globalAlpha = 0.5;
      r(ctx, p.x - dir * 10, p.y - 0.5, 8, 1, '#ffffff');
      ctx.globalAlpha = 1;
      return;
    }
    case 'spear': {
      const len = 34 * big;
      r(ctx, p.x - dir * len, p.y - 1, len, 2, '#6a4a2a');
      ctx.fillStyle = '#d8d8e0';
      ctx.beginPath();
      ctx.moveTo(p.x + dir * 8, p.y);
      ctx.lineTo(p.x, p.y - 3);
      ctx.lineTo(p.x, p.y + 3);
      ctx.fill();
      ctx.globalAlpha = 0.4;
      r(ctx, p.x - dir * (len + 14), p.y - 0.5, 14, 1, '#ffffff');
      ctx.globalAlpha = 1;
      return;
    }
    case 'net': {
      const w = (14 + Math.min(10, p.t * 30)) * big;
      ctx.strokeStyle = '#e8d8b0';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2 + (w * i) / 3, p.y - w / 2);
        ctx.lineTo(p.x - w / 2 + (w * i) / 3, p.y + w / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, p.y - w / 2 + (w * i) / 3);
        ctx.lineTo(p.x + w / 2, p.y - w / 2 + (w * i) / 3);
        ctx.stroke();
      }
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) r(ctx, p.x + (dx * w) / 2 - 1.5, p.y + (dy * w) / 2 - 1.5, 3, 3, '#8a6a3a');
      return;
    }
    case 'sound': {
      // Trumpet blast: arcs of sound.
      ctx.strokeStyle = p.glow;
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.9 - i * 0.25;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const rad = 10 + i * 6 + Math.sin(t * 20) * 1.5;
        const a0 = dir > 0 ? -0.9 : Math.PI - 0.9;
        ctx.arc(p.x - dir * i * 7, p.y + 6, rad * big, a0, a0 + 1.8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return;
    }
    case 'poison': {
      glowAt(ctx, p.x, p.y, 10 * big, '#8af03a', 0.6);
      r(ctx, p.x - 3 * big, p.y - 3 * big, 6 * big, 6 * big, '#5ab01a');
      r(ctx, p.x - 2 * big, p.y - 3 * big, 2 * big, 2 * big, '#d8ffb0');
      r(ctx, p.x - 1, p.y + 3 * big, 2, 3, '#5ab01a');
      return;
    }
    case 'whisper': {
      // A dark orb with an evil eye, trailing smoke.
      glowAt(ctx, p.x, p.y, 16 * big, '#ff3a3a', 0.35);
      ctx.fillStyle = '#1a0612';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 * big, 0, 7);
      ctx.fill();
      r(ctx, p.x - 2, p.y - 1, 4, 2, '#ff3a3a');
      return;
    }
    default: {
      const rad = p.big ? 7 : 4.5;
      glowAt(ctx, p.x, p.y, rad * 2.6, p.glow, 0.8);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, 7);
      ctx.fill();
      r(ctx, p.x - rad * 0.4, p.y - rad * 0.5, rad * 0.5, rad * 0.4, '#ffffffcc');
    }
  }
}
