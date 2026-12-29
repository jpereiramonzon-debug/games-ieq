/**
 * Scenes of the supremes in kits-all.ts. Each one is a short script made of the same few stage
 * tricks (rain, circle, great object, giant, walls, cuts) with its own objects, light and rhythm;
 * the six scenes of kits.ts stay in scene.ts. `e` counts from the moment the foe is caught, and the
 * blows land on the ticks of the kit.
 */
import { FLOOR, type FState } from '../engine';
import { FX, PART, type ArenaGL } from './gl';
import type { Sheet3D } from './assets';
import type { Prop } from './props';

export type RGB = readonly [number, number, number];
type SprayOpts = { kind?: number; up?: number; life?: number; size?: number; spread?: number; dir?: number; a?: number };

/** What a scene may use of the camera crew (FightScene). */
export interface Stagehand {
  readonly gl: ArenaGL;
  light(x: number, y: number, r: number, k: number, c: RGB): void;
  prop(p: Prop, x: number, y: number, k?: number, rot?: number, a?: number, tint?: RGB, flip?: number): void;
  spray(n: number, x: number, y: number, v: number, c: RGB, o?: SprayOpts): void;
  dust(x: number, n: number, v: number, dir?: number, size?: number): void;
  actor(id: string): Sheet3D | undefined;
  /** Draws what is queued now, so the next body goes in front of it. */
  settle(): void;
}
export interface Act {
  S: Stagehand;
  g: ArenaGL;
  /** Seconds since the foe was caught, and running time. */
  e: number;
  t: number;
  x: number;
  chest: number;
  s: FState;
  o: FState;
  face: 1 | -1;
  col: RGB;
  glow: RGB;
  ticks: number[];
  last: number;
  /** A blow landed on this frame (its number from 1), and whether it was the last one. */
  hit: number;
  end: boolean;
  /** 0 before the last blow, then up to 1 while everything settles. */
  after: number;
}
export interface Ult {
  /** Seen from further away. */
  wide?: boolean;
  /** Colour of the air while it lasts. */
  tint?: RGB;
  /** Another fighter who appears (see actor). */
  guest?: string;
  back?: (a: Act) => void;
  floor?: (a: Act) => void;
  front: (a: Act) => void;
}

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (v: number) => {
  const k = clamp(v, 0, 1);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same number for the same seed. */
const h = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5;
  return v - Math.floor(v);
};
const FIRE: RGB = [1, 0.42, 0.1];
const GOLD: RGB = [1, 0.74, 0.28];
const WHITE: RGB = [1, 0.96, 0.86];
const WATER: RGB = [0.5, 0.85, 1];
const VIOLET: RGB = [0.55, 0.12, 0.95];
const STONE: RGB = [0.45, 0.36, 0.25];
const SAND: RGB = [0.62, 0.44, 0.22];

// ------------------------------------------------------------------ stage tricks

/** Sparks and dust of every blow, and the rings of the last. */
function impact(a: Act, c: RGB, o: { chips?: RGB; floor?: boolean; k?: number } = {}) {
  const { S, g, x, chest, after, hit, end } = a;
  const k = o.k ?? 1;
  if (hit) {
    S.spray(Math.round((end ? 64 : 12) * k), x, end && o.floor ? FLOOR - 16 : chest, end ? 290 : 150, c, { life: 0.7, size: end ? 1.6 : 1.2, up: end ? 60 : 0 });
    if (o.chips) S.spray(end ? 34 : 9, x, FLOOR - 12, end ? 260 : 140, o.chips, { kind: PART.debris, up: 130, life: 1, size: 1.8 });
    S.dust(x, end ? 30 : 6, end ? 280 : 110, 0, end ? 11 : 6);
  }
  if (after > 0 && after < 1) {
    g.fx(FX.ring, x, chest, 24 + after * 150, 24 + after * 150, c, 1.6 * (1 - after), 0, [0.18]);
    g.fx(FX.ring, x, FLOOR, 30 + after * 170, 8 + after * 32, c, 1.4 * (1 - after), 0, [0.26]);
    S.light(x, chest, 220, 1.6 * (1 - after), c);
  }
}

/** Things that fall on the foe one after another. */
function rain(a: Act, props: readonly Prop[], o: { n: number; from: number; to: number; span?: number; size?: number; fall?: number; rot?: 'spin' | 'point'; trail?: RGB; slant?: number }) {
  const span = o.span ?? 60;
  const fall = o.fall ?? 0.3;
  for (let i = 0; i < o.n; i++) {
    const q = (a.e - o.from - (i / o.n) * (o.to - o.from)) / fall;
    if (q < 0 || q > 1.9) continue;
    const tx = a.x + (h(i) - 0.5) * 2 * span;
    const y1 = FLOOR - 6 - h(i + 40) * 8;
    const sl = (o.slant ?? 0) * a.face;
    const k = Math.min(1, q) ** 1.5;
    const px = tx - sl * (1 - k) * 150;
    const y = lerp(-20, y1, k);
    const dir = Math.atan2(y1 + 20, sl * 150 || 0.001);
    const alpha = q > 1 ? 1 - (q - 1) / 0.9 : 1;
    const rot = o.rot === 'point' ? dir : o.rot === 'spin' ? a.t * 9 + i : (h(i + 9) - 0.5) * 0.7;
    a.S.prop(props[i % props.length], px, y, (o.size ?? 1) * (0.8 + h(i + 5) * 0.45), rot, alpha);
    if (q < 1 && o.trail) a.g.fx(FX.streak, px - Math.cos(dir) * 44, y - Math.sin(dir) * 44, 36, 5, o.trail, 0.5, dir);
    if (q > 1 && q < 1.12 && o.trail) a.S.spray(3, tx, y1, 110, o.trail, { up: 60, life: 0.4 });
  }
}

/** One great thing that comes down for the last blow. */
function great(a: Act, p: Prop, o: { from: number; size: number; y0?: number; y1?: number; rot?: number; tint?: RGB; halo?: RGB; hold?: number }) {
  const k = clamp((a.e - o.from - (o.hold ?? 0.35)) / Math.max(0.05, a.last - o.from - (o.hold ?? 0.35)), 0, 1);
  const show = ease((a.e - o.from) / 0.25);
  if (show <= 0) return;
  const y = lerp(o.y0 ?? 26, o.y1 ?? a.chest, k * k * k);
  const fade = 1 - ease((a.after - 0.35) / 0.65);
  if (o.halo) {
    a.g.fx(FX.sun, a.x, y, 74 * o.size * 0.8, 74 * o.size * 0.8, o.halo, 0.55 * show * fade);
    a.S.light(a.x, y, 170, show * fade, o.halo);
  }
  a.S.prop(p, a.x, y, o.size * (1.25 - 0.25 * show), o.rot ?? 0, show * fade, o.tint);
}

