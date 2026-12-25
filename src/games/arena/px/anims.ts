/**
 * Animations of the Arena fighters: key poses per move, eased into the frames of each strip.
 * Fighters with a long weapon (staff, spear, oar, crook) hold and swing it; the others fight
 * with their fists. The power animation follows the kind of power each fighter already has.
 */
import type { HeavyStyle, LightStyle } from '../moves';
import { REST, type FigSpec, type Pose } from './figure';

export type AnimName = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'attack' | 'heavy' | 'power' | 'block' | 'dodge' | 'hurt' | 'death' | 'win';
export type PowerStyle = 'throw' | 'sling' | 'slam' | 'raise' | 'stomp' | 'dash' | 'pray' | 'flash';

export interface AnimDef {
  frames: number;
  fps: number;
  loop: boolean;
}
export const ANIM_DEFS: Record<AnimName, AnimDef> = {
  idle: { frames: 8, fps: 8, loop: true },
  walk: { frames: 10, fps: 13, loop: true },
  run: { frames: 10, fps: 18, loop: true },
  jump: { frames: 3, fps: 12, loop: false },
  fall: { frames: 2, fps: 8, loop: true },
  land: { frames: 3, fps: 16, loop: false },
  attack: { frames: 7, fps: 24, loop: false },
  heavy: { frames: 8, fps: 18, loop: false },
  power: { frames: 8, fps: 13, loop: false },
  block: { frames: 2, fps: 10, loop: false },
  dodge: { frames: 4, fps: 14, loop: false },
  hurt: { frames: 4, fps: 14, loop: false },
  death: { frames: 6, fps: 9, loop: false },
  win: { frames: 4, fps: 6, loop: true },
};
export const ANIM_ORDER = Object.keys(ANIM_DEFS) as AnimName[];

const PI = Math.PI;
type Key = Partial<Pose>;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Blend two poses (numbers eased, the rest taken from the nearer one). */
function mix(a: Pose, b: Pose, t: number): Pose {
  const e = ease(t);
  const out = { ...(t < 0.5 ? a : b) } as Record<string, unknown>;
  for (const k of Object.keys(a) as (keyof Pose)[]) if (typeof a[k] === 'number' && typeof b[k] === 'number') out[k] = lerp(a[k] as number, b[k] as number, e);
  return out as unknown as Pose;
}
/**
 * Frames of each blow, by phase: which frames show the wind-up, the hit and the recovery.
 * The fight maps the blow's own timing onto these, so the in-betweens follow the real speed.
 */
export const PHASES = {
  attack: { startup: [0, 1, 2], active: [3, 4], recover: [5, 6] },
  heavy: { startup: [0, 1, 2, 3], active: [4, 5], recover: [6, 7] },
} as const;

/** Add in-betweens to a blow: ease in from the stance, a smear between wind-up and hit, ease out. */
function blow(stance: Pose, keys: Pose[]): Pose[] {
  if (keys.length === 4) {
    // Light: wind, strike, hold, recover.
    const [w, h, d, r] = keys;
    return [mix(stance, w, 0.55), w, smear(w, h), h, d, r, mix(r, stance, 0.5)];
  }
  // Heavy: wind A, wind B, strike, hold, recover.
  const [a, b, h, d, r] = keys;
  return [mix(stance, a, 0.55), a, b, smear(b, h), h, d, r, mix(r, stance, 0.5)];
}
/** The frame between wind-up and impact: most of the way there, stretched forward. */
function smear(a: Pose, b: Pose): Pose {
  const m = mix(a, b, 0.62);
  return { ...m, x: m.x + 1, lean: m.lean + 0.04, wind: Math.max(-1, m.wind - 0.5) };
}

/** Sample n frames along a chain of key poses (loop closes back on the first). */
function chain(keys: Pose[], n: number, loop: boolean): Pose[] {
  const segs = loop ? keys.length : keys.length - 1;
  return Array.from({ length: n }, (_, i) => {
    const f = loop ? (i / n) * segs : n === 1 ? 0 : (i / (n - 1)) * segs;
    const s = Math.min(segs - 1, Math.floor(f));
    return mix(keys[s], keys[(s + 1) % keys.length], f - s);
  });
}

export function longWeapon(s: FigSpec) {
  const w = s.weapon?.kind;
  return w === 'staff' || w === 'crook' || w === 'spear' || w === 'oar';
}

