/**
 * Animations of the Arena fighters: key poses per move, eased into the frames of each strip.
 * Fighters with a long weapon (staff, spear, oar, crook) hold and swing it; the others fight
 * with their fists. The power animation follows the kind of power each fighter already has.
 */
import type { HeavyStyle, LightStyle } from '../moves';
import { REST, type FigSpec, type Pose } from './figure';
import { techniques } from './techniques';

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
  jump: { frames: 6, fps: 12, loop: false },
  fall: { frames: 2, fps: 8, loop: true },
  land: { frames: 4, fps: 16, loop: false },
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

/**
 * Animations that only the 3D sheets have (see hd.ts): the second light blow of everyone and, for
 * their kits (kits.ts), two combo finishers, two techniques and the supreme; `hurt2` is a blow to the
 * body, folded over it.
 * The rest answers the blows (see `react` in engine.ts): `hurtl` the legs buckle, `stagger` thrown
 * off balance, `airhit` hit in the air, `dizzy` reeling, `sweep` the feet taken away, `fallf` a fall
 * on the face, `getup` from the floor to the stance. `air` is the blow of a leap.
 * `like` is the row of the pixel sheets that stands in while the 3D ones load.
 */
export type ExtraName = 'attack2' | 'fin1' | 'fin2' | 'skillf' | 'skilld' | 'ult' | 'hurt2' | 'air' | 'hurtl' | 'stagger' | 'airhit' | 'dizzy' | 'sweep' | 'fallf' | 'getup';
export type AnyAnim = AnimName | ExtraName;
export const EXTRA_DEFS: Record<ExtraName, AnimDef & { like: AnimName }> = {
  attack2: { frames: 7, fps: 24, loop: false, like: 'attack' },
  fin1: { frames: 8, fps: 18, loop: false, like: 'heavy' },
  fin2: { frames: 8, fps: 18, loop: false, like: 'heavy' },
  skillf: { frames: 8, fps: 14, loop: false, like: 'power' },
  skilld: { frames: 8, fps: 14, loop: false, like: 'power' },
  ult: { frames: 10, fps: 10, loop: false, like: 'power' },
  hurt2: { frames: 4, fps: 14, loop: false, like: 'hurt' },
  air: { frames: 3, fps: 16, loop: false, like: 'heavy' },
  hurtl: { frames: 3, fps: 12, loop: false, like: 'hurt' },
  stagger: { frames: 4, fps: 10, loop: false, like: 'hurt' },
  airhit: { frames: 2, fps: 8, loop: false, like: 'death' },
  dizzy: { frames: 4, fps: 5, loop: true, like: 'hurt' },
  sweep: { frames: 3, fps: 12, loop: false, like: 'death' },
  fallf: { frames: 3, fps: 12, loop: false, like: 'death' },
  getup: { frames: 4, fps: 10, loop: false, like: 'land' },
};
export const animDef = (a: AnyAnim): AnimDef => (a in ANIM_DEFS ? ANIM_DEFS[a as AnimName] : EXTRA_DEFS[a as ExtraName]);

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
  attack2: { startup: [0, 1, 2], active: [3, 4], recover: [5, 6] },
  fin1: { startup: [0, 1, 2, 3], active: [4, 5], recover: [6, 7] },
  fin2: { startup: [0, 1, 2, 3], active: [4, 5], recover: [6, 7] },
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