/** Objects around the foe that light up one by one and close in at the end. */
function circle(a: Act, o: { n: number; r: number; from: number; to: number; prop?: Prop; size?: number; aim?: boolean; c: RGB; flat?: boolean; spin?: number }) {
  for (let i = 0; i < o.n; i++) {
    const q = ease((a.e - o.from - (i / o.n) * (o.to - o.from)) / 0.18);
    if (q <= 0) continue;
    const go = ease((a.e - a.last + 0.16) / 0.16);
    const fade = 1 - ease(a.after * 2);
    const an = (i / o.n) * TAU + (o.spin ?? 0) * a.e - Math.PI / 2;
    const r = o.r * (1 - go * 0.8);
    const px = a.x + Math.cos(an) * r;
    const py = o.flat ? FLOOR - 16 + Math.sin(an) * r * 0.16 : a.chest + Math.sin(an) * r * 0.72;
    const back = o.flat && Math.sin(an) < 0;
    if (o.prop) a.S.prop(o.prop, px, py, (o.size ?? 1) * (back ? 0.8 : 1), o.aim ? an + Math.PI : 0, q * fade, [1, 1, 1], o.aim ? 1 : Math.cos(an) > 0 ? -1 : 1);
    a.g.fx(FX.glow, px, py, 24, 24, o.c, 0.55 * q * fade);
    if (!o.prop) a.g.fx(FX.star, px, py, 15, 15, o.c, 1.3 * q * fade, a.t * 2 + i);
  }
}

/** A cut from another side on every blow. */
function cuts(a: Act, c: RGB, size = 1) {
  a.ticks.forEach((k, n) => {
    const last = n === a.ticks.length - 1;
    const q = (a.e - k + 0.05) / (last ? 0.45 : 0.3);
    if (q < 0 || q > 1) return;
    const an = last ? Math.PI / 2 : [0.5, -0.7, 2.6, -2.3, 0.05, 1.2, -1.4, 2.1, 3.0][n % 9];
    const l = (last ? 130 : 74) * size;
    a.g.fx(FX.streak, a.x + Math.cos(an) * (q - 0.4) * l, a.chest + Math.sin(an) * (q - 0.4) * l, l, (last ? 17 : 9) * size, c, 2 * (1 - q), an);
    a.g.fx(FX.slash, a.x, a.chest, (last ? 62 : 40) * size, (last ? 62 : 40) * size, c, 1.4 * (1 - q), an, [q, n % 2 ? 1 : -1], n);
  });
}

/** A column of light (or fire) on the foe for the last blow. */
function column(a: Act, c: RGB, o: { from?: number; w?: number; fire?: boolean } = {}) {
  const k = ease((a.e - (o.from ?? a.last - 0.15)) / 0.15) * (1 - a.after);
  a.g.fx(FX.beam, a.x, 40, (o.w ?? 40) * (1 + a.after * 0.4), 136, c, 0.75 * k, 0, [1.3, 0.1], 3);
  if (o.fire) {
    a.g.fx(FX.fire, a.x, FLOOR - 50, (o.w ?? 40) * 0.9, 62, [1, 1, 1], k, 0, [0], 2);
    a.g.fx(FX.fire, a.x, 80, (o.w ?? 40) * 0.55, 86, [1, 1, 1], k, Math.PI, [0], 5);
  }
  a.g.fx(FX.sun, a.x, FLOOR - 8, 80, 30, c, 0.8 * k);
}

/** The shape of a fighter, enormous, behind everyone. */
function giant(a: Act, id: string, anim: 'win' | 'power' | 'ult' | 'idle' | 'heavy', o: { size: number; rim: RGB; tint?: RGB; alpha?: number; from?: number; dx?: number; until?: number; frames?: [number, number] }) {
  const sheet = a.S.actor(id);
  const k = ease((a.e - (o.from ?? 0.1)) / 0.4) * (1 - ease((a.e - (o.until ?? a.last + 0.1)) / 0.25));
  a.g.fx(FX.glow, a.x, 80, 150, 130, o.rim, 0.4 * k);
  a.S.settle();
  const list = sheet?.anims[anim];
  if (!sheet || !list || k <= 0) return;
  const [f0, f1] = o.frames ?? [0, list.length - 1];
  const p = clamp((a.e - (o.from ?? 0.1)) / (a.last - (o.from ?? 0.1)), 0, 1);
  const i = Math.min(list.length - 1, Math.round(lerp(f0, f1, ease(p))));
  a.g.body({ sheet, a: list[i], x: a.x - a.face * (o.dx ?? 34), y: FLOOR + 8 + 30 * (1 - k), face: a.face, size: o.size, alpha: (o.alpha ?? 0.8) * k, tint: o.tint ?? [0.16, 0.13, 0.2], rim: o.rim });
}

/** The floor opens in light under the foe. */
function cracks(a: Act, c: RGB, r = 70) {
  const k = ease(a.e / 0.4) * (1 - a.after * 0.6);
  a.g.fx(FX.crack, a.x, FLOOR + 3, r * k, r * 0.2 * k, c, k, 0, [0], 4);
  a.g.fx(FX.glow, a.x, FLOOR, r * 1.2 * k, 26 * k, c, 0.5 * k);
  a.S.light(a.x, FLOOR - 20, 150, 0.7 * k, c);
}

/** Smoke that turns round the foe: storm, sand, incense, darkness. */
function whirl(a: Act, c: RGB, o: { k?: number; r?: number; from?: number; n?: number } = {}) {
  const k = ease((a.e - (o.from ?? 0)) / 0.4) * (1 - a.after) * (o.k ?? 1);
  const n = o.n ?? 9;
  const r = o.r ?? 66;
  for (let i = 0; i < n; i++) {
    const an = a.t * (3.4 + (i % 3)) + (i / n) * TAU;
    const y = FLOOR - 8 - (i / n) * 118;
    a.g.fx(FX.smoke, a.x + Math.cos(an) * r * (0.45 + (i / n) * 0.75), y + Math.sin(an) * 7, 38, 17, c, 0.5 * k, 0, [], i * 3.1);
  }
}

/** Fires or lights standing around, lit one by one. */
function pyres(a: Act, xs: number[], o: { from: number; gap: number; close?: boolean; c?: RGB; size?: number }) {
  xs.forEach((d, i) => {
    const q = ease((a.e - o.from - i * o.gap) / 0.2) * (1 - a.after);
    if (q <= 0) return;
    const go = o.close ? ease((a.e - a.last + 0.35) / 0.35) : 0;
    const x = a.x + d * (1 - go * 0.85);
    const z = o.size ?? 1;
    if (o.c) {
      a.g.fx(FX.beam, x, FLOOR - 100 * z, 15 * z, 114 * z, o.c, 0.9 * q, 0, [1, 0.1], i);
      a.g.fx(FX.sun, x, FLOOR - 4, 30 * z, 12 * z, o.c, 0.8 * q);
    } else {
      a.g.fx(FX.fire, x, FLOOR - 38 * z, 19 * z, 44 * z * q, [1, 1, 1], q, 0, [0], i * 2.3);
      a.g.fx(FX.glow, x, FLOOR - 26, 46 * z, 46 * z, FIRE, 0.5 * q);
    }
    a.S.light(x, FLOOR - 40, 90, 0.6 * q, o.c ?? FIRE);
  });
}

/** Rises from the floor on each blow. */
function rising(a: Act, p: Prop, o: { size: number; xs: number[]; rot?: number; tint?: RGB }) {
  o.xs.forEach((d, i) => {
    const at = a.ticks[i % (a.ticks.length - 1)];
    const q = (a.e - at + 0.08) / 0.5;
    if (q < 0) return;
    const up = ease(q * 3.5) * (1 - ease(a.after * 1.6));
    a.S.prop(p, a.x + d, FLOOR - 20 * o.size + 46 * o.size * (1 - up), o.size, (o.rot ?? 0) * Math.sign(d || 1), 1, o.tint, d > 0 ? -1 : 1);
    if (q < 0.25) a.S.dust(a.x + d, 2, 60);
  });
}