export function buildAnims(s: FigSpec, power: PowerStyle, moves?: { light: LightStyle; heavy: HeavyStyle }): Record<AnimName, Pose[]> {
  const pole = longWeapon(s);
  const sword = s.weapon?.kind === 'sword';
  const small = !pole && !sword && s.weapon && s.weapon.kind !== 'none' && s.weapon.kind !== 'sling';
  const k = (p: Key): Pose => ({ ...stance, ...p });
  // Fighting stance: knees soft, feet apart, guard up (or the weapon held ready).
  const stance: Pose = {
    ...REST,
    lean: 0.12,
    lF: 0.4,
    kF: 0.34,
    lB: -0.42,
    kB: 0.2,
    aF: pole ? 0.6 : sword ? 0.85 : small ? 0.65 : 0.5,
    eF: pole ? 0.95 : sword ? 1.15 : small ? 1.45 : 2.05,
    aB: 0.3,
    eB: 2.15,
    wpn: pole ? 2.55 : sword ? 2.35 : s.weapon?.kind === 'sling' ? 0.15 : 2.8,
    expr: 'focus',
  };
  if (s.weapon?.kind === 'sling') Object.assign(stance, { aF: 0.35, eF: 0.4 });
  // Shield bearers keep the shield low in front of the body.
  if (s.shield) Object.assign(stance, { aB: 0.55, eB: 1.1 });
  const anims = {} as Record<AnimName, Pose[]>;

  // Idle: breathing in a guarded bounce, the arms and weapon rising and settling a beat later.
  anims.idle = chain(
    [
      k({}),
      k({ y: -0.5, aF: stance.aF + 0.05, aB: stance.aB + 0.05, wpn: stance.wpn + 0.04, wind: 0.2 }),
      k({ y: -1, lean: 0.15, kF: 0.42, kB: 0.28, aF: stance.aF + 0.08, aB: stance.aB + 0.07, wpn: stance.wpn + 0.06, wind: 0.4 }),
      k({ y: -0.5, lean: 0.13, kF: 0.38, kB: 0.24, aF: stance.aF + 0.03, wpn: stance.wpn + 0.02, wind: 0.25 }),
    ],
    ANIM_DEFS.idle.frames,
    true,
  );
  // Walk: guarded steps.
  anims.walk = Array.from({ length: ANIM_DEFS.walk.frames }, (_, i) => {
    const ph = (i / ANIM_DEFS.walk.frames) * PI * 2;
    const sn = Math.sin(ph);
    const cs = Math.cos(ph);
    return k({ y: Math.abs(sn) > 0.7 ? -1 : 0, lF: 0.2 + 0.42 * sn, kF: 0.15 + 0.55 * Math.max(0, -cs), lB: -0.2 - 0.42 * sn, kB: 0.15 + 0.55 * Math.max(0, cs), wind: -0.3 });
  });
  // Run: leaning forward, long strides, arms pumping (the weapon stays in hand).
  anims.run = Array.from({ length: ANIM_DEFS.run.frames }, (_, i) => {
    const ph = (i / ANIM_DEFS.run.frames) * PI * 2;
    const sn = Math.sin(ph);
    const cs = Math.cos(ph);
    return k({
      lean: 0.38,
      y: Math.abs(sn) > 0.8 ? -2 : 0,
      lF: 0.95 * sn,
      kF: 0.25 + 1.5 * Math.max(0, -cs),
      lB: -0.95 * sn,
      kB: 0.25 + 1.5 * Math.max(0, cs),
      aF: pole || sword || small ? stance.aF + 0.2 : 0.4 - 0.9 * sn,
      eF: pole || sword || small ? stance.eF : 1.5,
      aB: 0.4 + 0.9 * sn,
      eB: 1.5,
      wind: -1,
      tilt: 0.1,
    });
  });
  anims.jump = [
    k({ lean: 0.3, kF: 1.1, kB: 1.0, lF: 0.7, lB: -0.1, aF: stance.aF - 0.3, aB: 0.2, wind: 0.3 }),
    k({ lean: 0.05, lF: 0.15, kF: 0.05, lB: -0.25, kB: 0.1, aF: pole ? 1.4 : 2.6, eF: pole ? 0.8 : 0.4, aB: 1.6, eB: 0.6, wind: -0.8, expr: 'shout' }),
    k({ lean: 0.15, lF: 1.25, kF: 2.0, lB: 0.4, kB: 1.8, aF: pole ? 1.0 : 1.4, eF: 1.4, aB: 1.0, eB: 1.6, wind: -1 }),
  ];
  anims.fall = [
    k({ lean: 0.0, lF: 0.6, kF: 0.6, lB: -0.2, kB: 0.4, aF: 1.6, eF: 0.4, aB: 1.9, eB: 0.4, wind: 1, expr: 'neutral' }),
    k({ lean: -0.05, lF: 0.55, kF: 0.5, lB: -0.25, kB: 0.35, aF: 1.75, eF: 0.3, aB: 2.0, eB: 0.3, wind: 0.8, expr: 'neutral' }),
  ];
  anims.land = [
    k({ lean: 0.45, lF: 0.9, kF: 1.7, lB: -0.2, kB: 1.4, aF: stance.aF - 0.2, aB: 0.3, eB: 1.2, y: 0, wind: 0.8 }),
    k({ lean: 0.3, lF: 0.6, kF: 1.0, lB: -0.35, kB: 0.8, wind: 0.4 }),
    k({}),
  ];

  // Light and heavy blows in each fighter's own style (see moves.ts).
  const mv = moves ?? { light: pole ? 'thrust' : sword ? 'slash' : 'jab', heavy: pole || sword ? 'overhead' : 'kick' };
  const armed = pole || sword || small;
  const L: Record<LightStyle, Pose[]> = {
    thrust: [
      k({ lean: 0.0, x: -1, aF: 0.2, eF: 1.4, wpn: 1.9 }),
      k({ lean: 0.35, x: 3, aF: 1.45, eF: 0.15, wpn: PI / 2, lF: 0.7, kF: 0.4 }),
      k({ lean: 0.35, x: 3, aF: 1.5, eF: 0.1, wpn: PI / 2, lF: 0.7, kF: 0.4 }),
      k({ x: 1, aF: 0.8, eF: 0.8, wpn: 2.2 }),
    ],
    slash: [
      k({ lean: 0.05, aF: 2.3, eF: 0.6, wpn: 3.4 }),
      k({ lean: 0.35, x: 2, aF: 1.4, eF: 0.1, wpn: 1.5 }),
      k({ lean: 0.38, x: 2, aF: 1.0, eF: 0.05, wpn: 0.9 }),
      k({ x: 1, aF: 0.9, eF: 0.8, wpn: 1.9 }),
    ],
    jab: [
      k({ lean: 0.02, aF: 0.85, eF: 2.0 }),
      k({ lean: 0.38, x: 3, aF: 1.57, eF: 0.0, hF: 'fist', lF: 0.6, kF: 0.3, lB: -0.6, kB: 0.05 }),
      k({ lean: 0.38, x: 3, aF: 1.55, eF: 0.05, lF: 0.6, kF: 0.3, lB: -0.6, kB: 0.05 }),
      k({ x: 1, aF: 1.2, eF: 1.2 }),
    ],
    // Open-palm strike: the hand pushes forward, the body follows.
    palm: [
      k({ lean: -0.05, aF: 0.7, eF: 2.2, aB: 0.6, eB: 1.9, hF: 'open' }),
      k({ lean: 0.32, x: 3, aF: 1.7, eF: 0.05, hF: 'open', aB: 0.2, eB: 1.6, lF: 0.55, kF: 0.25, lB: -0.55, kB: 0.1, wpn: armed ? 2.2 : stance.wpn }),
      k({ lean: 0.34, x: 3, aF: 1.72, eF: 0.0, hF: 'open', aB: 0.2, eB: 1.6, lF: 0.55, kF: 0.25, lB: -0.55, kB: 0.1 }),
      k({ x: 1, aF: 1.1, eF: 1.3, hF: 'open' }),
    ],
    // Claw swipe from high to low.
    claw: [
      k({ lean: -0.08, y: -1, aF: 2.7, eF: 0.8, hF: 'open', expr: 'shout' }),
      k({ lean: 0.4, x: 3, aF: 1.3, eF: 0.25, hF: 'open', lF: 0.6, kF: 0.35, lB: -0.55, kB: 0.1, wpn: armed ? 1.4 : stance.wpn }),
      k({ lean: 0.45, x: 3, aF: 0.55, eF: 0.35, hF: 'open', lF: 0.6, kF: 0.4, lB: -0.55, kB: 0.1, wpn: armed ? 0.6 : stance.wpn }),
      k({ x: 1, aF: 0.7, eF: 1.1 }),
    ],
  };
  const H: Record<HeavyStyle, Pose[]> = {
    overhead: [
      k({ lean: -0.2, x: -2, aF: 2.8, eF: 0.4, wpn: PI + 0.5, kF: 0.6, kB: 0.4, expr: 'shout', hF: armed ? 'grip' : 'fist', aB: armed ? 0.3 : 2.7, eB: armed ? 2.15 : 0.5 }),
      k({ lean: -0.25, x: -2, aF: 3.1, eF: 0.3, wpn: PI + 0.9, kF: 0.7, kB: 0.5, expr: 'shout', aB: armed ? 0.3 : 3.0, eB: armed ? 2.15 : 0.4 }),
      k({ lean: 0.5, x: 5, aF: 1.2, eF: 0.0, wpn: 1.25, lF: 0.9, kF: 0.7, lB: -0.7, kB: 0.1, expr: 'shout', aB: armed ? 0.5 : 1.2, eB: armed ? 1.6 : 0.1 }),
      k({ lean: 0.5, x: 5, aF: 1.1, eF: 0.0, wpn: 1.15, lF: 0.9, kF: 0.7, lB: -0.7, kB: 0.1, aB: armed ? 0.5 : 1.0, eB: armed ? 1.6 : 0.1 }),
      k({ x: 2, aF: 0.8, eF: 0.8, wpn: 2.0 }),
    ],
    kick: [
      k({ lean: -0.1, lF: 0.9, kF: 1.6, aF: 0.9, eF: 1.8, aB: 0.4, eB: 1.6 }),
      k({ lean: -0.3, x: 1, lF: 1.3, kF: 0.9, aF: 0.6, eF: 1.5, aB: 0.2, eB: 1.2, expr: 'shout' }),
      k({ lean: -0.4, x: 3, lF: 1.75, kF: 0.05, lB: -0.25, kB: 0.1, aF: 0.4, eF: 1.4, aB: -0.2, eB: 1.0, expr: 'shout' }),
      k({ lean: -0.4, x: 3, lF: 1.7, kF: 0.1, lB: -0.25, kB: 0.1, aF: 0.4, eF: 1.4, aB: -0.2, eB: 1.0 }),
      k({ x: 1, lF: 0.6, kF: 0.8 }),
    ],
    // Crouch, then rise with the fist (or weapon) driving upwards.
    uppercut: [
      k({ lean: 0.4, y: 3, kF: 1.1, kB: 0.9, lF: 0.7, aF: 0.25, eF: 2.3, hF: 'fist', wpn: 0.6 }),
      k({ lean: 0.5, y: 4, kF: 1.3, kB: 1.1, lF: 0.8, aF: 0.05, eF: 2.5, expr: 'shout', wpn: 0.4 }),
      k({ lean: -0.2, y: -3, x: 3, kF: 0.1, kB: 0.15, lF: 0.45, lB: -0.4, aF: 2.75, eF: 0.35, hF: 'fist', wpn: PI - 0.2, expr: 'shout' }),
      k({ lean: -0.22, y: -3, x: 3, kF: 0.1, kB: 0.15, lF: 0.45, lB: -0.4, aF: 2.85, eF: 0.25, wpn: PI - 0.1 }),
      k({ x: 1, aF: 1.4, eF: 1.0, wpn: 2.0 }),
    ],
    // Wide turning swing: wound back behind the body, then a flat arc.
    spin: [
      k({ lean: -0.15, x: -2, aF: -0.5, eF: 0.4, aB: 1.6, eB: 0.6, wpn: -0.6, tilt: 0.15, wind: 1 }),
      k({ lean: -0.05, x: -1, aF: -0.9, eF: 0.2, aB: 2.0, eB: 0.3, wpn: -1.0, tilt: 0.25, wind: 1, expr: 'shout' }),
      k({ lean: 0.42, x: 4, aF: 1.6, eF: 0.0, aB: -0.4, eB: 0.4, wpn: PI / 2 + 0.1, lF: 0.8, kF: 0.4, lB: -0.6, kB: 0.2, tilt: -0.1, wind: -1, expr: 'shout' }),
      k({ lean: 0.38, x: 4, aF: 0.6, eF: 0.15, aB: -0.6, eB: 0.4, wpn: 0.5, lF: 0.8, kF: 0.4, lB: -0.6, kB: 0.2, wind: -0.6 }),
      k({ x: 1, aF: 0.9, eF: 0.9, wpn: 2.0 }),
    ],
    // Deep lunge: a long step with the arm (or point) fully out.
    lunge: [
      k({ lean: 0.1, x: -3, kF: 0.9, kB: 0.7, aF: 0.3, eF: 1.6, wpn: 2.0, hF: 'fist' }),
      k({ lean: 0.65, x: 7, lF: 1.25, kF: 0.95, lB: -1.05, kB: 0.0, aF: 1.57, eF: 0.0, aB: -0.3, eB: 0.4, wpn: PI / 2, hF: armed ? 'grip' : 'open', expr: 'shout' }),
      k({ lean: 0.65, x: 7, lF: 1.25, kF: 0.95, lB: -1.05, kB: 0.0, aF: 1.6, eF: 0.0, aB: -0.3, eB: 0.4, wpn: PI / 2, hF: armed ? 'grip' : 'open' }),
      k({ lean: 0.4, x: 4, lF: 0.9, kF: 0.8, lB: -0.8, kB: 0.1, aF: 1.2, eF: 0.4, wpn: 1.8 }),
      k({ x: 1 }),
    ],
    // Low leg sweep.
    sweep: [
      k({ lean: 0.5, y: 5, kF: 1.6, kB: 1.5, lF: 0.9, lB: -0.3, aF: 0.6, eF: 1.4, aB: 0.9, eB: 1.2 }),
      k({ lean: 0.55, y: 8, lF: 1.45, kF: 0.05, lB: -0.15, kB: 2.0, aF: 0.3, eF: 1.0, aB: 1.3, eB: 0.6, wpn: 0.4, expr: 'shout' }),
      k({ lean: 0.55, y: 8, lF: 1.5, kF: 0.05, lB: -0.15, kB: 2.0, aF: 0.2, eF: 1.0, aB: 1.3, eB: 0.6, wpn: 0.3 }),
      k({ lean: 0.4, y: 4, kF: 1.2, kB: 1.1, lF: 0.8 }),
      k({ x: 0 }),
    ],
    // Two-handed shove (or a shield bash).
    shove: [
      k({ lean: -0.15, x: -2, aF: 0.45, eF: 2.3, aB: 0.5, eB: 2.2, hF: 'open', hB: 'open', kF: 0.5, kB: 0.4 }),
      k({ lean: -0.2, x: -3, aF: 0.35, eF: 2.5, aB: 0.4, eB: 2.4, hF: 'open', hB: 'open', kF: 0.6, kB: 0.5, expr: 'shout' }),
      k({ lean: 0.5, x: 5, aF: 1.5, eF: 0.1, aB: 1.45, eB: 0.15, hF: 'open', hB: 'open', lF: 0.85, kF: 0.4, lB: -0.7, kB: 0.05, wpn: 1.6, expr: 'shout' }),
      k({ lean: 0.5, x: 5, aF: 1.52, eF: 0.05, aB: 1.48, eB: 0.1, hF: 'open', hB: 'open', lF: 0.85, kF: 0.4, lB: -0.7, kB: 0.05, wpn: 1.6 }),
      k({ x: 1 }),
    ],
  };
  anims.attack = blow(stance, L[mv.light]);
  anims.heavy = blow(stance, H[mv.heavy]);

  anims.power = powerAnim(power, k, stance, pole, s);

  anims.block = [
    pole ? k({ lean: -0.05, aF: 1.15, eF: 0.5, wpn: PI - 0.15, kF: 0.6, kB: 0.4, expr: 'focus' }) : k({ lean: -0.05, aF: 1.35, eF: 1.85, aB: 1.1, eB: 2.0, kF: 0.6, kB: 0.4, hF: 'open', tilt: -0.15 }),
    pole ? k({ lean: -0.12, x: -1, aF: 1.1, eF: 0.55, wpn: PI - 0.2, kF: 0.7, kB: 0.45 }) : k({ lean: -0.12, x: -1, aF: 1.3, eF: 1.9, aB: 1.05, eB: 2.05, kF: 0.7, kB: 0.45, hF: 'open', tilt: -0.2 }),
  ];
  {
    const d0 = k({ lean: 0.2, lF: 0.6, kF: 1.2, lB: -0.6, kB: 0.6, x: 1 });
    const d1 = k({ lean: 0.35, lF: 0.9, kF: 1.6, lB: -0.4, kB: 1.4, x: -2, wind: 1 });
    const d2 = k({ lean: 0.25, lF: 0.6, kF: 1.0, lB: -0.6, kB: 0.6, x: -1 });
    anims.dodge = [d0, d1, mix(d1, d2, 0.5), d2];
    // Hurt: the snap back on impact, the head thrown, then recovering the guard.
    const h0 = k({ lean: -0.35, tilt: -0.35, x: -2, aF: -0.2, eF: 0.8, aB: -0.6, eB: 0.6, kF: 0.6, expr: 'hurt', hF: 'open', hB: 'open', wind: 1 });
    const h1 = k({ lean: -0.45, tilt: -0.4, x: -3, aF: -0.45, eF: 0.6, aB: -0.8, eB: 0.4, kF: 0.7, kB: 0.4, expr: 'hurt', hF: 'open', hB: 'open', wind: 0.8 });
    const h2 = k({ lean: -0.1, x: -1, kF: 0.5, expr: 'hurt' });
    anims.hurt = [h0, h1, mix(h1, h2, 0.5), h2];
  }
  anims.death = [
    k({ lean: -0.45, tilt: -0.4, x: -2, aF: -0.4, eF: 0.6, aB: -0.8, eB: 0.4, expr: 'hurt', hF: 'open', hB: 'open' }),
    k({ lean: -0.3, tilt: -0.3, x: -4, lF: 0.6, kF: 1.2, lB: -0.1, kB: 1.0, aF: 0.3, eF: 0.5, aB: 0.1, eB: 0.4, expr: 'hurt', hF: 'open', hB: 'open' }),
    k({ rot: -0.6, x: -6, lean: -0.2, lF: 0.8, kF: 1.0, lB: 0.1, kB: 0.8, aF: 1.4, eF: 0.4, aB: 1.6, eB: 0.4, expr: 'hurt', hF: 'open', hB: 'open', wind: 1 }),
    k({ rot: -1.2, x: -8, lean: 0, lF: 0.5, kF: 0.6, lB: 0.2, kB: 0.4, aF: 2.0, eF: 0.3, aB: 2.2, eB: 0.3, expr: 'closed', hF: 'open', hB: 'open', wind: 0.6 }),
    k({ rot: -1.57, x: -9, lean: 0, lF: 0.35, kF: 0.3, lB: 0.15, kB: 0.2, aF: 2.4, eF: 0.2, aB: 2.6, eB: 0.2, expr: 'closed', hF: 'open', hB: 'open' }),
    k({ rot: -1.57, x: -9, lean: 0, lF: 0.3, kF: 0.25, lB: 0.1, kB: 0.15, aF: 2.5, eF: 0.15, aB: 2.7, eB: 0.15, expr: 'closed', hF: 'open', hB: 'open' }),
  ];
  anims.win = chain(
    [
      k({ lean: -0.05, lF: 0.2, kF: 0.05, lB: -0.25, kB: 0.05, aF: 2.85, eF: 0.25, wpn: PI, aB: 0.5, eB: 1.6, expr: 'happy' }),
      k({ lean: -0.08, y: -2, lF: 0.2, kF: 0.05, lB: -0.25, kB: 0.05, aF: 2.95, eF: 0.15, wpn: PI + 0.1, aB: 0.55, eB: 1.7, expr: 'shout' }),
    ],
    4,
    true,
  );
  return anims;
}