export function buildAnims(s: FigSpec, power: PowerStyle, moves?: { light: LightStyle; heavy: HeavyStyle }, id = ''): Record<AnimName, Pose[]> & Partial<Record<ExtraName, Pose[]>> {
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
  const anims = {} as Record<AnimName, Pose[]> & Partial<Record<ExtraName, Pose[]>>;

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
  // The leap, as a body does it: folds with the arms behind, drives up, gathers the knees at the top,
  // looks for the floor with the feet and gives way on it. The guard never opens for long.
  const armed0 = pole || sword || small;
  const robe = s.skirt === 'robe' ? 0.82 : 1;
  /** Arms of each moment: who carries a weapon moves it around its own guard. */
  const arms = (f: number, ef: number, b: number, eb: number, w = 0): Key => ({
    aF: armed0 ? stance.aF + (f - 0.6) * 0.5 : f,
    eF: armed0 ? stance.eF + (ef - 1.7) * 0.3 : ef,
    wpn: stance.wpn + w,
    aB: s.shield ? stance.aB + (b - 0.5) * 0.5 : b,
    eB: s.shield ? stance.eB + (eb - 1.7) * 0.3 : eb,
  });
  anims.jump = [
    k({ lean: 0.42, lF: 0.9, kF: 1.5, lB: -0.12, kB: 1.3, ...arms(-0.35, 1.0, -0.55, 1.0, -0.3), tilt: 0.1, wind: 0.1 }),
    k({ lean: 0.24, lF: 0.34, kF: 0.36, lB: -0.48, kB: 0.3, ...arms(0.75, 1.6, 0.5, 1.5, 0.05), tilt: -0.12, wind: -0.2 }),
    k({ lean: 0.1, lF: 0.42, kF: 0.6, lB: -0.5, kB: 0.5, ...arms(1.05, 1.75, 0.75, 1.75, 0.2), tilt: -0.16, wind: -0.8 }),
    k({ lean: 0.14, lF: 0.98 * robe, kF: 1.4 * robe, lB: -0.18, kB: 1.05 * robe, ...arms(0.9, 1.9, 0.65, 1.9, 0.15), tilt: -0.06, wind: -1 }),
    k({ lean: 0.26, lF: 1.25 * robe, kF: 1.95 * robe, lB: 0.42 * robe, kB: 1.75 * robe, ...arms(0.62, 1.85, 0.45, 1.95), tilt: 0.04, wind: -0.5 }),
    k({ lean: 0.2, lF: 1.12 * robe, kF: 1.55 * robe, lB: 0.12, kB: 1.45 * robe, ...arms(0.7, 1.6, 0.3, 1.7, -0.05), tilt: 0.08, wind: -0.35 }),
  ];
  anims.fall = [
    k({ lean: 0.12, lF: 0.84, kF: 0.95, lB: -0.14, kB: 0.95, ...arms(0.95, 1.25, 0.2, 1.35, 0.05), tilt: 0.12, wind: -0.5 }),
    k({ lean: 0.08, lF: 0.52, kF: 0.4, lB: -0.28, kB: 0.42, ...arms(1.1, 1.05, 0.5, 1.15, 0.12), tilt: 0.16, wind: -0.7 }),
  ];
  anims.land = [
    k({ lean: 0.26, lF: 0.62, kF: 0.85, lB: -0.3, kB: 0.75, ...arms(0.75, 1.1, 0.35, 1.3, 0.05), tilt: 0.14, wind: -0.4 }),
    k({ lean: 0.5, lF: 0.98, kF: 1.8, lB: -0.2, kB: 1.5, ...arms(0.05, 1.05, 0.0, 1.3, -0.28), tilt: 0.06, wind: 0.12 }),
    k({ lean: 0.34, lF: 0.72, kF: 1.15, lB: -0.34, kB: 0.9, ...arms(0.3, 1.6, 0.2, 1.8, -0.1), wind: 0.1 }),
    k({ lean: 0.17, lF: 0.46, kF: 0.48, lB: -0.41, kB: 0.32, ...arms(0.48, 1.95, 0.3, 2.1, -0.03) }),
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

  // Second light blow: the other arm (or the back swing of the weapon), so a string never repeats.
  anims.attack2 = blow(
    stance,
    pole || sword || small
      ? [
          k({ lean: 0.1, aF: 0.3, eF: 0.9, wpn: 0.5, x: 0 }),
          k({ lean: 0.3, x: 3, aF: 1.5, eF: 0.35, wpn: 2.3, lF: 0.65, kF: 0.4, lB: -0.55, expr: 'shout' }),
          k({ lean: 0.28, x: 3, aF: 1.75, eF: 0.3, wpn: 2.75, lF: 0.65, kF: 0.4, lB: -0.55 }),
          k({ x: 1, aF: 1.1, eF: 0.8, wpn: 2.7 }),
        ]
      : mv.light === 'claw'
        ? [
            k({ lean: 0.1, aB: 2.4, eB: 0.9, hB: 'open', aF: 0.4, eF: 1.8 }),
            k({ lean: 0.42, x: 4, aB: 1.35, eB: 0.2, hB: 'open', aF: 0.2, eF: 1.7, lF: 0.7, kF: 0.4, lB: -0.6, expr: 'shout' }),
            k({ lean: 0.45, x: 4, aB: 0.7, eB: 0.3, hB: 'open', aF: 0.2, eF: 1.7, lF: 0.7, kF: 0.4, lB: -0.6 }),
            k({ x: 1 }),
          ]
        : [
            k({ lean: 0.08, aB: 0.6, eB: 2.2, aF: 0.6, eF: 2.0 }),
            k({ lean: 0.36, x: 4, aB: 1.57, eB: 0.02, hB: mv.light === 'palm' ? 'open' : 'fist', aF: 0.45, eF: 2.1, lF: 0.7, kF: 0.45, lB: -0.6, kB: 0.05, expr: 'shout' }),
            k({ lean: 0.38, x: 4, aB: 1.55, eB: 0.05, hB: mv.light === 'palm' ? 'open' : 'fist', aF: 0.45, eF: 2.1, lF: 0.7, kF: 0.45, lB: -0.6, kB: 0.05 }),
            k({ x: 1, aB: 0.9, eB: 1.6 }),
          ],
  );
  const b0 = k({ lean: 0.6, tilt: 0.35, x: -3, aF: 0.9, eF: 0.8, aB: 0.8, eB: 0.8, kF: 0.8, kB: 0.6, expr: 'hurt', hF: 'open', hB: 'open', wind: -1 });
  const b1 = k({ lean: 0.72, tilt: 0.45, x: -5, aF: 0.6, eF: 1.7, aB: 0.5, eB: 1.7, kF: 1.0, kB: 0.8, expr: 'hurt', hF: 'open', hB: 'open', wind: -0.6 });
  const b2 = k({ lean: 0.35, tilt: 0.1, x: -2, kF: 0.7, kB: 0.4, expr: 'hurt' });
  anims.hurt2 = [b0, b1, mix(b1, b2, 0.5), b2];
  Object.assign(anims, reactions(k));
  Object.assign(anims, KIT_ANIMS[id]?.(k, H) ?? techniques(id, { k, robe: s.skirt === 'robe', H, blow, chain }) ?? {});
  return anims;
}

type K = (p: Key) => Pose;
/** How the body answers a blow by where and how hard it lands, how it falls and how it gets up. */
function reactions(k: K): Partial<Record<ExtraName, Pose[]>> {
  const h = (p: Key) => k({ expr: 'hurt', hF: 'open', hB: 'open', ...p });
  return {
    // A flying kick, leg out in front and a little down.
    air: [
      k({ lean: 0.1, lF: 1.3, kF: 1.9, lB: 0.1, kB: 1.5, aB: 1.0, eB: 1.6, wind: 0.5 }),
      k({ lean: -0.3, x: 4, lF: 1.22, kF: 0.06, lB: 0.3, kB: 1.95, aB: -0.5, eB: 0.9, expr: 'shout', wind: -1 }),
      k({ lean: -0.1, x: 2, lF: 0.95, kF: 0.9, lB: 0.05, kB: 1.3, aB: 0.1, eB: 1.2, wind: -0.5 }),
    ],
    hurtl: [
      h({ lean: 0.4, tilt: 0.25, x: -1, lF: -0.1, kF: 0.75, lB: -0.4, kB: 0.55, aF: 1.1, eF: 0.6, aB: 1.3, eB: 0.6, wind: -0.8 }),
      h({ lean: 0.6, tilt: 0.3, x: -2, lF: 0.75, kF: 1.6, lB: -0.15, kB: 1.45, aF: 0.8, eF: 0.5, aB: 0.4, eB: 0.8, wind: -0.3 }),
      h({ lean: 0.35, lF: 0.6, kF: 1.0, lB: -0.35, kB: 0.85, aB: 0.35, eB: 1.4 }),
    ],
    stagger: [
      h({ lean: -0.55, tilt: -0.55, x: -3, lF: 0.75, kF: 0.12, lB: -0.15, kB: 0.6, aF: 0.95, eF: 0.3, aB: 1.35, eB: 0.3, wind: 1 }),
      h({ lean: -0.4, tilt: -0.3, x: -4, lF: 0.95, kF: 0.4, lB: -0.5, kB: 0.55, aF: 1.5, eF: 0.5, aB: -0.9, eB: 0.5, wind: 0.8 }),
      h({ lean: 0.08, tilt: 0.1, x: -4, lF: 0.1, kF: 0.75, lB: -0.8, kB: 0.3, aF: 1.15, eF: 0.8, aB: -0.4, eB: 0.8, wind: 0.2 }),
      h({ lean: 0.38, tilt: 0.1, x: -2, lF: 0.6, kF: 0.85, lB: -0.55, kB: 0.6, aF: 0.6, eF: 1.1, aB: 0.2, eB: 1.2, wind: -0.3 }),
    ],
    airhit: [
      h({ lean: 0.8, tilt: 0.4, lF: 1.15, kF: 0.25, lB: 0.9, kB: 0.35, aF: 1.6, eF: 0.15, aB: 1.4, eB: 0.25, wind: -1 }),
      h({ lean: -0.55, tilt: -0.5, lF: 0.9, kF: 0.8, lB: 0.2, kB: 1.05, aF: 1.9, eF: 0.3, aB: 2.3, eB: 0.4, wind: 1 }),
    ],
    dizzy: chain(
      [
        h({ lean: 0.28, tilt: 0.4, x: 1, aF: 0.3, eF: 0.45, aB: 0.05, eB: 0.5, lF: 0.45, kF: 0.75, lB: -0.4, kB: 0.55 }),
        h({ lean: 0.08, tilt: 0.05, aF: 0.15, eF: 0.4, aB: -0.1, eB: 0.4, lF: 0.4, kF: 0.6, lB: -0.42, kB: 0.5 }),
        h({ lean: -0.16, tilt: -0.35, x: -2, aF: 0.0, eF: 0.5, aB: -0.2, eB: 0.6, lF: 0.5, kF: 0.6, lB: -0.35, kB: 0.7 }),
        h({ lean: 0.1, tilt: 0.1, aF: 0.2, eF: 0.5, aB: 0, eB: 0.5, lF: 0.42, kF: 0.7, lB: -0.4, kB: 0.6 }),
      ],
      4,
      true,
    ),
    sweep: [
      h({ rot: -0.4, x: -2, lean: 0.15, lF: 1.15, kF: 0.25, lB: 0.75, kB: 0.45, aF: 1.7, eF: 0.3, aB: 2.1, eB: 0.3, wind: 1 }),
      h({ rot: -0.95, x: -4, lean: 0.35, lF: 1.3, kF: 0.5, lB: 0.9, kB: 0.6, aF: 0.7, eF: 0.3, aB: -0.6, eB: 0.3, wind: 1 }),
      h({ rot: -1.3, x: -6, lean: 0.5, lF: 1.0, kF: 0.9, lB: 0.55, kB: 1.0, aF: -0.3, eF: 0.3, aB: -0.9, eB: 0.3, wind: 0.6 }),
    ],
    fallf: [
      h({ rot: 0.45, x: 3, lean: 0.35, lF: 0.1, kF: 0.8, lB: -0.35, kB: 0.5, aF: 1.9, eF: 0.3, aB: 2.2, eB: 0.4, wind: 1 }),
      h({ rot: 1.05, x: 6, lean: 0.15, lF: 0.05, kF: 0.7, lB: -0.2, kB: 0.8, aF: 2.0, eF: 0.5, aB: 2.2, eB: 0.6, wind: 1 }),
      h({ rot: 1.53, x: 9, lean: 0, lF: 0.05, kF: 0.12, lB: -0.05, kB: 0.2, aF: 2.3, eF: 0.9, aB: 2.6, eB: 1.0, expr: 'closed' }),
    ],
    getup: [
      h({ rot: -1.0, x: -7, lean: 0.8, tilt: 0.2, lF: 0.9, kF: 1.35, lB: 0.6, kB: 1.1, aF: -0.55, eF: 0.15, aB: -0.95, eB: 0.1 }),
      h({ lean: 1.0, tilt: -0.2, x: -4, lF: 1.45, kF: 2.2, lB: -0.35, kB: 1.75, aF: 0.35, eF: 0.15, aB: 0.0, eB: 0.2 }),
      k({ lean: 0.72, x: -2, lF: 1.15, kF: 1.75, lB: -0.3, kB: 1.45, aF: 0.6, eF: 0.7, aB: 0.2, eB: 0.8, expr: 'focus' }),
      k({ lean: 0.38, x: -1, lF: 0.7, kF: 1.05, lB: -0.35, kB: 0.85, aB: 0.3, eB: 1.6 }),
    ],
  };
}

/**
 * Extra animations of each hero with a kit (kits.ts): two finishers, two techniques and the
 * supreme, which has a wind-up (0-3), the held power (4-6) and the finish (7-9).
 */
const KIT_ANIMS: Record<string, (k: K, H: Record<HeavyStyle, Pose[]>) => Partial<Record<ExtraName, Pose[]>>> = {
  davi: (k) => ({
    // The sling whirled flat like a whip; then a leaping kick.
    fin1: blow(k({}), [
      k({ lean: -0.1, aF: -0.7, eF: 0.3, wpn: -0.9, aB: 1.3, eB: 0.6 }),
      k({ lean: -0.15, x: -1, aF: -1.1, eF: 0.1, wpn: -1.6, aB: 1.7, eB: 0.4, expr: 'shout', wind: 0.6 }),
      k({ lean: 0.4, x: 5, aF: 1.6, eF: 0, wpn: 1.65, lF: 0.9, kF: 0.6, lB: -0.7, aB: -0.5, eB: 0.6, expr: 'shout', wind: -0.8 }),
      k({ lean: 0.42, x: 5, aF: 2.2, eF: 0.1, wpn: 2.6, lF: 0.9, kF: 0.6, lB: -0.7, aB: -0.6, eB: 0.6, wind: -0.6 }),
      k({ x: 2, aF: 1.0, eF: 0.6, wpn: 1.0 }),
    ]),
    fin2: blow(k({}), [
      k({ lean: 0.35, lF: 0.8, kF: 1.5, lB: -0.3, kB: 1.2, aF: -0.4, eF: 0.6, aB: -0.6, eB: 0.6 }),
      k({ lean: 0.1, y: 6, x: 2, lF: 1.3, kF: 1.9, lB: 0.2, kB: 1.4, aF: 1.5, eF: 0.9, aB: 1.2, eB: 0.8, expr: 'shout', wind: -0.6 }),
      k({ lean: -0.45, y: 11, x: 7, lF: 1.8, kF: 0.02, lB: 0.5, kB: 1.9, aF: 0.2, eF: 0.9, aB: -0.7, eB: 0.7, expr: 'shout', wind: -1 }),
      k({ lean: -0.4, y: 9, x: 8, lF: 1.75, kF: 0.05, lB: 0.4, kB: 1.8, aF: 0.1, eF: 0.9, aB: -0.8, eB: 0.7, wind: -1 }),
      k({ x: 4, lF: 0.8, kF: 1.2, kB: 0.8, lean: 0.3 }),
    ]),
    // Low side-arm throw that skims the floor.
    skillf: chain([k({}), k({ lean: 0.35, y: 2, kF: 1.1, kB: 0.9, lF: 0.8, aF: -0.9, eF: 0.4, wpn: -1.4, aB: 1.2, eB: 0.5 }), k({ lean: 0.3, y: 3, kF: 1.3, kB: 1.0, lF: 0.9, aF: -1.3, eF: 0.2, wpn: -2.0, aB: 1.4, eB: 0.4, expr: 'shout' }), k({ lean: 0.6, y: 4, x: 4, kF: 1.3, kB: 0.6, lF: 1.1, lB: -0.8, aF: 1.1, eF: 0, wpn: 1.2, aB: -0.6, eB: 0.6, expr: 'shout' }), k({ lean: 0.55, y: 3, x: 4, kF: 1.2, lF: 1.0, lB: -0.8, aF: 1.5, eF: 0.1, wpn: 1.8 }), k({})], 8, false),
    // Springs back and slings in the air.
    skilld: chain([k({ kF: 1.0, kB: 0.9, lF: 0.7 }), k({ lean: -0.3, y: 8, lF: 1.0, kF: 1.4, lB: 0.3, kB: 1.5, aF: 2.6, eF: 0.4, wpn: 3.4, aB: 1.5, eB: 0.4, wind: 0.8 }), k({ lean: -0.35, y: 12, lF: 1.2, kF: 1.6, lB: 0.5, kB: 1.7, aF: 3.2, eF: 0.2, wpn: 4.2, aB: 1.6, eB: 0.3, wind: 0.6, expr: 'shout' }), k({ lean: 0.2, y: 9, lF: 0.9, kF: 1.2, lB: -0.1, kB: 1.4, aF: 1.4, eF: 0, wpn: 1.2, aB: -0.2, eB: 0.6, wind: 0.4, expr: 'shout' }), k({ lean: 0.3, lF: 0.8, kF: 1.4, kB: 1.1 }), k({})], 8, false),
    ult: [
      k({ aF: 2.4, eF: 0.3, wpn: 3.0, lean: -0.02, aB: 0.9, eB: 0.7, hB: 'open' }),
      k({ aF: 2.9, eF: 0.2, wpn: 4.3, lean: -0.06, aB: 1.2, eB: 0.5, hB: 'open', wind: 0.3 }),
      k({ aF: 3.1, eF: 0.15, wpn: 5.6, lean: -0.1, aB: 1.4, eB: 0.35, hB: 'open', wind: 0.5 }),
      k({ aF: 2.8, eF: 0.2, wpn: 1.2, lean: -0.08, aB: 1.5, eB: 0.25, hB: 'open', wind: 0.6 }),
      k({ aF: 3.0, eF: 0.15, wpn: 2.6, lean: -0.14, aB: 1.55, eB: 0.2, hB: 'open', wind: 0.8, expr: 'shout', kF: 0.5 }),
      k({ aF: 3.2, eF: 0.1, wpn: 4.0, lean: -0.2, x: -2, aB: 1.57, eB: 0.12, hB: 'open', wind: 1, expr: 'shout', kF: 0.5, kB: 0.5 }),
      k({ aF: 3.4, eF: 0.15, wpn: 4.9, lean: -0.28, x: -3, aB: 1.57, eB: 0.1, hB: 'open', wind: 1, expr: 'shout', kF: 0.4, kB: 0.6 }),
      k({ aF: 1.9, eF: 0, wpn: 2.0, lean: 0.4, x: 5, lF: 1.05, kF: 0.8, lB: -0.9, kB: 0.05, aB: -0.4, eB: 0.6, wind: -1, expr: 'shout' }),
      k({ aF: 1.45, eF: 0, wpn: 1.3, lean: 0.5, x: 6, lF: 1.1, kF: 0.85, lB: -0.95, kB: 0.05, aB: -0.6, eB: 0.6, wind: -0.8, expr: 'shout' }),
      k({ aF: 0.9, eF: 0.1, wpn: 0.5, lean: 0.4, x: 4, lF: 0.9, kF: 0.8, lB: -0.8, aB: -0.3, eB: 0.8 }),
    ],
  }),
  sansao: (k, H) => ({
    fin1: blow(k({}), H.overhead.map((q) => ({ ...q, y: q.lean > 0.4 ? 3 : q.y, kF: q.lean > 0.4 ? 1.3 : q.kF, kB: q.lean > 0.4 ? 1.0 : q.kB, lean: q.lean > 0.4 ? 0.8 : q.lean, aF: q.lean > 0.4 ? 0.8 : q.aF, aB: q.lean > 0.4 ? 0.8 : q.aB }))),
    // Shoulder charge that ends in a hook.
    fin2: blow(k({}), [
      k({ lean: 0.3, x: -2, aF: -0.6, eF: 1.4, aB: 0.9, eB: 2.0, kF: 0.9, kB: 0.6 }),
      k({ lean: 0.45, x: -1, aF: -0.9, eF: 1.5, aB: 1.0, eB: 2.1, kF: 1.1, kB: 0.7, expr: 'shout' }),
      k({ lean: 0.55, x: 8, aF: 1.75, eF: 0.9, aB: -0.5, eB: 1.5, lF: 1.15, kF: 0.8, lB: -0.95, kB: 0.05, expr: 'shout', wind: -1 }),
      k({ lean: 0.5, x: 8, aF: 2.1, eF: 1.1, aB: -0.6, eB: 1.5, lF: 1.1, kF: 0.8, lB: -0.9, kB: 0.05, wind: -0.8 }),
      k({ x: 3, aF: 1.0, eF: 1.6 }),
    ]),
    // Grab, hoist over the head and hurl.
    skillf: [
      k({ lean: 0.1, aF: 1.0, eF: 0.9, aB: 1.0, eB: 0.9, hF: 'open', hB: 'open' }),
      k({ lean: 0.55, x: 5, aF: 1.5, eF: 0.15, aB: 1.45, eB: 0.2, hF: 'open', hB: 'open', lF: 1.0, kF: 0.7, lB: -0.8, expr: 'shout' }),
      k({ lean: 0.4, x: 4, aF: 1.4, eF: 0.8, aB: 1.35, eB: 0.8, kF: 1.1, kB: 0.8, expr: 'focus' }),
      k({ lean: -0.05, x: 1, aF: 2.4, eF: 0.5, aB: 2.3, eB: 0.5, kF: 0.6, kB: 0.5, expr: 'shout' }),
      k({ lean: -0.15, aF: 3.0, eF: 0.15, aB: 2.95, eB: 0.15, kF: 0.15, kB: 0.15, lF: 0.35, lB: -0.35, expr: 'shout', wind: 0.6 }),
      k({ lean: -0.1, aF: 3.0, eF: 0.25, aB: 2.95, eB: 0.25, kF: 0.3, kB: 0.3, lF: 0.35, lB: -0.35, expr: 'shout', wind: 0.6 }),
      k({ lean: 0.65, x: 4, aF: 1.2, eF: 0, aB: 1.15, eB: 0.05, hF: 'open', hB: 'open', lF: 1.0, kF: 0.9, lB: -0.7, expr: 'shout', wind: -1 }),
      k({ lean: 0.3, x: 1 }),
    ],
    // Bare chest to the blows: arms crossed, then flung open with a roar.
    skilld: chain([k({}), k({ lean: 0.2, aF: 1.1, eF: 2.2, aB: 1.0, eB: 2.3, kF: 0.7, kB: 0.6, expr: 'closed' }), k({ lean: 0.22, aF: 1.15, eF: 2.25, aB: 1.05, eB: 2.35, kF: 0.8, kB: 0.7, expr: 'focus' }), k({ lean: -0.22, y: -1, aF: -0.7, eF: 1.5, aB: 1.1, eB: 1.4, lF: 0.5, lB: -0.5, kF: 0.5, kB: 0.5, tilt: -0.35, expr: 'shout', wind: 0.8 }), k({ lean: -0.2, y: -1, aF: -0.6, eF: 1.6, aB: 1.0, eB: 1.5, lF: 0.5, lB: -0.5, kF: 0.5, kB: 0.5, tilt: -0.3, expr: 'shout', wind: 0.8 }), k({})], 8, false),
    // Arms against the two pillars; he pushes them apart and pulls the temple down.
    ult: [
      k({ lean: 0.1, tilt: 0.3, aF: 0.3, eF: 0.5, aB: 0.3, eB: 0.5, expr: 'closed', hF: 'open', hB: 'open' }),
      k({ lean: 0, tilt: -0.1, aF: -0.9, eF: -0.2, aB: 1.2, eB: 0.9, expr: 'closed', hF: 'open', hB: 'open' }),
      k({ lean: 0, tilt: -0.25, aF: -1.35, eF: 0.0, aB: 1.5, eB: 0.4, hF: 'open', hB: 'open', kF: 0.5, kB: 0.5, lF: 0.5, lB: -0.5 }),
      k({ lean: 0.05, aF: -1.5, eF: 0.0, aB: 1.57, eB: 0.1, hF: 'open', hB: 'open', kF: 0.7, kB: 0.6, lF: 0.6, lB: -0.6, expr: 'focus' }),
      k({ lean: 0.08, x: 1, aF: -1.57, eF: 0.0, aB: 1.57, eB: 0.02, hF: 'open', hB: 'open', kF: 0.8, kB: 0.7, lF: 0.65, lB: -0.65, expr: 'shout', wind: 0.6 }),
      k({ lean: 0.04, x: -1, aF: -1.6, eF: 0.0, aB: 1.6, eB: 0.0, hF: 'open', hB: 'open', kF: 0.85, kB: 0.75, lF: 0.7, lB: -0.7, tilt: -0.3, expr: 'shout', wind: 0.9 }),
      k({ lean: 0, aF: -1.65, eF: 0.0, aB: 1.62, eB: 0.0, hF: 'open', hB: 'open', kF: 0.6, kB: 0.6, lF: 0.7, lB: -0.7, tilt: -0.4, expr: 'shout', wind: 1 }),
      k({ lean: -0.15, y: -2, aF: 2.9, eF: 0.3, aB: 2.8, eB: 0.3, kF: 0.2, kB: 0.2, lF: 0.4, lB: -0.4, expr: 'shout', wind: 1 }),
      k({ lean: 0.85, x: 4, aF: 0.8, eF: 0.05, aB: 0.75, eB: 0.1, lF: 1.1, kF: 1.7, lB: -0.4, kB: 1.4, expr: 'shout', wind: -1 }),
      k({ lean: 0.7, x: 3, aF: 0.7, eF: 0.2, aB: 0.65, eB: 0.2, lF: 1.0, kF: 1.6, lB: -0.4, kB: 1.3, wind: -0.5 }),
    ],
  }),
  moises: (k, H) => ({
    fin1: blow(k({}), H.overhead.map((q) => ({ ...q, aB: q.aF * 0.95, eB: 0.5, hB: 'fist' as const }))),
    fin2: blow(k({}), H.uppercut),
    // Casts the staff down: it runs along the floor as a serpent.
    skillf: chain([k({}), k({ lean: -0.15, aF: 2.6, eF: 0.4, wpn: 2.2, aB: 0.9, eB: 0.9, hB: 'open' }), k({ lean: -0.2, aF: 2.9, eF: 0.3, wpn: 2.0, aB: 1.2, eB: 0.6, hB: 'open', expr: 'shout' }), k({ lean: 0.65, y: 2, x: 3, aF: 1.0, eF: 0.1, wpn: 1.35, aB: 0.2, eB: 0.9, hB: 'open', lF: 1.0, kF: 1.2, lB: -0.6, kB: 0.6, expr: 'shout' }), k({ lean: 0.55, y: 2, x: 3, aF: 1.15, eF: 0.1, wpn: 1.5, aB: 0.4, eB: 0.9, hB: 'open', lF: 0.9, kF: 1.1, lB: -0.6, kB: 0.6 }), k({})], 8, false),
    // Plants the staff upright in front of him.
    skilld: chain([k({}), k({ lean: 0, aF: 1.7, eF: 0.6, wpn: Math.PI, aB: 1.4, eB: 0.7, hB: 'open', expr: 'closed' }), k({ lean: 0.05, aF: 1.35, eF: 0.5, wpn: Math.PI, aB: 1.6, eB: 0.2, hB: 'open', expr: 'focus', wind: 0.5 }), k({ lean: 0.05, aF: 1.3, eF: 0.5, wpn: Math.PI, aB: 1.7, eB: 0.1, hB: 'open', expr: 'shout', wind: 0.8 }), k({ lean: 0.05, aF: 1.3, eF: 0.5, wpn: Math.PI, aB: 1.65, eB: 0.15, hB: 'open', expr: 'shout', wind: 0.6 }), k({})], 8, false),
    // Stretches out his hand over the sea, then brings the waters together.
    ult: [
      k({ lean: 0, aF: 1.3, eF: 0.6, wpn: Math.PI, aB: 0.4, eB: 0.5, hB: 'open', expr: 'closed', tilt: 0.2 }),
      k({ lean: -0.05, aF: 2.0, eF: 0.4, wpn: Math.PI, aB: 1.0, eB: 0.5, hB: 'open', expr: 'closed', wind: 0.3 }),
      k({ lean: -0.1, y: -1, aF: 2.7, eF: 0.2, wpn: Math.PI, aB: 1.5, eB: 0.3, hB: 'open', wind: 0.6, expr: 'focus' }),
      k({ lean: -0.12, y: -2, aF: 2.95, eF: 0.1, wpn: Math.PI, aB: 1.7, eB: 0.1, hB: 'open', wind: 0.9, tilt: -0.2, expr: 'shout' }),
      k({ lean: -0.14, y: -2, aF: 2.98, eF: 0.08, wpn: Math.PI + 0.05, aB: 1.85, eB: 0.05, hB: 'open', wind: 1, tilt: -0.25, expr: 'shout' }),
      k({ lean: -0.12, y: -2, aF: 2.95, eF: 0.1, wpn: Math.PI - 0.03, aB: 2.0, eB: 0.05, hB: 'open', wind: 0.8, tilt: -0.25, expr: 'shout' }),
      k({ lean: -0.14, y: -2, aF: 3.0, eF: 0.08, wpn: Math.PI + 0.05, aB: 2.1, eB: 0.05, hB: 'open', wind: 1, tilt: -0.28, expr: 'shout' }),
      k({ lean: 0.3, x: 2, aF: 1.9, eF: 0.1, wpn: 2.1, aB: 1.5, eB: 0.1, hB: 'open', lF: 0.8, kF: 0.6, lB: -0.6, wind: -1, expr: 'shout' }),
      k({ lean: 0.45, x: 4, aF: 1.35, eF: 0.05, wpn: 1.5, aB: 1.2, eB: 0.2, hB: 'open', lF: 0.95, kF: 0.8, lB: -0.7, wind: -1, expr: 'shout' }),
      k({ lean: 0.35, x: 3, aF: 1.2, eF: 0.2, wpn: 1.6, aB: 0.8, eB: 0.5, hB: 'open', lF: 0.8, kF: 0.7, lB: -0.6, wind: -0.4 }),
    ],
  }),
  pedro: (k, H) => ({
    // Oar driven up from below; then a flurry with the shoulder behind it.
    fin1: blow(k({}), H.uppercut),
    fin2: blow(k({}), [
      k({ lean: 0.2, x: 0, aB: 0.4, eB: 2.3, aF: 0.6, eF: 1.0, wpn: 2.6 }),
      k({ lean: 0.4, x: 4, aB: 1.6, eB: 0.05, aF: 0.3, eF: 1.2, wpn: 2.7, lF: 0.8, kF: 0.6, expr: 'shout' }),
      k({ lean: 0.5, x: 7, aF: 1.55, eF: 0.1, wpn: 2.9, aB: -0.3, eB: 1.6, lF: 1.1, kF: 0.8, lB: -0.9, expr: 'shout', wind: -1 }),
      k({ lean: 0.5, x: 7, aF: 1.6, eF: 0.05, wpn: 3.0, aB: -0.4, eB: 1.6, lF: 1.1, kF: 0.8, lB: -0.9, wind: -0.8 }),
      k({ x: 2 }),
    ]),
    // Glides over the water, leaning in with the shoulder.
    skillf: chain([k({ kF: 0.9, kB: 0.7, lean: 0.3 }), k({ lean: 0.6, x: 4, lF: 1.1, kF: 0.9, lB: -0.8, kB: 0.2, aF: 0.2, eF: 1.6, wpn: 2.9, aB: 1.2, eB: 1.7, expr: 'shout', wind: -1 }), k({ lean: 0.62, x: 6, lF: 1.15, kF: 0.9, lB: -0.9, kB: 0.15, aF: 0.1, eF: 1.6, wpn: 3.0, aB: 1.3, eB: 1.7, expr: 'shout', wind: -1 }), k({ lean: 0.6, x: 6, lF: 1.15, kF: 0.9, lB: -0.9, kB: 0.15, aF: 0.15, eF: 1.6, wpn: 2.95, aB: 1.3, eB: 1.65, expr: 'shout', wind: -0.9 }), k({})], 8, false),
    // Feet planted like a rock, oar across the body, then the answer.
    skilld: [
      k({ lean: 0, kF: 0.8, kB: 0.7, aF: 1.2, eF: 0.7, wpn: 2.2, aB: 1.2, eB: 1.2 }),
      k({ lean: -0.05, kF: 0.9, kB: 0.8, aF: 1.3, eF: 0.6, wpn: 2.0, aB: 1.35, eB: 0.9, lF: 0.6, lB: -0.6 }),
      k({ lean: -0.06, kF: 0.9, kB: 0.8, aF: 1.3, eF: 0.6, wpn: 2.0, aB: 1.35, eB: 0.9, lF: 0.6, lB: -0.6 }),
      k({ lean: -0.05, kF: 0.92, kB: 0.82, aF: 1.32, eF: 0.6, wpn: 2.0, aB: 1.35, eB: 0.9, lF: 0.6, lB: -0.6, expr: 'shout' }),
      k({ lean: 0.55, x: 6, aB: 1.6, eB: 0, aF: 0, eF: 1.4, wpn: 2.9, lF: 1.1, kF: 0.8, lB: -0.9, expr: 'shout', wind: -1 }),
      k({ lean: 0.55, x: 6, aB: 1.6, eB: 0, aF: 0, eF: 1.4, wpn: 2.9, lF: 1.1, kF: 0.8, lB: -0.9, wind: -0.8 }),
      k({ lean: 0.3, x: 3, aB: 1.0, eB: 1.0 }),
      k({}),
    ],
    // Casts the great net high and hauls it in with both hands.
    ult: [
      k({ lean: 0.1, aF: -0.4, eF: 0.8, wpn: 2.9, aB: 0.2, eB: 0.9, kF: 0.7, kB: 0.6 }),
      k({ lean: -0.1, x: -2, aF: -0.9, eF: 0.8, wpn: 3.3, aB: -0.6, eB: 0.8, kF: 0.8, kB: 0.7, expr: 'focus' }),
      k({ lean: -0.2, x: -3, aF: -1.2, eF: 0.6, wpn: 3.6, aB: -0.9, eB: 0.7, kF: 0.8, kB: 0.8, expr: 'shout', wind: 0.6 }),
      k({ lean: 0.1, x: 2, y: -2, aF: 2.6, eF: 0.1, wpn: 2.8, aB: 2.5, eB: 0.1, hB: 'open', kF: 0.2, kB: 0.1, expr: 'shout', wind: -0.6 }),
      k({ lean: 0.2, x: 3, y: -1, aF: 2.2, eF: 0.1, wpn: 2.4, aB: 2.1, eB: 0.1, hB: 'open', lF: 0.7, kF: 0.4, lB: -0.6, expr: 'shout', wind: -0.8 }),
      k({ lean: 0.4, x: 4, aF: 1.6, eF: 0.1, wpn: 2.2, aB: 1.55, eB: 0.1, kF: 0.9, kB: 0.5, lF: 0.9, lB: -0.6, expr: 'focus' }),
      k({ lean: 0.1, x: 2, aF: 1.4, eF: 0.9, wpn: 2.4, aB: 1.6, eB: 0.5, kF: 1.0, kB: 0.8, lF: 0.8, lB: -0.6, expr: 'shout' }),
      k({ lean: -0.35, x: -2, aF: 0.6, eF: 1.8, wpn: 2.7, aB: 0.9, eB: 1.7, kF: 1.1, kB: 1.0, lF: 0.9, lB: -0.4, expr: 'shout', wind: 0.8 }),
      k({ lean: 0.5, x: 5, aF: 1.3, eF: 0, wpn: 1.5, aB: 1.2, eB: 0.1, lF: 1.0, kF: 0.8, lB: -0.8, expr: 'shout', wind: -1 }),
      k({ lean: 0.4, x: 4, aF: 1.1, eF: 0.2, wpn: 1.7, aB: 0.9, eB: 0.5, lF: 0.9, kF: 0.8, lB: -0.7 }),
    ],
  }),
  ester: (k, H) => ({
    // A turn with the veil; then a precise high kick.
    fin1: blow(k({}), H.spin.map((q) => ({ ...q, hF: 'open' as const, hB: 'open' as const }))),
    fin2: blow(k({}), H.kick),
    // Steps through and strikes from behind, fingertips first.
    skillf: chain([k({ lean: 0.1, kF: 0.7 }), k({ lean: 0.5, x: 4, lF: 1.1, kF: 0.7, lB: -0.9, kB: 0.2, aF: 0.9, eF: 0.4, hF: 'open', aB: -0.6, eB: 0.3, hB: 'open', wind: -1 }), k({ lean: 0.3, x: 3, lF: 0.9, kF: 0.6, lB: -0.7, aF: 1.6, eF: 0, hF: 'open', aB: -0.8, eB: 0.2, hB: 'open', expr: 'shout', wind: -1 }), k({ lean: 0.25, x: 2, aF: 1.7, eF: 0, hF: 'open', aB: -0.7, eB: 0.2, hB: 'open', wind: -0.6 }), k({})], 8, false),
    // The hand held out, palm open, like the king's sceptre.
    skilld: chain([k({}), k({ lean: 0, aF: 1.3, eF: 0.7, hF: 'open', aB: 0.3, eB: 0.8, hB: 'open', kF: 0.2, kB: 0.1 }), k({ lean: -0.03, y: -1, aF: 1.65, eF: 0.1, hF: 'open', aB: -0.4, eB: 0.4, hB: 'open', kF: 0.15, kB: 0.05, wind: 0.5 }), k({ lean: -0.03, y: -1, aF: 1.68, eF: 0.08, hF: 'open', aB: -0.45, eB: 0.4, hB: 'open', kF: 0.15, kB: 0.05, wind: 0.7 }), k({ lean: -0.03, aF: 1.6, eF: 0.15, hF: 'open', aB: -0.4, eB: 0.4, hB: 'open', kF: 0.2, kB: 0.1, wind: 0.4 }), k({})], 8, false),
    ult: [
      k({ lean: 0.05, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 0.95, eF: 2.2, aB: 0.95, eB: 2.2, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.3 }),
      k({ lean: 0.03, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.0, eF: 2.2, aB: 1.0, eB: 2.2, hF: 'open', hB: 'open', expr: 'closed', tilt: 0.15 }),
      k({ lean: 0, lF: 0.6, kF: 0.6, lB: -0.2, kB: 0.6, aF: 1.4, eF: 1.0, aB: 1.3, eB: 1.0, hF: 'open', hB: 'open', expr: 'closed', wind: 0.4 }),
      k({ lean: -0.06, y: -1, lF: 0.15, kF: 0.05, lB: -0.15, kB: 0.05, aF: 2.3, eF: 0.4, aB: 2.2, eB: 0.4, hF: 'open', hB: 'open', wind: 0.8, tilt: -0.15 }),
      k({ lean: -0.08, y: 3, lF: 0.12, kF: 0.15, lB: -0.05, kB: 0.35, aF: 2.0, eF: 0.15, aB: 1.9, eB: 0.15, hF: 'open', hB: 'open', wind: 1, tilt: -0.2 }),
      k({ lean: -0.08, y: 5, lF: 0.14, kF: 0.2, lB: -0.02, kB: 0.4, aF: 1.8, eF: 0.1, aB: 1.75, eB: 0.1, hF: 'open', hB: 'open', wind: 0.8, tilt: -0.2 }),
      k({ lean: -0.06, y: 4, lF: 0.12, kF: 0.15, lB: -0.05, kB: 0.35, aF: 2.6, eF: 0.1, aB: 1.2, eB: 0.4, hF: 'open', hB: 'open', wind: 1, tilt: -0.1, expr: 'focus' }),
      k({ lean: 0.3, x: 3, lF: 0.8, kF: 0.5, lB: -0.7, aF: 1.7, eF: 0, aB: -0.4, eB: 0.3, hF: 'open', hB: 'open', wind: -1, expr: 'shout' }),
      k({ lean: 0.25, x: 3, lF: 0.8, kF: 0.5, lB: -0.7, aF: 1.55, eF: 0, aB: -0.5, eB: 0.3, hF: 'open', hB: 'open', wind: -0.8, expr: 'shout' }),
      k({ lean: 0.1, x: 1, aF: 1.1, eF: 0.6, aB: 0.2, eB: 0.8, hF: 'open', hB: 'open', wind: -0.3 }),
    ],
  }),
  jose: (k, H) => ({
    fin1: blow(k({}), H.overhead),
    // Whirls the coat of many colours around him.
    fin2: blow(k({}), H.spin.map((q) => ({ ...q, wind: q.wind * 1.4 }))),
    skillf: chain([k({}), k({ lean: 0.1, y: 1, aF: 0.5, eF: 0.5, wpn: 1.6, aB: 0.6, eB: 0.4, hB: 'open', kF: 0.9, kB: 0.7 }), k({ lean: -0.08, y: -1, aF: 2.2, eF: 0.2, wpn: 2.7, aB: 2.1, eB: 0.2, hB: 'open', expr: 'shout', wind: 0.8 }), k({ lean: 0.35, x: 2, aF: 1.3, eF: 0.1, wpn: 1.6, aB: 1.2, eB: 0.1, hB: 'open', lF: 0.8, kF: 0.7, lB: -0.6, wind: -0.8, expr: 'shout' }), k({})], 8, false),
    // Eyes closed, hand to the brow: he has already seen this blow in a dream.
    skilld: chain([k({}), k({ lean: -0.03, tilt: 0.15, aF: 0.9, eF: 0.9, wpn: 2.9, aB: 1.5, eB: 2.0, hB: 'open', expr: 'closed', kF: 0.15, kB: 0.1 }), k({ lean: -0.04, tilt: 0.12, aF: 0.95, eF: 0.9, wpn: 2.95, aB: 1.7, eB: 2.0, hB: 'open', expr: 'closed', kF: 0.1, kB: 0.1, wind: 0.5 }), k({ lean: -0.04, tilt: 0.1, aF: 0.95, eF: 0.9, wpn: 2.95, aB: 1.7, eB: 2.0, hB: 'open', expr: 'closed', kF: 0.1, kB: 0.1, wind: 0.7 }), k({})], 8, false),
    ult: [
      k({ lean: 0, tilt: 0.2, aF: 0.9, eF: 0.9, wpn: 2.9, aB: 1.6, eB: 2.0, hB: 'open', expr: 'closed', kF: 0.1, kB: 0.1 }),
      k({ lean: 0, tilt: 0.05, aF: 1.4, eF: 0.7, wpn: 3.0, aB: 1.5, eB: 1.2, hB: 'open', expr: 'closed', wind: 0.3 }),
      k({ lean: -0.06, tilt: -0.15, aF: 2.2, eF: 0.4, wpn: Math.PI, aB: 1.9, eB: 0.5, hB: 'open', wind: 0.6 }),
      k({ lean: -0.12, y: -1, tilt: -0.3, aF: 2.9, eF: 0.1, wpn: Math.PI, aB: 2.4, eB: 0.2, hB: 'open', wind: 0.9 }),
      k({ lean: -0.14, y: -2, tilt: -0.35, aF: 2.95, eF: 0.1, wpn: Math.PI + 0.06, aB: 2.6, eB: 0.1, hB: 'open', wind: 1, expr: 'shout' }),
      k({ lean: -0.13, y: -2, tilt: -0.35, aF: 2.98, eF: 0.08, wpn: Math.PI - 0.04, aB: 2.65, eB: 0.1, hB: 'open', wind: 0.8, expr: 'shout' }),
      k({ lean: -0.14, y: -2, tilt: -0.35, aF: 2.95, eF: 0.1, wpn: Math.PI + 0.06, aB: 2.6, eB: 0.1, hB: 'open', wind: 1, expr: 'shout' }),
      k({ lean: 0.25, x: 2, aF: 2.0, eF: 0.1, wpn: 2.2, aB: 1.6, eB: 0.1, hB: 'open', lF: 0.8, kF: 0.6, lB: -0.6, wind: -1, expr: 'shout' }),
      k({ lean: 0.4, x: 3, aF: 1.4, eF: 0.05, wpn: 1.5, aB: 1.3, eB: 0.1, hB: 'open', lF: 0.9, kF: 0.7, lB: -0.7, wind: -1, expr: 'shout' }),
      k({ lean: 0.3, x: 2, aF: 1.1, eF: 0.4, wpn: 1.9, aB: 0.8, eB: 0.6, hB: 'open', lF: 0.7, kF: 0.6, lB: -0.6, wind: -0.3 }),
    ],
  }),
};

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