const veil = (a: Act, c: RGB, k: number, y = 70) => a.g.fx(FX.smoke, a.x, y, 230, 130, c, k * ease(a.e / 0.4) * (1 - a.after), 0, [], 2);

// ------------------------------------------------------------------ the scenes

export const ULTS: Record<string, Ult> = {
  // ---- the good
  jesus: {
    wide: true,
    tint: [1.05, 0.98, 0.86],
    floor: (a) => {
      // The light grows from Him until the whole arena is morning.
      const k = ease(a.e / 1.4);
      const y = a.s.y - 58;
      for (let n = 0; n < 14; n++) a.g.fx(FX.beam, a.s.x, y, 8 + 7 * k, 420, [1, 0.88, 0.6], 0.13 * k * (1 - a.after * 0.5), (n / 14) * Math.PI + a.t * 0.05, [0.5, 0], n);
      a.g.fx(FX.sun, a.s.x, y, 60 + 90 * k, 60 + 90 * k, [1, 0.9, 0.66], 0.34 * k * (1 - a.after * 0.4));
      a.S.light(a.s.x, y, 330, 0.8 * k, [1, 0.9, 0.7]);
    },
    front: (a) => {
      // The darkness that held the foe is undone.
      const d = 1 - ease((a.e - 0.3) / 1.1);
      a.g.fx(FX.smoke, a.x, a.chest, 40, 56, [0.02, 0.01, 0.04], 0.9 * d * ease(a.e / 0.2), 0, [], a.t);
      const k = ease((a.e - 0.5) / 1) * (1 - a.after);
      a.g.fx(FX.beam, a.x, 40, 20 + 16 * k, 138, [1, 0.88, 0.6], 0.5 * k, 0, [1.2, 0.1], 4);
      if (Math.random() < 0.8) a.S.spray(2, a.x + (Math.random() - 0.5) * 80, FLOOR - 4, 16, WHITE, { up: 70, life: 1.3, size: 1.1 });
      impact(a, WHITE, { floor: true });
    },
  },
  elias: {
    wide: true,
    tint: [1, 0.72, 0.55],
    floor: (a) => {
      veil(a, [0.05, 0.02, 0.015], 0.9);
      cracks(a, FIRE, 80);
    },
    front: (a) => {
      whirl(a, [0.5, 0.2, 0.06], { k: 0.8, r: 56 });
      // The chariot crosses the whole arena, twice as fast as anyone can look.
      for (const [from, dir, y, z] of [
        [0.15, 1, 52, 0.9],
        [0.95, -1, FLOOR - 34, 1.75],
      ] as const) {
        const q = (a.e - from) / (dir > 0 ? 0.7 : 0.95);
        if (q < 0 || q > 1) continue;
        const f = dir * a.face;
        const x = a.x + f * lerp(-190, 190, q);
        for (let n = 1; n < 8; n++) a.g.fx(FX.fire, x - f * (14 + n * 15) * z, y + (n % 2 ? 5 : -5) * z, 15 * z, (40 - n * 2) * z, [1, 1, 1], 1 - n * 0.11, -f * (1.42 + (n % 3) * 0.08), [0], n * 1.7);
        a.g.fx(FX.streak, x - f * 50 * z, y, 90 * z, 30 * z, FIRE, 1, f > 0 ? 0 : Math.PI);
        a.S.prop('chariot', x, y, z, Math.sin(a.t * 30) * 0.03, 1, [1.6, 1.25, 1], f);
        // Horses of fire: two running flames with a shining head.
        for (const k of [0, 1]) {
          const hx = x + f * (50 + k * 13) * z;
          const hy = y - (4 + k * 5) * z + Math.sin(a.t * 26 + k * 2) * 3;
          a.g.fx(FX.fire, hx - f * 8 * z, hy, 13 * z, 25 * z, [1, 1, 1], 1, f * 1.25, [0], k * 4 + 1);
          a.g.fx(FX.glow, hx + f * 10 * z, hy - 4 * z, 11 * z, 9 * z, [1, 0.8, 0.4], 0.9);
        }
        a.S.light(x, y, 200, 1.4, FIRE);
        a.S.spray(4, x - f * 20, y + 16 * z, 120, FIRE, { life: 0.8, up: 40, size: 1.4 });
      }
      column(a, FIRE, { fire: true, w: 44 });
      impact(a, FIRE, { floor: true });
    },
  },
  daniel: {
    wide: true,
    guest: 'gabriel-m',
    tint: [0.62, 0.68, 0.95],
    back: (a) => veil(a, [0.006, 0.008, 0.02], 1.1),
    floor: (a) => {
      // Eyes of lions in the dark of the den, then the light of the angel.
      const dark = 1 - ease((a.e - 0.8) / 0.3);
      for (let i = 0; i < 7; i++) {
        const x = a.x + (h(i) - 0.5) * 230;
        const y = 96 + h(i + 7) * 40;
        const k = ease((a.e - 0.1 - i * 0.05) / 0.15) * dark * (Math.sin(a.t * 3 + i * 2) > -0.92 ? 1 : 0);
        for (const sd of [-1, 1]) a.g.fx(FX.glow, x + sd * 3.6, y, 5, 4, [1, 0.72, 0.16], 2 * k);
      }
      const k = ease((a.e - 0.75) / 0.35) * (1 - a.after * 0.7);
      a.g.fx(FX.beam, a.x - a.face * 16, 30, 70, 150, GOLD, 0.7 * k, 0, [0.4, 0.05], 2);
      giant(a, 'gabriel-m', 'win', { size: 1.75, from: 0.75, rim: [1.5, 1.2, 0.6], tint: [1, 0.95, 0.82], alpha: 0.95, dx: 22 });
    },
    front: (a) => {
      rain(a, ['feather'], { n: 10, from: 0.8, to: 1.4, span: 90, fall: 0.8, size: 0.5 });
      column(a, WHITE);
      impact(a, GOLD);
    },
  },
  josue: {
    wide: true,
    floor: (a) => {
      cracks(a, [1, 0.62, 0.25], 60);
      // The walls stand on both sides, shake at each call, and come down at the shout.
      const up = ease(a.e / 0.3);
      const fall = ease((a.e - a.last + 0.3) / 0.36);
      for (const sd of [-1, 1])
        for (const [d, z] of [
          [98, 1.35],
          [58, 1.15],
        ]) {
          const shake = Math.sin(a.t * 70 + d) * (a.e > 0.2 && a.e < a.last ? 0.012 + a.e * 0.012 : 0);
          a.S.prop('wall', a.x + sd * (d - 26 * fall), FLOOR - 29 * z + 70 * (1 - up) + 8 * fall, z, -sd * 1.25 * fall + shake, 1 - ease((a.after - 0.5) * 2), [0.95, 0.88, 0.76]);
        }
    },
    front: (a) => {
      // Seven calls of the trumpet, seen as rings of sound.
      a.ticks.slice(0, -1).forEach((k, n) => {
        const q = (a.e - k) / 0.45;
        if (q < 0 || q > 1) return;
        const sd = n % 2 ? 1 : -1;
        a.S.prop('trumpet', a.x + sd * 104, 66 + (n % 3) * 13, 0.95, -sd * 0.12, ease(q * 6) * (1 - ease((q - 0.6) / 0.4)), [1.1, 1, 0.85], -sd);
        a.g.fx(FX.sound, a.x + sd * 74, 72 + (n % 3) * 13, 56 * (0.6 + q), 46, GOLD, 1.1 * (1 - q), 0, [0, -sd]);
        a.g.fx(FX.ring, a.x, a.chest, 22 + q * 90, 22 + q * 74, GOLD, 0.8 * (1 - q), 0, [0.12]);
      });
      if (a.e > a.last - 0.3) rain(a, ['rock1', 'rock2', 'rock3'], { n: 16, from: a.last - 0.3, to: a.last + 0.15, span: 74, size: 1.2, rot: 'spin' });
      if (a.after > 0) a.g.fx(FX.smoke, a.x, FLOOR - 26, 130 * a.after + 30, 34 * a.after + 12, [0.42, 0.34, 0.25], 0.8 * (1 - a.after), 0, [], 5);
      impact(a, GOLD, { chips: STONE, floor: true });
    },
  },
  gideao: {
    wide: true,
    tint: [0.6, 0.58, 0.85],
    back: (a) => {
      veil(a, [0.008, 0.008, 0.02], 1);
      // Torches on every hill around.
      for (let i = 0; i < 46; i++) {
        const k = ease((a.e - 0.25 - h(i) * 0.9) / 0.12) * (1 - a.after);
        const x = a.x + (h(i + 50) - 0.5) * 420;
        const y = 104 + h(i + 90) * 26;
        a.g.fx(FX.fire, x, y - 4, 3.4, 7, [1, 1, 1], k, 0, [0], i);
        a.g.fx(FX.glow, x, y - 3, 13, 13, FIRE, 0.7 * k);
      }
    },
    front: (a) => {
      circle(a, { n: 8, r: 78, from: 0.2, to: 0.95, prop: 'jar', size: 0.95, c: FIRE, flat: true });
      for (const [i, k] of a.ticks.slice(0, -1).entries()) {
        const q = (a.e - k) / 0.4;
        if (q > 0 && q < 1) for (const sd of [-1, 1]) a.g.fx(FX.fire, a.x + sd * (78 - i * 14), FLOOR - 34, 18, 38, [1, 1, 1], 1 - q, 0, [0], i + sd);
      }
      column(a, FIRE, { fire: true, w: 50 });
      impact(a, FIRE, { chips: [0.5, 0.25, 0.12], floor: true });
    },
  },
  gabriel: {
    tint: [1, 0.95, 0.85],
    floor: (a) => {
      const k = ease(a.e / 0.4) * (1 - a.after * 0.6);
      a.g.fx(FX.sun, a.x, 24, 120, 90, WHITE, 0.6 * k);
      for (let n = 0; n < 6; n++) a.g.fx(FX.beam, a.x + (n - 2.5) * 24, 70, 11, 110, [1, 0.92, 0.68], 0.35 * k, (n - 2.5) * -0.09, [0.4, 0], n);
      a.S.light(a.x, 40, 230, k, WHITE);
    },
    front: (a) => {
      rain(a, ['feather'], { n: 18, from: 0.25, to: 1.0, span: 64, fall: 0.22, rot: 'point', trail: WHITE, slant: 0.5, size: 0.85 });
      cuts(a, [1, 0.93, 0.7], 1.1);
      column(a, WHITE, { w: 46 });
      impact(a, WHITE, { floor: true });
    },
  },
  salomao: {
    wide: true,
    floor: (a) => {
      // The hall of the throne: columns of gold on both sides.
      const k = ease(a.e / 0.35) * (1 - ease((a.after - 0.5) * 2));
      for (const [d, z] of [
        [-112, 1.1],
        [-66, 0.95],
        [66, 0.95],
        [112, 1.1],
      ])
        a.S.prop('column', a.x + d, FLOOR - 46 * z + 100 * (1 - k), z, 0, 1, [1.3, 1.05, 0.65]);
      a.g.fx(FX.sun, a.x, 40, 100, 80, GOLD, 0.6 * k);
      a.S.light(a.x, 50, 220, k, GOLD);
    },
    front: (a) => {
      for (const [i, k] of a.ticks.slice(0, -1).entries()) {
        const q = (a.e - k + 0.1) / 0.5;
        if (q > 0 && q < 1) a.S.prop('scroll', a.x + (i ? 1 : -1) * (54 - 40 * ease(q * 1.6)), a.chest - 8, 0.9, (i ? 1 : -1) * 0.3, 1 - ease((q - 0.6) / 0.4));
      }
      great(a, 'sword', { from: 0.75, size: 2.3, y0: 30, y1: FLOOR - 62, rot: Math.PI, halo: GOLD, hold: 0.4 });
      impact(a, GOLD, { floor: true });
    },
  },

  // ---- the evil
  tentador: {
    wide: true,
    tint: [0.95, 0.6, 0.55],
    floor: (a) => {
      // Towers of gold that were never there: they turn to ash.
      const k = ease(a.e / 0.35);
      const rot = ease((a.e - 0.9) / 0.5);
      for (const [d, z] of [
        [-104, 1.15],
        [-56, 0.85],
        [56, 0.85],
        [104, 1.15],
      ])
        a.S.prop('column', a.x + d * (1 - rot * 0.35), FLOOR - 46 * z + 90 * (1 - k) + rot * 14, z, -Math.sign(d) * rot * 1.1, 1 - a.after, rot > 0.1 ? [0.22, 0.12, 0.14] : [1.5, 1.05, 0.5]);
      cracks(a, [0.9, 0.1, 0.08], 80);
    },
    front: (a) => {
      const gold = 1 - ease((a.e - 0.8) / 0.25);
      a.S.prop('crown', a.x, 46 + Math.sin(a.t * 3) * 3, 1.1, 0, ease(a.e / 0.3) * gold);
      a.g.fx(FX.sun, a.x, 46, 60, 50, GOLD, 0.7 * ease(a.e / 0.3) * gold);
      whirl(a, [0.05, 0.005, 0.01], { from: 0.8, k: 1.7 });
      circle(a, { n: 6, r: 70, from: 0.85, to: 1.2, prop: 'darkhand', size: 0.95, c: [0.9, 0.08, 0.06] });
      a.g.fx(FX.dark, a.x, 80, 40, 92, [0.9, 0.1, 0.08], ease((a.e - a.last + 0.15) / 0.15) * (1 - a.after), 0, [], 1);
      impact(a, [1, 0.16, 0.1], { floor: true });
    },
  },
  filisteu: {
    wide: true,
    floor: (a) => {
      cracks(a, [1, 0.4, 0.15], 60);
      a.g.fx(FX.smoke, a.x, FLOOR - 22, 210, 34, [0.4, 0.3, 0.2], 0.7 * ease(a.e / 0.3) * (1 - a.after), 0, [], a.t * 0.3);
    },
    front: (a) => {
      a.ticks.forEach((k, n) => {
        const last = n === a.ticks.length - 1;
        const q = (a.e - k + 0.32) / 0.64;
        if (q < 0 || q > 1) return;
        const f = (n % 2 ? -1 : 1) * a.face;
        const z = last ? 1.9 : 1.05;
        const x = a.x + f * lerp(-170, 170, q);
        a.S.prop('chariot', x, FLOOR - 24 * z, z, Math.sin(a.t * 34) * 0.05, 1, [0.72, 0.6, 0.56], f);
        a.S.prop('wheel', x - f * 9 * z, FLOOR - 15 * z, 0.62 * z, a.t * 14 * f, 1, [0.7, 0.55, 0.45]);
        for (const y of [24, 34, 44]) a.S.prop('spear', x + f * 34 * z, FLOOR - y * z, 0.75 * z, 0, 1, [1, 1, 1], f);
        a.S.dust(x - f * 24, 4, 120, -f, 9);
        a.g.fx(FX.streak, x - f * 60, FLOOR - 24 * z, 80, 24 * z, [0.9, 0.4, 0.25], 0.5, f > 0 ? 0 : Math.PI);
      });
      impact(a, [1, 0.55, 0.3], { chips: STONE, floor: true });
    },
  },
  serpentina: {
    tint: [0.7, 0.95, 0.6],
    floor: (a) => {
      cracks(a, [0.4, 1, 0.12], 90);
      a.g.fx(FX.smoke, a.x, FLOOR - 6, 150, 20, [0.08, 0.28, 0.03], 0.9 * ease(a.e / 0.3) * (1 - a.after), 0, [], 3);
    },
    front: (a) => {
      // Serpents from both sides, one for each bite; the last ones rise around the foe.
      a.ticks.slice(0, -1).forEach((k, n) => {
        const q = (a.e - k + 0.3) / 0.62;
        if (q < 0 || q > 1) return;
        const f = n % 2 ? 1 : -1;
        const j = Math.sin(clamp(q * 1.35, 0, 1) * Math.PI);
        a.S.prop('serpent', a.x - f * lerp(120, 12, ease(q * 1.5)), FLOOR - 10 - j * 34, 1.05, -f * (0.5 - q) * 0.9, 1 - ease((q - 0.7) / 0.3), [1, 1.2, 0.8], f);
      });
      const up = ease((a.e - 1.05) / 0.35) * (1 - a.after);
      for (let i = 0; i < 6 && up > 0; i++) {
        const sd = i % 2 ? 1 : -1;
        a.S.prop('serpent', a.x + sd * (14 + i * 9), FLOOR - 30 * up + 6, 1.15, -sd * (1.05 - Math.sin(a.t * 7 + i) * 0.1), up, [1, 1.25, 0.8], sd);
      }
      whirl(a, [0.12, 0.4, 0.04], { from: 1, k: 0.9, r: 50 });
      impact(a, [0.55, 1, 0.2], { floor: true });
    },
  },
  jezabel: {
    wide: true,
    tint: [0.8, 0.55, 0.95],
    floor: (a) => {
      cracks(a, VIOLET, 80);
      veil(a, [0.03, 0.005, 0.05], 0.9);
    },
    front: (a) => {
      // Four pillars of dark fire close on the foe.
      [-92, 92, -50, 50].forEach((d, i) => {
        const q = ease((a.e - a.ticks[i] + 0.1) / 0.2) * (1 - a.after);
        const go = ease((a.e - a.last + 0.35) / 0.35);
        const x = a.x + d * (1 - go * 0.9);
        a.g.fx(FX.dark, x, FLOOR - 92 * q, 21, 100 * q, VIOLET, q, 0, [], i);
        a.g.fx(FX.glow, x, FLOOR - 20, 44, 50, VIOLET, 0.7 * q);
        a.g.fx(FX.crack, x, FLOOR + 3, 30, 8, [0.9, 0.4, 1], q, 0, [0], i);
        a.S.light(x, FLOOR - 40, 100, q, VIOLET);
        if (Math.random() < 0.5 * q) a.S.spray(1, x, FLOOR - 10, 40, [0.8, 0.35, 1], { up: 120, life: 0.8 });
      });
      a.g.fx(FX.dark, a.x, 78, 46, 96, [0.9, 0.3, 1], ease((a.e - a.last + 0.1) / 0.12) * (1 - a.after), 0, [], 7);
      impact(a, [0.8, 0.35, 1], { floor: true });
    },
  },
  herodes: {
    floor: (a) => cracks(a, [1, 0.12, 0.08], 60),
    front: (a) => {
      rain(a, ['scroll', 'seal'], { n: 16, from: 0.15, to: 1.05, span: 58, size: 0.75, trail: [1, 0.2, 0.12], fall: 0.26 });
      great(a, 'seal', { from: 1.0, size: 4.2, y0: 10, y1: FLOOR - 42, halo: [1, 0.12, 0.06], hold: 0.2 });
      if (a.after > 0) a.S.prop('seal', a.x, FLOOR - 42, 4.2 + a.after, 0, 0.6 * (1 - a.after));
      impact(a, [1, 0.24, 0.14], { chips: [0.4, 0.05, 0.04], floor: true });
    },
  },
  farao: {
    wide: true,
    tint: [1.05, 0.82, 0.52],
    floor: (a) => {
      veil(a, SAND, 0.55, 90);
      giant(a, a.s.f.id, 'ult', { size: 2.05, rim: [1.6, 0.95, 0.3], tint: [0.4, 0.27, 0.12], frames: [2, 6], alpha: 0.88 });
    },
    front: (a) => {
      whirl(a, SAND, { k: 1.5, r: 74, n: 14 });
      for (let i = 0; i < 3; i++) a.g.spawn(PART.dust, a.x - 190, 30 + Math.random() * 130, 420 + Math.random() * 160, 0, 1.1, 3 + Math.random() * 4, SAND, 0.3);
      rain(a, ['rock3', 'rock2'], { n: 9, from: 0.4, to: 1.2, span: 60, slant: 1.1, rot: 'spin', size: 0.8 });
      column(a, [1, 0.72, 0.3], { w: 46 });
      impact(a, [1, 0.75, 0.35], { chips: SAND, floor: true });
    },
  },
  nabuco: {
    tint: [1, 0.66, 0.45],
    floor: (a) => {
      cracks(a, FIRE, 90);
      const k = ease(a.e / 0.3);
      // The mouth of the furnace.
      for (const sd of [-1, 1]) a.S.prop('wall', a.x + sd * (96 - 22 * k), FLOOR - 40 + 80 * (1 - k), 1.45, 0, 1 - ease((a.after - 0.5) * 2), [0.7 + a.e * 0.5, 0.34, 0.2]);
      a.S.prop('lintel', a.x, 52 - 60 * (1 - k), 2.3, 0, 1 - ease((a.after - 0.5) * 2), [0.7 + a.e * 0.5, 0.34, 0.2]);
    },
    front: (a) => {
      // Seven times hotter: the fire climbs with every blow and turns white.
      const n = a.ticks.filter((k) => a.e >= k).length;
      const k = ease(a.e / 0.3) * (1 - a.after);
      for (let i = 0; i < 7; i++) a.g.fx(FX.fire, a.x + (i - 3) * 15, FLOOR - 20 - n * 9, 15, 26 + n * 11, [1, 1, 1], 0.75 * k, 0, [0], i * 1.9);
      a.g.fx(FX.sun, a.x, a.chest, 60 + n * 22, 60 + n * 22, [1, 0.55 + n * 0.08, 0.2 + n * 0.12], 0.5 * k);
      a.S.light(a.x, a.chest, 200, k * (0.6 + n * 0.25), FIRE);
      column(a, [1, 0.62, 0.25], { fire: true, w: 52 });
      impact(a, FIRE, { floor: true });
    },
  },
  vorag: {
    wide: true,
    tint: [0.62, 0.85, 0.6],
    floor: (a) => {
      cracks(a, [0.5, 1, 0.16], 120);
      a.g.fx(FX.smoke, a.x, FLOOR + 2, 110 * ease(a.e / 0.4), 16, [0, 0.004, 0], 1 - a.after, 0, [], 1);
      giant(a, a.s.f.id, 'ult', { size: 1.8, rim: [0.7, 1.6, 0.3], tint: [0.06, 0.1, 0.05], frames: [1, 7], alpha: 0.9 });
    },
    front: (a) => {
      // Claws around the foe like teeth; the mouth closes.
      const shut = ease((a.e - a.last + 0.22) / 0.22);
      for (let i = 0; i < 8; i++) {
        const sd = i % 2 ? 1 : -1;
        const q = ease((a.e - 0.2 - i * 0.09) / 0.2) * (1 - ease(a.after * 2));
        const d = 22 + (i >> 1) * 19;
        a.S.prop('claw', a.x + sd * d * (1 - shut * 0.6), FLOOR - 24 + 50 * (1 - q), 1.25, -sd * (0.15 + shut * 0.6), 1, [1, 1, 1], sd);
      }
      impact(a, [0.6, 1, 0.25], { chips: [0.2, 0.26, 0.14], floor: true });
    },
  },
  golias: {
    wide: true,
    floor: (a) => {
      cracks(a, [1, 0.5, 0.2], 90);
      a.g.fx(FX.smoke, a.x, FLOOR - 12, 190, 24, [0.36, 0.29, 0.2], 0.6 * ease(a.e / 0.3) * (1 - a.after), 0, [], 4);
    },
    front: (a) => {
      // Each step shakes the valley; then the spear like a weaver's beam.
      rising(a, 'spike', { size: 1.25, xs: [-64, 60] });
      const q = clamp((a.e - a.last + 0.34) / 0.34, 0, 1);
      if (a.e > a.last - 0.4 && a.after < 0.8) {
        const x0 = a.s.x + a.face * 30;
        const y0 = a.s.y - 82 * a.s.size;
        const an = Math.atan2(a.chest + 16 - y0, a.x - x0);
        const x = lerp(x0, a.x - a.face * 10, q);
        const y = lerp(y0, a.chest + 12, q);
        a.g.fx(FX.streak, x - Math.cos(an) * 150, y - Math.sin(an) * 150, 120, 12, [1, 0.9, 0.7], 0.5 * (1 - a.after), an);
        a.S.prop('spear', x - Math.cos(an) * 20, y - Math.sin(an) * 20, 3.1, an, 1 - ease((a.after - 0.4) * 2));
      }
      impact(a, [1, 0.82, 0.5], { chips: STONE, floor: true });
    },
  },
  malakor: {
    wide: true,
    tint: [0.42, 0.34, 0.7],
    back: (a) => {
      veil(a, [0.004, 0.001, 0.012], 1.4, 60);
      for (let i = 0; i < 22; i++) a.g.fx(FX.star, a.x + (h(i) - 0.5) * 380, h(i + 30) * 80, 3, 3, [0.8, 0.6, 1], ease(a.e / 0.6) * 0.5 * (1 - a.after));
      // The moon covers the sun; the light comes back at the end.
      const k = ease(a.e / 0.5);
      const y = 40;
      a.g.fx(FX.sun, a.x, y, 88, 88, [1, 0.5, 0.25], 0.7 * k, 0, [1]);
      a.g.fx(FX.sun, a.x, y, 120, 120, VIOLET, 0.9 * k);
      const m = lerp(-90, 0, ease((a.e - 0.1) / 0.8)) + a.after * 60;
      a.g.fx(FX.sun, a.x + m, y, 89, 89, [0, 0, 0.004], 1.66 * k, 0, [1]);
    },
    floor: (a) => {
      cracks(a, VIOLET, 110);
      giant(a, a.s.f.id, 'ult', { size: 1.95, rim: [1, 0.35, 1.9], tint: [0.03, 0.01, 0.06], frames: [1, 7], alpha: 0.92 });
    },
    front: (a) => {
      circle(a, { n: 8, r: 84, from: 0.35, to: 1.1, prop: 'darkhand', size: 1.05, c: VIOLET, spin: 0.5 });
      whirl(a, [0.02, 0.004, 0.05], { k: 1.8, r: 70 });
      a.g.fx(FX.dark, a.x, 78, 58, 98, [0.7, 0.2, 1], ease((a.e - a.last + 0.15) / 0.14) * (1 - a.after), 0, [], 2);
      impact(a, [0.75, 0.3, 1], { floor: true });
    },
  },

  // ---- online: women
  rainha: {
    wide: true,
    floor: (a) => {
      pyres(a, [-104, 104, -64, 64], { from: 0.2, gap: 0.2, c: GOLD });
      a.g.fx(FX.dial, a.x, FLOOR + 2, 96, 17, GOLD, 0.7 * ease(a.e / 0.4) * (1 - a.after), 0, [a.t]);
    },
    front: (a) => {
      great(a, 'crown', { from: 0.55, size: 2.4, y0: 28, y1: a.o.y - 84 * a.o.size, halo: GOLD, hold: 0.45 });
      column(a, WHITE, { w: 44 });
      impact(a, GOLD);
    },
  },
  princesa: {
    tint: [1, 0.78, 0.95],
    floor: (a) => {
      const k = ease(a.e / 0.4) * (1 - a.after);
      for (let i = 0; i < 24; i++) {
        const an = a.t * 1.4 + i * 0.7;
        a.g.fx(FX.glow, a.x + Math.cos(an) * (40 + i * 5), 60 + Math.sin(an * 1.3 + i) * 60, 7, 7, i % 3 ? [1, 0.5, 0.8] : GOLD, 0.8 * k);
      }
    },
    front: (a) => {
      circle(a, { n: 12, r: 74, from: 0.15, to: 0.95, c: [1, 0.6, 0.85], spin: 1.6 });
      // Ribbons that turn with her.
      const k = ease(a.e / 0.3) * (1 - a.after);
      for (let i = 0; i < 10; i++) {
        const an = a.t * 5 + i * 0.35;
        a.g.fx(FX.streak, a.x + Math.cos(an) * 46, a.chest + Math.sin(an) * 20 - 18 + i * 4, 22, 5, [1, 0.45, 0.75], 0.8 * k, an + Math.PI / 2);
      }
      column(a, [1, 0.7, 0.88], { w: 38 });
      impact(a, [1, 0.7, 0.9]);
    },
  },
  guerreira: {
    floor: (a) => cracks(a, [0.8, 0.85, 1], 60),
    front: (a) => {
      // Swords planted around the foe, then her own.
      [-62, 62, -34, 34].forEach((d, i) => {
        const q = clamp((a.e - a.ticks[i] + 0.16) / 0.16, 0, 1);
        if (q <= 0) return;
        const y = lerp(-40, FLOOR - 26, q * q);
        a.S.prop('sword', a.x + d, y, 1.15, Math.PI + Math.sign(d) * 0.16, 1 - ease(a.after * 1.6));
        if (q < 1) a.g.fx(FX.streak, a.x + d, y - 40, 50, 8, [0.8, 0.88, 1], 1.2, Math.PI / 2);
      });
      const q = (a.e - 1.1) / 0.3;
      if (q > 0) a.S.prop('shield', a.x, a.chest, 1.6 + q * 0.4, a.t * 4, clamp(1 - (q - 0.4) * 1.4, 0, 1));
      cuts({ ...a, ticks: a.ticks.slice(-1) }, [0.85, 0.9, 1], 1.4);
      impact(a, [0.9, 0.93, 1]);
    },
  },
  lutadora: {
    floor: (a) => a.g.fx(FX.sun, a.x, a.chest, 90, 90, [1, 0.5, 0.15], 0.5 * ease(a.e / 0.3) * (1 - a.after)),
    front: (a) => {
      // Too fast to follow: only the blows are seen.
      a.ticks.slice(0, -1).forEach((k, n) => {
        const q = (a.e - k + 0.03) / 0.2;
        if (q < 0 || q > 1) return;
        const x = a.x + (h(n) - 0.5) * 34;
        const y = a.chest + (h(n + 20) - 0.5) * 50;
        a.g.fx(FX.star, x, y, 34 * (1.3 - q), 34 * (1.3 - q), [1, 0.8, 0.45], 1.8 * (1 - q), n);
        a.g.fx(FX.ring, x, y, 8 + q * 34, 8 + q * 34, [1, 0.6, 0.25], 1.3 * (1 - q), 0, [0.2]);
        a.g.fx(FX.streak, x - a.face * 26, y, 34, 9, [1, 0.6, 0.25], 1.2 * (1 - q), a.face > 0 ? 0 : Math.PI);
      });
      const u = clamp((a.e - a.last + 0.06) / 0.3, 0, 1);
      if (a.e > a.last - 0.06) a.g.fx(FX.streak, a.x, lerp(FLOOR, 40, u), 80, 26, [1, 0.7, 0.3], 1.7 * (1 - u), -Math.PI / 2);
      impact(a, [1, 0.66, 0.3]);
    },
  },
  pastora: {
    wide: true,
    tint: [1.08, 0.95, 0.68],
    floor: (a) => {
      const k = ease(a.e / 0.7) * (1 - ease(a.after * 1.5));
      for (let i = 0; i < 16; i++) {
        const d = (i - 7.5) * 15;
        a.S.prop('sheaf', a.x + d, FLOOR - 17 + 42 * (1 - ease((a.e - 0.06 * Math.abs(i - 7.5)) / 0.4)), 0.95, Math.sin(a.t * 3 + i) * 0.14 + a.e * 0.1, k);
      }
      a.g.fx(FX.sun, a.x + 80, 30, 90, 90, GOLD, 0.7 * k, 0, [1]);
      a.S.light(a.x, 60, 230, k, GOLD);
    },
    front: (a) => {
      a.ticks.forEach((t0, n) => {
        const q = (a.e - t0 + 0.12) / 0.4;
        if (q < 0 || q > 1) return;
        const f = n % 2 ? -1 : 1;
        a.g.fx(FX.slash, a.x, FLOOR - 26, 120, 30, GOLD, 1.7 * (1 - q), 0, [q, f], n);
        a.S.spray(4, a.x + f * lerp(-90, 90, q), FLOOR - 24, 130, [1, 0.76, 0.3], { life: 0.9, up: 50 });
      });
      whirl(a, [0.6, 0.42, 0.14], { from: 0.9, k: 0.9 });
      column(a, GOLD, { w: 40 });
      impact(a, GOLD, { floor: true });
    },
  },
  atiradora: {
    floor: (a) => cracks(a, [1, 0.6, 0.3], 70),
    front: (a) => {
      rain(a, ['stone', 'rock3', 'rock2'], { n: 26, from: 0.1, to: 1.05, span: 56, fall: 0.2, rot: 'spin', trail: [0.9, 0.78, 0.6], slant: 0.35, size: 0.95 });
      great(a, 'rock1', { from: 1.0, size: 3.6, y0: -20, y1: FLOOR - 40, hold: 0.15, halo: [1, 0.6, 0.3] });
      impact(a, [1, 0.8, 0.5], { chips: STONE, floor: true });
    },
  },

  // ---- online: men
  rei: {
    floor: (a) => {
      cracks(a, GOLD, 70);
      pyres(a, [-86, 86], { from: 0.1, gap: 0.1, c: GOLD });
    },
    front: (a) => {
      a.ticks.slice(0, -1).forEach((t0, n) => {
        const q = (a.e - t0 + 0.08) / 0.4;
        if (q > 0 && q < 1) a.S.prop('shield', a.x + (n % 2 ? 1 : -1) * lerp(80, 16, ease(q * 2)), a.chest, 0.9, a.t * 8, 1 - ease((q - 0.6) / 0.4));
      });
      great(a, 'crown', { from: 0.7, size: 4, y0: 8, y1: FLOOR - 40, halo: GOLD, hold: 0.45 });
      impact(a, GOLD, { chips: [0.6, 0.45, 0.2], floor: true });
    },
  },
  principe: {
    floor: (a) => a.g.fx(FX.dial, a.x, FLOOR + 2, 84, 15, [0.35, 0.9, 0.65], 0.8 * ease(a.e / 0.3) * (1 - a.after), 0, [a.t * 2]),
    front: (a) => {
      cuts(a, [0.55, 1, 0.8], 1.15);
      circle(a, { n: 6, r: 80, from: 0.2, to: 0.8, prop: 'sword', size: 0.7, c: [0.4, 1, 0.7], spin: 2.2 });
      impact(a, [0.7, 1, 0.85]);
    },
  },
  guerreiro: {
    tint: [1, 0.7, 0.55],
    floor: (a) => cracks(a, FIRE, 110),
    front: (a) => {
      pyres(a, [-84, 84, -46, 46, -100, 100], { from: 0.3, gap: 0.14, size: 1.15, close: true });
      column(a, FIRE, { fire: true, w: 62, from: a.last - 0.12 });
      if (a.after > 0) rain(a, ['rock2'], { n: 8, from: a.last, to: a.last + 0.2, span: 100, rot: 'spin' });
      impact(a, FIRE, { chips: [0.5, 0.2, 0.08], floor: true });
    },
  },
  lutador: {
    floor: (a) => cracks(a, [1, 0.62, 0.22], 130),
    front: (a) => {
      rising(a, 'spike', { size: 1.5, xs: [-78, 74, -44], rot: 0.12 });
      const q = ease((a.e - a.last + 0.05) / 0.1) * (1 - ease(a.after * 1.4));
      if (q > 0) for (const [d, z] of [[-26, 1.5], [26, 1.5], [0, 2.2]]) a.S.prop('spike', a.x + d, FLOOR - 26 * z + 56 * (1 - q), z, d * 0.012);
      impact(a, [1, 0.7, 0.3], { chips: STONE, floor: true });
    },
  },
  capitao: {
    wide: true,
    floor: (a) => {
      cracks(a, [1, 0.3, 0.22], 60);
      for (let i = 0; i < 9; i++) a.S.prop('shield', a.x + (i - 4) * 32, FLOOR - 20 + 46 * (1 - ease((a.e - i * 0.03) / 0.25)), 0.85, 0, 0.9 * (1 - ease(a.after * 2)), [0.85, 0.7, 0.7]);
    },
    front: (a) => {
      rain(a, ['spear'], { n: 34, from: 0.2, to: 1.15, span: 78, fall: 0.24, rot: 'point', slant: 0.55, trail: [1, 0.6, 0.5], size: 1 });
      great(a, 'spear', { from: 1.1, size: 2.8, y0: -40, y1: FLOOR - 60, rot: Math.PI / 2, hold: 0.1, halo: [1, 0.4, 0.3] });
      impact(a, [1, 0.62, 0.5], { floor: true });
    },
  },
  lanceiro: {
    wide: true,
    tint: [1, 0.75, 0.6],
    floor: (a) => cracks(a, FIRE, 80),
    front: (a) => {
      for (let i = 0; i < 9; i++) {
        const q = (a.e - 0.3 - i * 0.075) / 0.26;
        if (q < 0 || q > 1) continue;
        const x = a.x - a.face * lerp(210, -20, q);
        const y = a.chest - 34 + (i % 3) * 26;
        a.g.fx(FX.fire, x - a.face * 40, y, 9, 34, [1, 1, 1], 1, a.face * -1.57, [0], i);
        a.S.prop('spear', x, y, 1.05, 0, 1, [1.3, 1, 0.8], a.face);
        a.g.fx(FX.streak, x - a.face * 86, y, 60, 9, FIRE, 0.5, a.face > 0 ? 0 : Math.PI);
      }
      const q = clamp((a.e - a.last + 0.24) / 0.24, 0, 1);
      if (a.e > a.last - 0.24) {
        const x = a.x - a.face * lerp(210, 14, q);
        for (let n = 1; n < 6; n++) a.g.fx(FX.fire, x - a.face * (34 + n * 20), a.chest, 13, 40 - n * 3, [1, 1, 1], (1 - n * 0.14) * (1 - a.after), a.face * -1.4, [0], n);
        a.S.prop('spear', x, a.chest, 2.4, 0, 1 - ease(a.after * 1.6), [1.4, 1, 0.75], a.face);
      }
      column(a, FIRE, { fire: true, w: 40, from: a.last });
      impact(a, FIRE);
    },
  },
  gigante: {
    wide: true,
    floor: (a) => {
      cracks(a, [1, 0.6, 0.28], 100);
      veil(a, [0.3, 0.24, 0.17], 0.5, 110);
    },
    front: (a) => {
      rain(a, ['rock1', 'rock2', 'rock3', 'spike'], { n: 30, from: 0.15, to: 1.5, span: 100, rot: 'spin', fall: 0.4, slant: 0.7, size: 1.5 });
      great(a, 'rock1', { from: 1.1, size: 4.6, y0: -50, y1: FLOOR - 48, hold: 0.1 });
      if (a.after > 0) a.g.fx(FX.smoke, a.x, FLOOR - 26, 150 * a.after + 30, 40 * a.after + 12, [0.4, 0.33, 0.24], 0.8 * (1 - a.after), 0, [], 5);
      impact(a, [1, 0.8, 0.5], { chips: STONE, floor: true });
    },
  },
  pescador: {
    wide: true,
    tint: [0.6, 0.78, 1],
    back: (a) => veil(a, [0.02, 0.035, 0.06], 1.2, 40),
    floor: (a) => {
      const k = ease(a.e / 0.4) * (1 - a.after * 0.8);
      for (const [d, f] of [
        [-96, 1],
        [96, -1],
      ])
        a.g.fx(FX.water, a.x + d, FLOOR + 8 - 30 * k, 74, 44 * k, [0, 0.02, 0.1], 0.95, 0, [f * 0.4, 0.8, 1], d);
      a.S.light(a.x, 60, 220, 0.7 * k, WATER);
    },
    front: (a) => {
      // Lightning over the lake, rain, and the greatest wave.
      a.ticks.slice(0, -1).forEach((t0, n) => {
        const q = (a.e - t0 + 0.02) / 0.28;
        if (q < 0 || q > 1) return;
        let x = a.x + (h(n) - 0.5) * 60;
        let y = -6;
        for (let i = 0; i < 7; i++) {
          const nx = i === 6 ? a.x : x + (h(n * 9 + i) - 0.5) * 44;
          const ny = y + 23;
          a.g.fx(FX.streak, (x + nx) / 2, (y + ny) / 2, 20, 6, [0.75, 0.88, 1], 2.2 * (1 - q), Math.atan2(ny - y, nx - x));
          x = nx;
          y = ny;
        }
        a.S.light(a.x, 60, 280, 2 * (1 - q), [0.7, 0.85, 1]);
      });
      for (let i = 0; i < 3; i++) a.g.spawn(PART.spark, a.x + (Math.random() - 0.5) * 300, -10, -70, 420, 0.42, 0.8, [0.35, 0.5, 0.65]);
      const q = clamp((a.e - a.last + 0.5) / 0.7, 0, 1);
      if (q > 0 && q < 1) a.g.fx(FX.water, a.x - a.face * lerp(210, -60, q), FLOOR - 58, 92, 72 * Math.sin(Math.min(1, q * 1.3) * Math.PI * 0.75 + 0.2), [0, 0.05, 0.15], 1, 0, [a.face, 0.6, 1], 6);
      if (a.e > 0.9) for (const i of [0, 1]) a.S.prop(i ? 'fish' : 'fish2', a.x + (i ? 40 : -52), 110 - Math.sin(((a.e * 1.3 + i * 0.4) % 1) * Math.PI) * 40, 0.8, a.t * 4, 0.9 * (1 - a.after));
      impact(a, WATER, { floor: true, k: 1.3 });
    },
  },
  sacerdote: {
    tint: [1, 0.92, 0.76],
    floor: (a) => {
      const k = ease(a.e / 0.4) * (1 - ease((a.after - 0.4) * 2));
      a.g.fx(FX.sun, a.x, 74, 130, 110, GOLD, (0.25 + a.e * 0.35) * k);
      a.S.prop('lamp', a.x, FLOOR - 58, 2.1, 0, 0.95 * k, [1.1, 1, 0.8]);
      for (let i = 0; i < 7; i++) {
        const on = ease((a.e - a.ticks[i] + 0.05) / 0.12) * k;
        const x = a.x + (i - 3) * 14.7;
        a.g.fx(FX.glow, x, FLOOR - 99, 17, 21, [1, 0.72, 0.3], 0.55 * on);
        a.g.fx(FX.star, x, FLOOR - 99, 17, 17, GOLD, 0.45 * on, 0);
        a.S.light(x, FLOOR - 100, 70, 0.5 * on, GOLD);
      }
    },
    front: (a) => {
      whirl(a, [0.6, 0.55, 0.62], { k: 0.45, r: 76 });
      column(a, WHITE, { w: 60, from: a.last - 0.25 });
      impact(a, GOLD);
    },
  },
  trombeteiro: {
    wide: true,
    floor: (a) => a.g.fx(FX.dial, a.x, FLOOR + 2, 100, 18, GOLD, 0.7 * ease(a.e / 0.3) * (1 - a.after), 0, [a.t * 3]),
    front: (a) => {
      // Great trumpets come in from the edges and play the same note.
      const pos = [
        [-1, 58, -0.12],
        [1, 58, 0.12],
        [-1, 112, 0.05],
        [1, 112, -0.05],
      ] as const;
      pos.forEach(([sd, y, r], i) => {
        const k = ease((a.e - i * 0.14) / 0.25) * (1 - ease((a.after - 0.3) * 2));
        const kick = a.ticks.reduce((m, t0) => Math.max(m, a.e >= t0 ? 1 - (a.e - t0) * 5 : 0), 0);
        const x = a.x + sd * (190 - 86 * k + kick * 6);
        a.S.prop('trumpet', x, y, 1.75, -r * sd, k, [1.15, 1, 0.8], -sd);
        if (kick > 0) a.g.fx(FX.sound, x - sd * 76, y + 3, 80, 56, GOLD, 1.2 * kick, 0, [0, -sd]);
      });
      a.ticks.forEach((t0) => {
        const q = (a.e - t0) / 0.4;
        if (q > 0 && q < 1) a.g.fx(FX.ring, a.x, a.chest, 90 * (1 - q) + 8, 90 * (1 - q) + 8, GOLD, 1.4 * q, 0, [0.14]);
      });
      column(a, GOLD, { w: 42 });
      impact(a, GOLD, { floor: true });
    },
  },
};