function powerAnim(style: PowerStyle, k: (p: Key) => Pose, stance: Pose, pole: boolean, s: FigSpec): Pose[] {
  switch (style) {
    case 'throw':
      // Wind up behind, then hurl forward (spear, net, orb of shadow).
      return chain(
        [
          k({}),
          k({ lean: -0.25, x: -2, aF: -0.9, eF: 1.1, wpn: PI + 1.0, aB: 1.3, eB: 0.4, hB: 'open', kB: 0.6, expr: 'focus' }),
          k({ lean: -0.3, x: -2, aF: -1.1, eF: 1.3, wpn: PI + 1.2, aB: 1.4, eB: 0.3, hB: 'open', kB: 0.7, expr: 'shout' }),
          k({ lean: 0.45, x: 4, aF: 1.45, eF: 0.0, wpn: PI / 2, hF: pole ? 'grip' : 'open', aB: -0.4, eB: 0.6, lF: 0.8, kF: 0.6, lB: -0.7, expr: 'shout' }),
          k({ lean: 0.45, x: 4, aF: 1.35, eF: 0.05, wpn: 1.4, hF: pole ? 'grip' : 'open', aB: -0.4, eB: 0.6, lF: 0.8, kF: 0.6, lB: -0.7 }),
          k({}),
        ],
        8,
        false,
      );
    case 'sling':
      // The sling whirls over the head, then lets the stone fly.
      return [
        k({ aF: 2.2, eF: 0.3, wpn: 2.6, lean: 0, expr: 'focus' }),
        k({ aF: 2.9, eF: 0.2, wpn: 3.4, lean: -0.05 }),
        k({ aF: 3.5, eF: 0.15, wpn: 4.2, lean: -0.1 }),
        k({ aF: 2.4, eF: 0.2, wpn: 2.0, lean: 0 }),
        k({ aF: 2.9, eF: 0.15, wpn: 3.6, lean: -0.1, expr: 'shout' }),
        k({ aF: 1.5, eF: 0.0, wpn: 1.5, lean: 0.4, x: 3, lF: 0.8, kF: 0.5, lB: -0.7, expr: 'shout' }),
        k({ aF: 1.2, eF: 0.05, wpn: 0.9, lean: 0.4, x: 3, lF: 0.8, kF: 0.5, lB: -0.7 }),
        k({}),
      ];
    case 'slam':
      // Raise the staff (or both hands) high, then strike the ground.
      return chain(
        [
          k({}),
          k({ lean: -0.15, aF: 2.9, eF: 0.2, wpn: PI, aB: 2.6, eB: 0.4, hB: 'open', kF: 0.5, kB: 0.4, expr: 'shout', wind: 0.6 }),
          k({ lean: -0.2, y: -1, aF: 3.0, eF: 0.1, wpn: PI + 0.1, aB: 2.7, eB: 0.3, hB: 'open', expr: 'shout', wind: 0.8 }),
          k({ lean: 0.55, x: 3, aF: 1.3, eF: 0.1, wpn: 0.4, aB: 1.2, eB: 0.4, hB: 'open', lF: 0.9, kF: 1.2, lB: -0.5, kB: 1.0, expr: 'shout', wind: -0.8 }),
          k({ lean: 0.5, x: 3, aF: 1.25, eF: 0.1, wpn: 0.35, aB: 1.15, eB: 0.4, hB: 'open', lF: 0.9, kF: 1.2, lB: -0.5, kB: 1.0, wind: -0.6 }),
          k({}),
        ],
        8,
        false,
      );
    case 'raise':
      // Arms to the sky, calling down fire or light.
      return chain(
        [
          k({}),
          k({ lean: 0, aF: 1.6, eF: 0.8, aB: 1.5, eB: 0.8, hF: 'open', hB: 'open', expr: 'closed', wpn: 2.6 }),
          k({ lean: -0.12, y: -1, aF: 2.75, eF: 0.15, aB: 2.6, eB: 0.2, hF: 'open', hB: 'open', expr: 'shout', wpn: PI, wind: 0.8, tilt: -0.2 }),
          k({ lean: -0.14, y: -2, aF: 2.85, eF: 0.1, aB: 2.7, eB: 0.15, hF: 'open', hB: 'open', expr: 'shout', wpn: PI, wind: 1, tilt: -0.25 }),
          k({ lean: -0.12, y: -1, aF: 2.8, eF: 0.15, aB: 2.65, eB: 0.2, hF: 'open', hB: 'open', expr: 'shout', wpn: PI, wind: 0.8, tilt: -0.2 }),
          k({}),
        ],
        8,
        false,
      );
    case 'stomp':
      // Gather, rise and smash the ground: the floor shakes.
      return chain(
        [
          k({}),
          k({ lean: 0.2, lF: 0.8, kF: 1.4, lB: -0.4, kB: 1.1, aF: 0.4, eF: 1.8, aB: 0.3, eB: 1.8, expr: 'focus' }),
          k({ lean: -0.1, y: -3, lF: 0.3, kF: 0.2, lB: -0.3, kB: 0.2, aF: 2.8, eF: 0.4, aB: 2.7, eB: 0.4, expr: 'shout', wind: 0.6 }),
          k({ lean: 0.7, x: 3, lF: 1.0, kF: 1.7, lB: -0.4, kB: 1.4, aF: 0.9, eF: 0.1, aB: 0.7, eB: 0.2, expr: 'shout', wind: -0.6 }),
          k({ lean: 0.65, x: 3, lF: 1.0, kF: 1.7, lB: -0.4, kB: 1.4, aF: 0.85, eF: 0.15, aB: 0.65, eB: 0.2, wind: -0.4 }),
          k({}),
        ],
        8,
        false,
      );
    case 'dash':
      // Charge forward like a streak.
      return chain(
        [
          k({}),
          k({ lean: 0.2, lF: 0.8, kF: 1.3, lB: -0.4, kB: 1.0, aF: pole ? 0.9 : 0.6, eF: pole ? 0.6 : 1.8, wpn: 1.8, expr: 'focus' }),
          k({ lean: 0.75, x: 6, lF: 1.2, kF: 0.6, lB: -1.1, kB: 0.2, aF: 1.5, eF: 0.05, wpn: PI / 2, hF: pole ? 'grip' : 'fist', aB: -0.6, eB: 0.5, expr: 'shout', wind: -1 }),
          k({ lean: 0.75, x: 7, lF: 1.25, kF: 0.6, lB: -1.15, kB: 0.2, aF: 1.55, eF: 0.0, wpn: PI / 2, aB: -0.7, eB: 0.5, expr: 'shout', wind: -1 }),
          k({ lean: 0.4, x: 3, lF: 0.7, kF: 0.8, lB: -0.6, kB: 0.5 }),
          k({}),
        ],
        8,
        false,
      );
    case 'pray':
      // Kneel and pray: protected from harm.
      return chain(
        [
          k({}),
          k({ lean: 0.1, lF: 0.9, kF: 1.6, lB: -0.2, kB: 1.4, aF: 0.9, eF: 2.0, aB: 0.9, eB: 2.0, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.15 }),
          k({ lean: 0.05, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 0.95, eF: 2.2, aB: 0.95, eB: 2.2, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.25, wpn: 2.8 }),
          k({ lean: 0.02, y: 0, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.0, eF: 2.25, aB: 1.0, eB: 2.25, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.3, wpn: 2.8 }),
          k({ lean: 0.05, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 0.95, eF: 2.2, aB: 0.95, eB: 2.2, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.25, wpn: 2.8 }),
          k({}),
        ],
        8,
        false,
      );
    case 'flash':
      // Lift the torch (or the hands) high: a blinding light.
      return chain(
        [
          k({}),
          k({ lean: 0.1, aF: 1.2, eF: 1.4, aB: 0.9, eB: 1.6, expr: 'focus', kF: 0.6, kB: 0.5, wpn: 2.6 }),
          k({ lean: -0.15, y: -2, aF: 2.95, eF: 0.1, wpn: PI, aB: s.weapon?.kind === 'torch' || s.weapon?.kind === 'sword' ? 1.5 : 2.7, eB: 0.3, hF: s.weapon && s.weapon.kind !== 'none' ? 'grip' : 'open', hB: 'open', expr: 'shout', wind: 1 }),
          k({ lean: -0.15, y: -2, aF: 3.0, eF: 0.05, wpn: PI, aB: s.weapon?.kind === 'torch' || s.weapon?.kind === 'sword' ? 1.6 : 2.75, eB: 0.25, hF: s.weapon && s.weapon.kind !== 'none' ? 'grip' : 'open', hB: 'open', expr: 'shout', wind: 1 }),
          k({ lean: -0.1, y: -1, aF: 2.8, eF: 0.15, wpn: PI, aB: 2.0, eB: 0.4, hB: 'open', expr: 'shout', wind: 0.6 }),
          k({}),
        ],
        8,
        false,
      );
  }
  return [stance];
}
