/**
 * Body language of the techniques: the finishers, the two skills and the supreme of every fighter
 * whose poses are not written one by one in anims.ts. A library of whole-body movements (what a
 * leap, a throw or a charge looks like) and, below, which ones each fighter uses and with how much
 * swing, so two people who both throw something still move like themselves.
 */
import type { Pose } from './figure';
import type { HeavyStyle } from '../moves';

type Key = Partial<Pose>;
type K = (p: Key) => Pose;
const PI = Math.PI;

export interface Kit {
  k: K;
  /** Long clothes: shorter steps and less wind, so they stay decent. */
  robe: boolean;
  H: Record<HeavyStyle, Pose[]>;
  blow: (stance: Pose, keys: Pose[]) => Pose[];
  chain: (keys: Pose[], n: number, loop: boolean) => Pose[];
}

/** Finishers: wind-up, wind-up, strike, hold, recovery. */
const FIN: Record<string, (k: K) => Pose[]> = {
  // Knee driven up into the ribs.
  knee: (k) => [
    k({ lean: 0.35, kF: 1.1, kB: 0.9, lF: 0.6, aF: 1.4, eF: 0.4, aB: 1.3, eB: 0.4, hF: 'open', hB: 'open' }),
    k({ lean: 0.4, x: 1, kF: 1.3, kB: 1.0, lF: 0.6, lB: -0.6, aF: 1.5, eF: 0.3, aB: 1.4, eB: 0.3, expr: 'shout' }),
    k({ lean: -0.2, y: 8, x: 7, lF: 1.75, kF: 2.15, lB: -0.1, kB: 0.35, aF: 0.2, eF: 1.7, aB: 0.1, eB: 1.7, expr: 'shout', wind: -1 }),
    k({ lean: -0.18, y: 7, x: 7, lF: 1.7, kF: 2.1, lB: -0.1, kB: 0.45, aF: 0.2, eF: 1.7, aB: 0.1, eB: 1.7, wind: -0.8 }),
    k({ x: 3, lF: 0.8, kF: 1.2 }),
  ],
  // The heel goes over the head and comes down like an axe.
  axe: (k) => [
    k({ lean: 0.1, lF: 1.4, kF: 1.7, aF: 0.6, eF: 1.6, aB: 0.6, eB: 1.4 }),
    k({ lean: -0.35, x: 2, lF: 2.75, kF: 0.1, lB: -0.15, kB: 0.15, aF: -0.2, eF: 0.8, aB: 0.6, eB: 1.0, expr: 'shout' }),
    k({ lean: 0.2, x: 6, lF: 1.25, kF: 0.05, lB: -0.35, kB: 0.35, aF: -0.6, eF: 0.8, aB: 0.9, eB: 0.9, expr: 'shout', wind: 0.6 }),
    k({ lean: 0.35, x: 6, lF: 0.9, kF: 0.25, lB: -0.5, kB: 0.5, aF: -0.5, eF: 0.8, aB: 0.8, eB: 1.0, wind: 0.5 }),
    k({ x: 3 }),
  ],
  // A whole turn on the heel, the back leg flying round.
  wheel: (k) => [
    k({ lean: 0.1, yaw: 1.7, aF: 0.7, eF: 1.8, aB: 0.5, eB: 1.8, kF: 0.7, kB: 0.6 }),
    k({ lean: 0.05, yaw: 3.0, aF: 0.3, eF: 1.7, aB: 0.6, eB: 1.7, lF: 0.5, kF: 1.3, lB: -0.2, kB: 0.4, expr: 'shout', wind: 1 }),
    k({ lean: -0.4, yaw: 5.6, x: 5, lF: 1.8, kF: 0.02, lB: -0.15, kB: 0.12, aF: -0.7, eF: 0.8, aB: 0.8, eB: 1.3, expr: 'shout', wind: -1 }),
    k({ lean: -0.35, yaw: 5.9, x: 5, lF: 1.7, kF: 0.1, lB: -0.15, kB: 0.15, aF: -0.6, eF: 0.8, aB: 0.8, eB: 1.3, wind: -0.8 }),
    k({ x: 2, lF: 0.6, kF: 0.8 }),
  ],
  // Both arms open and close on the target.
  cross: (k) => [
    k({ lean: -0.1, aF: 2.0, eF: 0.7, aB: 1.9, eB: 0.6, wpn: 3.0, hF: 'open', hB: 'open' }),
    k({ lean: -0.2, x: -1, aF: 2.6, eF: 0.4, aB: 2.5, eB: 0.4, wpn: 3.6, hF: 'open', hB: 'open', expr: 'shout', kF: 0.6 }),
    k({ lean: 0.5, x: 6, aF: 1.15, eF: 0.15, aB: 1.75, eB: 0.1, wpn: 1.0, hF: 'open', hB: 'open', lF: 1.0, kF: 0.7, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: 0.52, x: 6, aF: 0.6, eF: 0.5, aB: 1.1, eB: 0.5, wpn: 0.5, hF: 'open', hB: 'open', lF: 1.0, kF: 0.75, lB: -0.8, wind: -0.8 }),
    k({ x: 2, aF: 0.6, eF: 1.3 }),
  ],
  // Leaves the floor and comes down with the whole weight.
  leap: (k) => [
    k({ lean: 0.4, y: 0, kF: 1.4, kB: 1.2, lF: 0.8, aF: -0.4, eF: 0.8, aB: -0.4, eB: 0.8 }),
    k({ lean: -0.15, y: 15, x: 2, lF: 0.9, kF: 1.7, lB: 0.1, kB: 1.6, aF: 3.0, eF: 0.4, aB: 2.8, eB: 0.5, wpn: PI + 0.8, expr: 'shout', wind: 1 }),
    k({ lean: 0.75, y: 1, x: 8, lF: 1.15, kF: 1.35, lB: -0.6, kB: 1.0, aF: 1.0, eF: 0.0, aB: 0.9, eB: 0.1, wpn: 1.0, expr: 'shout', wind: 1 }),
    k({ lean: 0.72, x: 8, lF: 1.15, kF: 1.45, lB: -0.6, kB: 1.1, aF: 0.85, eF: 0.1, aB: 0.75, eB: 0.2, wpn: 0.9, wind: 0.5 }),
    k({ x: 4, lean: 0.35, kF: 0.9, kB: 0.7 }),
  ],
  // Turns the back to the foe and answers with the elbow or the butt of the weapon.
  turn: (k) => [
    k({ lean: 0.05, yaw: 1.8, aF: 0.9, eF: 1.9, wpn: 1.2, aB: 0.9, eB: 1.6 }),
    k({ lean: 0.0, yaw: 3.1, x: 1, aF: 1.0, eF: 2.0, wpn: 0.6, aB: 0.4, eB: 1.8, expr: 'shout', wind: 1, kF: 0.6, kB: 0.5 }),
    k({ lean: 0.3, yaw: 5.2, x: 6, aF: 1.65, eF: 0.1, wpn: 1.7, aB: -0.6, eB: 0.8, lF: 0.9, kF: 0.6, lB: -0.7, expr: 'shout', wind: -1 }),
    k({ lean: 0.32, yaw: 5.7, x: 6, aF: 1.9, eF: 0.15, wpn: 2.1, aB: -0.7, eB: 0.8, lF: 0.9, kF: 0.6, lB: -0.7, wind: -0.7 }),
    k({ x: 2 }),
  ],
  // Forehead first.
  butt: (k) => [
    k({ lean: -0.2, tilt: -0.3, aF: 1.3, eF: 1.0, aB: 1.2, eB: 1.0, hF: 'open', hB: 'open' }),
    k({ lean: -0.35, tilt: -0.5, x: -2, aF: 1.4, eF: 0.8, aB: 1.3, eB: 0.8, hF: 'open', hB: 'open', kF: 0.7, kB: 0.6, expr: 'shout' }),
    k({ lean: 0.75, tilt: 0.45, x: 7, aF: 0.2, eF: 1.6, aB: 0.1, eB: 1.6, lF: 1.05, kF: 0.8, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: 0.72, tilt: 0.4, x: 7, aF: 0.2, eF: 1.6, aB: 0.1, eB: 1.6, lF: 1.05, kF: 0.8, lB: -0.8 }),
    k({ x: 3 }),
  ],
  // Weapon (or arm) whirled round the head and let go at the ribs.
  whirl: (k) => [
    k({ lean: -0.05, aF: 2.6, eF: 0.5, wpn: 4.4, aB: 0.9, eB: 0.8 }),
    k({ lean: -0.12, x: -1, aF: 3.0, eF: 0.4, wpn: 6.2, aB: 1.3, eB: 0.5, expr: 'shout', wind: 0.8 }),
    k({ lean: 0.38, x: 5, aF: 1.5, eF: 0.0, wpn: 7.95, aB: -0.5, eB: 0.5, lF: 0.95, kF: 0.6, lB: -0.7, expr: 'shout', wind: -1 }),
    k({ lean: 0.36, x: 5, aF: 0.9, eF: 0.1, wpn: 7.3, aB: -0.7, eB: 0.5, lF: 0.95, kF: 0.6, lB: -0.7, wind: -0.8 }),
    k({ x: 2, wpn: 2.2 }),
  ],
  // From the floor to the sky with an open hand.
  rise: (k) => [
    k({ lean: 0.35, y: 1, kF: 1.2, kB: 1.0, lF: 0.8, aF: 0.0, eF: 0.8, hF: 'open', aB: 0.6, eB: 1.2, wpn: 0.5 }),
    k({ lean: 0.4, kF: 1.35, kB: 1.1, lF: 0.8, aF: -0.4, eF: 0.6, hF: 'open', aB: 0.8, eB: 1.0, wpn: 0.1, expr: 'focus' }),
    k({ lean: -0.12, y: 2, x: 4, kF: 0.1, kB: 0.1, lF: 0.4, lB: -0.35, aF: 2.6, eF: 0.1, hF: 'open', aB: -0.5, eB: 0.5, hB: 'open', wpn: PI - 0.4, expr: 'shout', wind: 1 }),
    k({ lean: -0.15, y: 2, x: 4, kF: 0.1, kB: 0.1, lF: 0.4, lB: -0.35, aF: 2.85, eF: 0.05, hF: 'open', aB: -0.6, eB: 0.4, hB: 'open', wpn: PI, wind: 0.8 }),
    k({ x: 1, aF: 1.3, eF: 0.9 }),
  ],
  // Three quick stabs ending at full stretch.
  flurry: (k) => [
    k({ lean: 0.15, aF: 0.8, eF: 1.6, wpn: 1.8, aB: 1.2, eB: 0.8 }),
    k({ lean: 0.3, x: 2, aF: 1.2, eF: 0.7, wpn: 1.5, aB: 0.5, eB: 1.8, lF: 0.7, kF: 0.6, expr: 'shout' }),
    k({ lean: 0.5, x: 7, aF: 1.45, eF: 0.0, wpn: 1.45, aB: -0.4, eB: 0.9, lF: 1.1, kF: 0.7, lB: -0.95, expr: 'shout', wind: -1 }),
    k({ lean: 0.48, x: 6, aF: 1.7, eF: 0.0, wpn: 1.7, aB: -0.4, eB: 0.9, lF: 1.1, kF: 0.7, lB: -0.95, wind: -0.9 }),
    k({ x: 3, aF: 1.0, eF: 1.0 }),
  ],
  // Down on one knee, the blow at the legs.
  reap: (k) => [
    k({ lean: 0.2, aF: 2.2, eF: 0.6, wpn: 3.4, aB: 1.0, eB: 1.0, kF: 0.6 }),
    k({ lean: 0.1, x: -1, aF: 2.6, eF: 0.4, wpn: 4.0, aB: 1.3, eB: 0.8, kF: 0.8, kB: 0.6, expr: 'shout', wind: 0.7 }),
    k({ lean: 0.7, x: 5, lF: 1.4, kF: 1.55, lB: -0.2, kB: 1.9, aF: 0.9, eF: 0.0, wpn: 1.1, aB: -0.4, eB: 0.6, expr: 'shout', wind: -1 }),
    k({ lean: 0.72, x: 5, lF: 1.4, kF: 1.55, lB: -0.2, kB: 1.9, aF: 0.4, eF: 0.1, wpn: 0.5, aB: -0.6, eB: 0.6, wind: -0.7 }),
    k({ x: 2, lean: 0.3, kF: 0.9, kB: 0.8 }),
  ],
};

/** Techniques: eight frames, the move comes out around the third. */
const SKILL: Record<string, (k: K, c: Kit['chain']) => Pose[]> = {
  // Both palms send it away from the chest.
  push: (k, c) => c([k({}), k({ lean: -0.1, x: -2, aF: 0.6, eF: 2.3, aB: 0.6, eB: 2.2, hF: 'open', hB: 'open', kF: 0.7, kB: 0.6, expr: 'closed' }), k({ lean: 0.4, x: 5, aF: 1.6, eF: 0.0, aB: 1.55, eB: 0.05, hF: 'open', hB: 'open', wpn: 2.0, lF: 1.0, kF: 0.6, lB: -0.8, expr: 'shout', wind: -1 }), k({ lean: 0.38, x: 5, aF: 1.65, eF: 0.0, aB: 1.6, eB: 0.05, hF: 'open', hB: 'open', wpn: 2.0, lF: 1.0, kF: 0.6, lB: -0.8, wind: -0.8 }), k({})], 8, false),
  // Hurled over the shoulder.
  hurl: (k, c) => c([k({}), k({ lean: -0.3, x: -3, aF: -0.8, eF: 1.2, wpn: PI + 1.1, aB: 1.5, eB: 0.2, hB: 'open', kB: 0.7, lF: 0.8, expr: 'shout' }), k({ lean: 0.5, x: 5, aF: 1.7, eF: 0.0, wpn: 1.7, hF: 'open', aB: -0.5, eB: 0.6, lF: 1.05, kF: 0.8, lB: -0.85, expr: 'shout', wind: -1 }), k({ lean: 0.55, x: 5, aF: 1.0, eF: 0.1, wpn: 1.0, hF: 'open', aB: -0.5, eB: 0.6, lF: 1.05, kF: 0.8, lB: -0.85, wind: -0.7 }), k({})], 8, false),
  // Under-arm, the thing leaves close to the floor.
  roll: (k, c) => c([k({}), k({ lean: 0.3, aF: -0.9, eF: 0.2, wpn: 5.4, aB: 1.2, eB: 0.4, hB: 'open', kF: 0.9, kB: 0.7 }), k({ lean: 0.65, x: 5, y: 1, aF: 0.9, eF: 0.0, wpn: 1.0, hF: 'open', aB: -0.7, eB: 0.4, lF: 1.25, kF: 1.35, lB: -0.7, kB: 0.8, expr: 'shout', wind: -1 }), k({ lean: 0.5, x: 4, aF: 1.7, eF: 0.1, wpn: 1.8, hF: 'open', aB: -0.6, eB: 0.5, lF: 1.1, kF: 1.1, lB: -0.7, kB: 0.6, wind: -0.6 }), k({})], 8, false),
  // A flick of the back hand while turning.
  fling: (k, c) => c([k({}), k({ lean: -0.05, yaw: 1.7, aF: 0.5, eF: 1.9, aB: 2.0, eB: 1.8, hB: 'open', expr: 'focus' }), k({ lean: 0.2, yaw: 0.2, x: 3, aB: 1.6, eB: 0.0, hB: 'open', aF: -0.5, eF: 0.9, wpn: 2.7, lF: 0.8, kF: 0.4, lB: -0.6, expr: 'shout', wind: -1 }), k({ lean: 0.2, yaw: 0.2, x: 3, aB: 1.9, eB: 0.1, hB: 'open', aF: -0.5, eF: 0.9, wpn: 2.7, lF: 0.8, kF: 0.4, lB: -0.6, wind: -0.6 }), k({})], 8, false),
  // Points at the foe: what was called comes down.
  command: (k, c) => c([k({}), k({ lean: -0.08, aF: 2.6, eF: 0.4, wpn: PI, hF: 'open', aB: 0.1, eB: 0.7, kF: 0.15, kB: 0.1, tilt: -0.1 }), k({ lean: 0.18, x: 2, aF: 1.6, eF: 0.0, wpn: 1.7, hF: 'open', aB: -0.3, eB: 0.6, lF: 0.7, kF: 0.3, lB: -0.5, expr: 'shout', wind: -0.6 }), k({ lean: 0.18, x: 2, aF: 1.55, eF: 0.0, wpn: 1.65, hF: 'open', aB: -0.3, eB: 0.6, lF: 0.7, kF: 0.3, lB: -0.5, expr: 'shout', wind: 0.4 }), k({})], 8, false),
  // Strikes the ground at the feet.
  pound: (k, c) => c([k({}), k({ lean: -0.2, y: 1, aF: 2.9, eF: 0.3, aB: 2.8, eB: 0.3, wpn: PI + 0.4, expr: 'shout', wind: 0.8 }), k({ lean: 0.8, x: 4, aF: 0.75, eF: 0.0, aB: 0.65, eB: 0.1, wpn: 0.5, lF: 1.2, kF: 1.75, lB: -0.4, kB: 1.5, expr: 'shout', wind: -0.6 }), k({ lean: 0.75, x: 4, aF: 0.7, eF: 0.1, aB: 0.6, eB: 0.2, wpn: 0.45, lF: 1.2, kF: 1.7, lB: -0.4, kB: 1.45 }), k({})], 8, false),
  // Shoulder and shield first.
  ram: (k, c) => c([k({ lean: 0.2, kF: 1.0, kB: 0.8 }), k({ lean: 0.7, x: 5, aF: 0.3, eF: 1.8, wpn: 2.6, aB: 1.3, eB: 1.3, lF: 1.2, kF: 0.8, lB: -1.0, kB: 0.2, expr: 'shout', wind: -1 }), k({ lean: 0.75, x: 7, aF: 0.2, eF: 1.8, wpn: 2.6, aB: 1.4, eB: 1.2, lF: 0.4, kF: 1.2, lB: -0.4, kB: 0.6, expr: 'shout', wind: -1 }), k({ lean: 0.7, x: 7, aF: 0.3, eF: 1.8, wpn: 2.6, aB: 1.4, eB: 1.2, lF: 1.2, kF: 0.8, lB: -1.0, kB: 0.2, expr: 'shout', wind: -0.9 }), k({})], 8, false),
  // The point (or the fist) goes ahead of the body.
  lance: (k, c) => c([k({ lean: 0.15, kF: 1.0, kB: 0.9, aF: 0.2, eF: 1.7, wpn: 1.8 }), k({ lean: 0.72, x: 6, aF: 1.5, eF: 0.0, wpn: PI / 2, aB: -0.7, eB: 0.4, lF: 1.25, kF: 0.7, lB: -1.15, kB: 0.1, expr: 'shout', wind: -1 }), k({ lean: 0.75, x: 8, aF: 1.55, eF: 0.0, wpn: PI / 2, aB: -0.8, eB: 0.4, lF: 1.3, kF: 0.7, lB: -1.2, kB: 0.05, expr: 'shout', wind: -1 }), k({ lean: 0.5, x: 5, aF: 1.4, eF: 0.3, wpn: 1.7, lF: 0.9, kF: 0.8, lB: -0.8 }), k({})], 8, false),
  // Knee and fist through the air.
  fly: (k, c) => c([k({ lean: 0.35, kF: 1.4, kB: 1.2, lF: 0.8 }), k({ lean: 0.3, y: 7, x: 4, lF: 1.7, kF: 2.1, lB: -0.6, kB: 0.6, aF: 0.4, eF: 1.7, aB: 1.5, eB: 0.6, expr: 'shout', wind: -1 }), k({ lean: 0.35, y: 9, x: 7, lF: 1.8, kF: 2.1, lB: -0.8, kB: 0.5, aF: 0.2, eF: 1.7, aB: 1.3, eB: 0.9, expr: 'shout', wind: -1 }), k({ lean: 0.4, y: 3, x: 6, lF: 1.2, kF: 1.4, lB: -0.5, kB: 0.8, wind: -0.6 }), k({})], 8, false),
  // Arms crossed over the chest, then thrown open.
  brace: (k, c) => c([k({}), k({ lean: 0.15, aF: 1.2, eF: 2.1, aB: 1.1, eB: 2.2, wpn: 2.4, kF: 0.8, kB: 0.7, lF: 0.6, lB: -0.6, expr: 'focus' }), k({ lean: 0.18, aF: 1.25, eF: 2.15, aB: 1.15, eB: 2.25, wpn: 2.4, kF: 0.9, kB: 0.8, lF: 0.65, lB: -0.65, expr: 'closed' }), k({ lean: 0.2, aF: 1.25, eF: 2.15, aB: 1.15, eB: 2.25, wpn: 2.4, kF: 0.95, kB: 0.85, lF: 0.65, lB: -0.65, expr: 'focus' }), k({ lean: 0.1, y: 0, x: 3, aF: 2.0, eF: 0.2, aB: 1.9, eB: 0.2, hF: 'open', hB: 'open', wpn: 2.4, lF: 0.8, kF: 0.5, lB: -0.7, expr: 'shout', wind: 1 }), k({})], 8, false),
  // Weapon or forearm across the body, waiting; then the answer.
  parry: (k) => [
    k({ lean: -0.05, aF: 1.5, eF: 0.9, wpn: 2.0, aB: 0.6, eB: 1.6, kF: 0.5 }),
    k({ lean: -0.12, x: -1, aF: 1.7, eF: 0.8, wpn: 1.9, aB: 0.4, eB: 1.2, hB: 'open', kF: 0.6, kB: 0.5, lF: 0.6 }),
    k({ lean: -0.13, x: -1, aF: 1.72, eF: 0.8, wpn: 1.88, aB: 0.4, eB: 1.2, hB: 'open', kF: 0.62, kB: 0.5, lF: 0.6 }),
    k({ lean: -0.12, x: -1, aF: 1.7, eF: 0.8, wpn: 1.9, aB: 0.4, eB: 1.2, hB: 'open', kF: 0.6, kB: 0.5, lF: 0.6, wind: 0.4 }),
    k({ lean: 0.45, x: 6, aF: 1.4, eF: 0.0, wpn: 1.4, aB: -0.5, eB: 0.6, lF: 1.1, kF: 0.7, lB: -0.9, expr: 'shout', wind: -1 }),
    k({ lean: 0.45, x: 6, aF: 1.0, eF: 0.1, wpn: 0.9, aB: -0.5, eB: 0.6, lF: 1.1, kF: 0.7, lB: -0.9, wind: -0.8 }),
    k({ lean: 0.25, x: 3, aF: 0.9, eF: 0.8 }),
    k({}),
  ],
  // The hands fall, the head bows: nothing to strike; then the answer comes from behind.
  still: (k) => [
    k({ lean: 0, aF: 0.3, eF: 0.4, aB: 0.2, eB: 0.4, wpn: 2.6, hF: 'open', hB: 'open', kF: 0.1, kB: 0.1, lF: 0.15, lB: -0.15 }),
    k({ lean: 0, tilt: 0.25, aF: 0.5, eF: 0.6, aB: 0.4, eB: 0.6, wpn: 2.7, hF: 'open', hB: 'open', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, expr: 'closed' }),
    k({ lean: 0, tilt: 0.22, aF: 0.6, eF: 0.6, aB: 0.5, eB: 0.6, wpn: 2.7, hF: 'open', hB: 'open', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, expr: 'closed', wind: 0.5 }),
    k({ lean: 0, tilt: 0.2, aF: 0.65, eF: 0.6, aB: 0.55, eB: 0.6, wpn: 2.7, hF: 'open', hB: 'open', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, expr: 'closed', wind: 0.7 }),
    k({ lean: 0.35, x: 5, aF: 1.6, eF: 0.0, wpn: 1.6, hF: 'open', aB: -0.4, eB: 0.4, hB: 'open', lF: 0.95, kF: 0.5, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: 0.35, x: 5, aF: 1.7, eF: 0.0, wpn: 1.7, hF: 'open', aB: -0.4, eB: 0.4, hB: 'open', lF: 0.95, kF: 0.5, lB: -0.8, wind: -0.8 }),
    k({ lean: 0.15, x: 2 }),
    k({}),
  ],
  // One hand up, quiet and firm.
  halt: (k, c) => c([k({}), k({ lean: -0.02, aF: 1.4, eF: 1.0, hF: 'open', aB: 0.2, eB: 0.5, hB: 'open', wpn: 2.4, kF: 0.15, kB: 0.1 }), k({ lean: 0.05, x: 1, aF: 1.75, eF: 0.05, hF: 'open', aB: 0.5, eB: 0.5, hB: 'open', wpn: 2.6, kF: 0.2, kB: 0.1, lF: 0.45, lB: -0.3, wind: 0.6 }), k({ lean: 0.05, x: 1, aF: 1.78, eF: 0.03, hF: 'open', aB: 0.6, eB: 0.5, hB: 'open', wpn: 2.6, kF: 0.2, kB: 0.1, lF: 0.45, lB: -0.3, wind: 0.8 }), k({})], 8, false),
  // Cape or weapon spun all the way round.
  cloak: (k, c) => c([k({}), k({ lean: 0.05, yaw: 2.0, aF: 1.4, eF: 0.4, aB: 1.2, eB: 0.5, wpn: 1.8, wind: 1 }), k({ lean: 0.0, yaw: 3.9, aF: 1.7, eF: 0.1, aB: 1.6, eB: 0.1, wpn: 1.7, wind: 1, expr: 'shout' }), k({ lean: 0.05, yaw: 5.8, aF: 1.7, eF: 0.1, aB: 1.6, eB: 0.1, wpn: 1.6, wind: 1, expr: 'shout' }), k({ yaw: 6.9 })], 8, false),
  // Stoops into the shadow and comes out striking.
  slip: (k, c) => c([k({ lean: 0.35, kF: 1.1, kB: 1.0, lF: 0.7 }), k({ lean: 0.7, x: 2, kF: 1.7, kB: 1.5, lF: 1.1, lB: -0.4, aF: 0.9, eF: 1.7, aB: 0.8, eB: 1.7, wpn: 2.5, wind: 1 }), k({ lean: 0.45, x: 5, lF: 1.05, kF: 0.8, lB: -0.8, aF: 1.5, eF: 0.0, wpn: 1.5, aB: -0.6, eB: 0.6, expr: 'shout', wind: -1 }), k({ lean: 0.4, x: 4, lF: 1.0, kF: 0.7, lB: -0.8, aF: 1.1, eF: 0.1, wpn: 1.1, aB: -0.6, eB: 0.6, wind: -0.6 }), k({})], 8, false),
  // Springs back and throws from the air.
  hop: (k, c) => c([k({ kF: 1.2, kB: 1.1, lF: 0.7, lean: 0.2 }), k({ lean: -0.35, y: 9, lF: 1.1, kF: 1.5, lB: 0.4, kB: 1.6, aF: 2.8, eF: 0.5, wpn: 3.7, aB: 1.6, eB: 0.3, wind: 0.8 }), k({ lean: 0.25, y: 11, lF: 0.9, kF: 1.3, lB: 0.0, kB: 1.5, aF: 1.3, eF: 0.0, wpn: 1.3, hF: 'open', aB: -0.4, eB: 0.6, wind: 0.4, expr: 'shout' }), k({ lean: 0.35, lF: 0.9, kF: 1.5, kB: 1.2 }), k({})], 8, false),
  // Grab, lift, throw.
  hoist: (k) => [
    k({ lean: 0.15, aF: 1.1, eF: 0.7, aB: 1.1, eB: 0.7, hF: 'open', hB: 'open', wpn: 2.8 }),
    k({ lean: 0.6, x: 5, aF: 1.45, eF: 0.1, aB: 1.4, eB: 0.15, hF: 'open', hB: 'open', wpn: 2.8, lF: 1.05, kF: 0.8, lB: -0.8, expr: 'shout' }),
    k({ lean: 0.3, x: 3, aF: 1.5, eF: 1.1, aB: 1.45, eB: 1.1, wpn: 2.8, kF: 1.2, kB: 1.0 }),
    k({ lean: 0.0, x: 1, aF: 2.3, eF: 0.8, aB: 2.2, eB: 0.8, wpn: 2.8, kF: 0.6, kB: 0.5, expr: 'shout' }),
    k({ lean: -0.18, aF: 2.95, eF: 0.2, aB: 2.9, eB: 0.2, wpn: PI, kF: 0.2, kB: 0.2, lF: 0.4, lB: -0.4, expr: 'shout', wind: 0.6 }),
    k({ lean: -0.28, x: -1, aF: 3.1, eF: 0.4, aB: 3.05, eB: 0.4, wpn: PI, kF: 0.4, kB: 0.4, lF: 0.4, lB: -0.4, expr: 'shout', wind: 0.6 }),
    k({ lean: 0.8, x: 5, aF: 0.9, eF: 0, aB: 0.85, eB: 0.05, hF: 'open', hB: 'open', wpn: 2.4, lF: 1.1, kF: 1.2, lB: -0.7, expr: 'shout', wind: -1 }),
    k({ lean: 0.3, x: 2 }),
  ],
  // Plants what he holds and stands behind it.
  plant: (k, c) => c([k({}), k({ lean: -0.05, aF: 2.3, eF: 0.4, wpn: PI, aB: 1.0, eB: 1.0, hB: 'open' }), k({ lean: 0.3, x: 2, aF: 1.2, eF: 0.4, wpn: PI, aB: 1.5, eB: 0.2, hB: 'open', kF: 0.9, kB: 0.6, lF: 0.9, expr: 'shout', wind: 0.8 }), k({ lean: 0.2, x: 2, aF: 1.25, eF: 0.4, wpn: PI, aB: 1.6, eB: 0.1, hB: 'open', kF: 0.8, kB: 0.5, lF: 0.9, wind: 0.6 }), k({})], 8, false),
  // Kneels and lifts the hands.
  kneel: (k, c) => c([k({}), k({ lean: 0.1, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.0, eF: 2.0, aB: 1.0, eB: 2.0, hF: 'open', hB: 'open', wpn: 2.8, expr: 'closed', tilt: 0.2 }), k({ lean: -0.05, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 2.3, eF: 0.4, aB: 2.2, eB: 0.4, hF: 'open', hB: 'open', wpn: 2.9, tilt: -0.25, wind: 0.6 }), k({ lean: -0.06, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 2.45, eF: 0.3, aB: 2.35, eB: 0.3, hF: 'open', hB: 'open', wpn: 2.9, tilt: -0.3, wind: 0.8 }), k({})], 8, false),
  // Hand to the mouth, the chest full of air.
  blast: (k, c) => c([k({}), k({ lean: -0.2, x: -1, aF: 1.6, eF: 1.5, wpn: 1.9, aB: 1.5, eB: 1.6, hB: 'open', tilt: -0.2, kF: 0.4 }), k({ lean: 0.3, x: 3, aF: 1.6, eF: 1.25, wpn: 1.45, aB: 1.5, eB: 1.4, hB: 'open', tilt: 0.05, lF: 0.8, kF: 0.6, lB: -0.6, expr: 'shout', wind: -0.7 }), k({ lean: 0.28, x: 3, aF: 1.6, eF: 1.25, wpn: 1.42, aB: 1.5, eB: 1.4, hB: 'open', tilt: 0.05, lF: 0.8, kF: 0.6, lB: -0.6, expr: 'shout', wind: 0.4 }), k({})], 8, false),
};

/** Supremes: wind-up (0-3), the held power (4-6) and the finish (7-9). */
const ULT: Record<string, (k: K) => Pose[]> = {
  // Arms open wide, unhurried; the light does the rest.
  embrace: (k) => [
    k({ lean: 0, tilt: 0.2, aF: 0.5, eF: 0.5, aB: 0.4, eB: 0.5, hF: 'open', hB: 'open', expr: 'closed', kF: 0.1, kB: 0.1, lF: 0.12, lB: -0.12 }),
    k({ lean: 0, tilt: 0.05, aF: 1.0, eF: 0.4, aB: 0.9, eB: 0.4, hF: 'open', hB: 'open', expr: 'closed', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, wind: 0.4, yaw: 1.0 }),
    k({ lean: -0.03, tilt: -0.1, aF: 1.4, eF: 0.15, aB: -1.4, eB: 0.0, hF: 'open', hB: 'open', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, wind: 0.7, yaw: 1.4 }),
    k({ lean: -0.05, tilt: -0.2, aF: 1.6, eF: 0.1, aB: -1.6, eB: 0.0, hF: 'open', hB: 'open', kF: 0.05, kB: 0.05, lF: 0.12, lB: -0.12, wind: 0.9, yaw: 1.5 }),
    k({ lean: -0.05, y: 2, tilt: -0.22, aF: 1.7, eF: 0.08, aB: -1.7, eB: 0.0, hF: 'open', hB: 'open', kF: 0.12, kB: 0.2, lF: 0.1, lB: -0.05, wind: 1, yaw: 1.5 }),
    k({ lean: -0.05, y: 4, tilt: -0.24, aF: 1.78, eF: 0.06, aB: -1.78, eB: 0.0, hF: 'open', hB: 'open', kF: 0.16, kB: 0.25, lF: 0.1, lB: -0.03, wind: 0.8, yaw: 1.5 }),
    k({ lean: -0.05, y: 3, tilt: -0.22, aF: 1.72, eF: 0.08, aB: -1.72, eB: 0.0, hF: 'open', hB: 'open', kF: 0.12, kB: 0.2, lF: 0.1, lB: -0.05, wind: 1, yaw: 1.5 }),
    k({ lean: 0.05, x: 1, aF: 1.9, eF: 0.1, aB: 0.3, eB: 0.4, hF: 'open', hB: 'open', lF: 0.5, kF: 0.2, lB: -0.3, wind: -0.6 }),
    k({ lean: 0.12, x: 2, aF: 1.62, eF: 0.0, aB: 0.2, eB: 0.4, hF: 'open', hB: 'open', lF: 0.6, kF: 0.25, lB: -0.4, wind: -0.8 }),
    k({ lean: 0.08, x: 1, aF: 1.4, eF: 0.2, aB: 0.2, eB: 0.4, hF: 'open', hB: 'open', lF: 0.5, kF: 0.2, lB: -0.35, wind: -0.3 }),
  ],
  // Face to the sky, both arms up, then the sky is brought down.
  sky: (k) => [
    k({ lean: 0.1, tilt: 0.2, aF: 0.9, eF: 1.6, aB: 0.9, eB: 1.6, wpn: 2.8, hB: 'open', expr: 'closed', kF: 0.6, kB: 0.5 }),
    k({ lean: 0.0, aF: 1.7, eF: 1.0, aB: 1.6, eB: 1.0, wpn: 2.9, hB: 'open', expr: 'closed', wind: 0.3 }),
    k({ lean: -0.1, tilt: -0.2, aF: 2.5, eF: 0.4, aB: 2.4, eB: 0.4, wpn: PI, hB: 'open', wind: 0.7, expr: 'shout' }),
    k({ lean: -0.18, tilt: -0.35, aF: 2.85, eF: 0.15, aB: 2.7, eB: 0.2, wpn: PI, hB: 'open', wind: 1, expr: 'shout' }),
    k({ lean: -0.2, y: 1, tilt: -0.4, aF: 2.9, eF: 0.1, aB: 2.78, eB: 0.1, wpn: PI + 0.08, hB: 'open', wind: 1, expr: 'shout' }),
    k({ lean: -0.2, y: 2, tilt: -0.4, aF: 2.95, eF: 0.06, aB: 2.84, eB: 0.06, wpn: PI - 0.05, hB: 'open', wind: 0.8, expr: 'shout' }),
    k({ lean: -0.22, y: 1, tilt: -0.42, aF: 2.92, eF: 0.1, aB: 2.8, eB: 0.1, wpn: PI + 0.08, hB: 'open', wind: 1, expr: 'shout' }),
    k({ lean: 0.4, x: 3, aF: 1.6, eF: 0.0, aB: 1.5, eB: 0.1, wpn: 1.6, hB: 'open', lF: 1.0, kF: 0.9, lB: -0.6, wind: -1, expr: 'shout' }),
    k({ lean: 0.62, x: 4, aF: 1.0, eF: 0.0, aB: 0.9, eB: 0.1, wpn: 1.0, hB: 'open', lF: 1.15, kF: 1.35, lB: -0.6, kB: 0.8, wind: -1, expr: 'shout' }),
    k({ lean: 0.5, x: 3, aF: 0.9, eF: 0.2, aB: 0.8, eB: 0.3, wpn: 1.0, hB: 'open', lF: 1.0, kF: 1.2, lB: -0.6, kB: 0.7, wind: -0.4 }),
  ],
  // Kneels to pray, rises, and points.
  prayer: (k) => [
    k({ lean: 0.1, tilt: 0.3, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.0, eF: 2.2, aB: 1.0, eB: 2.2, wpn: 2.7, hF: 'open', hB: 'open', expr: 'closed' }),
    k({ lean: 0.08, tilt: 0.25, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.05, eF: 2.2, aB: 1.05, eB: 2.2, wpn: 2.7, hF: 'open', hB: 'open', expr: 'closed', wind: 0.3 }),
    k({ lean: 0.0, tilt: -0.1, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 1.8, eF: 0.9, aB: 1.7, eB: 0.9, wpn: 2.8, hF: 'open', hB: 'open', wind: 0.6 }),
    k({ lean: -0.08, tilt: -0.3, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 2.5, eF: 0.3, aB: 2.4, eB: 0.3, wpn: 2.9, hF: 'open', hB: 'open', wind: 0.9 }),
    k({ lean: -0.1, tilt: -0.35, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 2.6, eF: 0.2, aB: 2.5, eB: 0.2, wpn: 2.95, hF: 'open', hB: 'open', wind: 1 }),
    k({ lean: -0.1, tilt: -0.38, lF: 1.4, kF: 1.55, lB: 0.1, kB: 2.4, aF: 2.68, eF: 0.15, aB: 2.58, eB: 0.15, wpn: 2.95, hF: 'open', hB: 'open', wind: 0.8 }),
    k({ lean: -0.06, tilt: -0.3, lF: 1.0, kF: 1.1, lB: -0.1, kB: 1.4, aF: 2.6, eF: 0.2, aB: 2.4, eB: 0.2, wpn: 2.95, hF: 'open', hB: 'open', wind: 1 }),
    k({ lean: 0.15, x: 2, aF: 1.8, eF: 0.0, aB: 0.2, eB: 0.6, wpn: 2.2, hF: 'open', hB: 'open', lF: 0.8, kF: 0.4, lB: -0.6, wind: -0.8, expr: 'shout' }),
    k({ lean: 0.22, x: 3, aF: 1.58, eF: 0.0, aB: 0.0, eB: 0.6, wpn: 2.0, hF: 'open', hB: 'open', lF: 0.85, kF: 0.4, lB: -0.65, wind: -1, expr: 'shout' }),
    k({ lean: 0.12, x: 2, aF: 1.2, eF: 0.4, aB: 0.1, eB: 0.8, wpn: 2.2, hF: 'open', hB: 'open', lF: 0.6, kF: 0.3, lB: -0.5 }),
  ],
  // The trumpet to the lips, louder and louder, then the shout.
  trumpet: (k) => [
    k({ lean: 0, aF: 0.9, eF: 1.0, wpn: 2.4, aB: 0.6, eB: 1.2 }),
    k({ lean: -0.08, aF: 1.4, eF: 1.5, wpn: 1.9, aB: 1.3, eB: 1.6, hB: 'open', tilt: -0.1 }),
    k({ lean: -0.18, aF: 1.7, eF: 1.35, wpn: 2.0, aB: 1.6, eB: 1.5, hB: 'open', tilt: -0.25, wind: 0.5 }),
    k({ lean: -0.22, x: -1, aF: 1.8, eF: 1.3, wpn: 2.1, aB: 1.7, eB: 1.45, hB: 'open', tilt: -0.3, wind: 0.8, kF: 0.5 }),
    k({ lean: -0.18, aF: 1.8, eF: 1.25, wpn: 2.05, aB: 1.7, eB: 1.4, hB: 'open', tilt: -0.3, wind: 1, kF: 0.4, expr: 'shout' }),
    k({ lean: -0.24, y: 1, aF: 1.85, eF: 1.25, wpn: 2.12, aB: 1.75, eB: 1.4, hB: 'open', tilt: -0.34, wind: 0.8, kF: 0.4, expr: 'shout' }),
    k({ lean: -0.2, aF: 1.82, eF: 1.25, wpn: 2.08, aB: 1.72, eB: 1.4, hB: 'open', tilt: -0.32, wind: 1, kF: 0.4, expr: 'shout' }),
    k({ lean: 0.3, x: 3, aF: 2.4, eF: 0.1, wpn: 2.5, aB: 0.2, eB: 1.4, lF: 0.9, kF: 0.5, lB: -0.7, wind: -1, expr: 'shout' }),
    k({ lean: 0.45, x: 5, aF: 1.7, eF: 0.0, wpn: 1.7, aB: -0.4, eB: 1.2, lF: 1.05, kF: 0.7, lB: -0.85, wind: -1, expr: 'shout' }),
    k({ lean: 0.3, x: 3, aF: 1.3, eF: 0.3, wpn: 1.8, aB: -0.1, eB: 1.3, lF: 0.8, kF: 0.6, lB: -0.7, wind: -0.4 }),
  ],
  // Crouches, leaves the floor and hangs there, then falls on the foe.
  heights: (k) => [
    k({ lean: 0.35, kF: 1.2, kB: 1.0, lF: 0.8, aF: 0.2, eF: 1.0, aB: 0.0, eB: 1.0, wind: 0.4 }),
    k({ lean: 0.45, kF: 1.5, kB: 1.3, lF: 0.9, aF: -0.3, eF: 0.8, aB: -0.4, eB: 0.8, wpn: 2.2, wind: 0.6 }),
    k({ lean: -0.05, y: 8, lF: 0.2, kF: 0.2, lB: -0.2, kB: 0.4, aF: 2.6, eF: 0.2, aB: 2.4, eB: 0.2, wpn: PI, wind: -1, expr: 'shout' }),
    k({ lean: -0.1, y: 15, lF: 0.5, kF: 0.9, lB: 0.0, kB: 1.0, aF: 2.9, eF: 0.2, aB: 1.9, eB: 0.3, wpn: PI + 0.3, wind: -0.6, expr: 'shout' }),
    k({ lean: -0.1, y: 19, lF: 0.5, kF: 1.0, lB: 0.0, kB: 1.1, aF: 2.95, eF: 0.2, aB: 1.7, eB: 0.2, wpn: PI + 0.4, hB: 'open', wind: 0.4, tilt: 0.15 }),
    k({ lean: -0.08, y: 21, lF: 0.5, kF: 1.05, lB: 0.0, kB: 1.15, aF: 3.0, eF: 0.2, aB: 1.65, eB: 0.2, wpn: PI + 0.5, hB: 'open', wind: 0.7, tilt: 0.15 }),
    k({ lean: -0.12, y: 20, lF: 0.6, kF: 1.1, lB: 0.0, kB: 1.2, aF: 3.05, eF: 0.25, aB: 1.6, eB: 0.2, wpn: PI + 0.6, hB: 'open', wind: 1, tilt: 0.15, expr: 'shout' }),
    k({ lean: 0.6, y: 9, x: 5, lF: 0.9, kF: 0.8, lB: -0.7, kB: 0.6, aF: 1.6, eF: 0.0, aB: -0.4, eB: 0.5, wpn: 1.3, wind: 1, expr: 'shout' }),
    k({ lean: 0.8, x: 8, lF: 1.3, kF: 1.5, lB: -0.5, kB: 1.2, aF: 0.9, eF: 0.0, aB: 0.6, eB: 0.2, wpn: 0.8, wind: 0.8, expr: 'shout' }),
    k({ lean: 0.65, x: 7, lF: 1.2, kF: 1.4, lB: -0.5, kB: 1.1, aF: 0.8, eF: 0.1, aB: 0.6, eB: 0.4, wpn: 0.9 }),
  ],
  // Feet wide, the ground answers.
  earth: (k) => [
    k({ lean: 0.1, aF: 0.4, eF: 1.8, aB: 0.4, eB: 1.8, lF: 0.5, lB: -0.5, kF: 0.6, kB: 0.6, expr: 'focus' }),
    k({ lean: 0.05, aF: 0.8, eF: 2.0, aB: 0.8, eB: 2.0, wpn: 2.6, lF: 0.6, lB: -0.6, kF: 0.9, kB: 0.9, expr: 'shout' }),
    k({ lean: -0.1, aF: 2.0, eF: 1.0, aB: 1.9, eB: 1.0, wpn: PI, lF: 0.6, lB: -0.6, kF: 0.7, kB: 0.7, expr: 'shout', wind: 0.6 }),
    k({ lean: -0.18, tilt: -0.3, aF: 2.6, eF: 0.8, aB: 2.5, eB: 0.8, wpn: PI + 0.2, lF: 0.55, lB: -0.55, kF: 0.5, kB: 0.5, expr: 'shout', wind: 0.9 }),
    k({ lean: -0.2, tilt: -0.35, aF: 2.7, eF: 0.7, aB: 2.6, eB: 0.7, wpn: PI + 0.3, lF: 0.6, lB: -0.6, kF: 0.6, kB: 0.6, expr: 'shout', wind: 1 }),
    k({ lean: -0.16, tilt: -0.3, aF: 2.75, eF: 0.6, aB: 2.65, eB: 0.6, wpn: PI + 0.35, lF: 0.62, lB: -0.62, kF: 0.7, kB: 0.7, expr: 'shout', wind: 0.8 }),
    k({ lean: -0.22, tilt: -0.38, aF: 2.8, eF: 0.6, aB: 2.7, eB: 0.6, wpn: PI + 0.4, lF: 0.6, lB: -0.6, kF: 0.5, kB: 0.5, expr: 'shout', wind: 1 }),
    k({ lean: 0.5, x: 3, aF: 1.6, eF: 0.1, aB: 1.5, eB: 0.1, wpn: 1.5, lF: 1.1, kF: 1.3, lB: -0.6, kB: 0.9, expr: 'shout', wind: -1 }),
    k({ lean: 0.95, x: 4, aF: 0.55, eF: 0.0, aB: 0.5, eB: 0.05, wpn: 0.3, lF: 1.25, kF: 1.9, lB: -0.4, kB: 1.6, expr: 'shout', wind: -1 }),
    k({ lean: 0.85, x: 4, aF: 0.55, eF: 0.1, aB: 0.5, eB: 0.15, wpn: 0.35, lF: 1.2, kF: 1.8, lB: -0.4, kB: 1.5, wind: -0.4 }),
  ],
  // Draws, salutes with the blade (or fist) and cuts from every side.
  blade: (k) => [
    k({ lean: 0, aF: 1.1, eF: 1.7, wpn: PI, aB: 0.2, eB: 0.8, kF: 0.15, kB: 0.1, expr: 'closed' }),
    k({ lean: -0.02, aF: 1.3, eF: 1.75, wpn: PI, aB: 0.1, eB: 0.8, kF: 0.15, kB: 0.1, wind: 0.4 }),
    k({ lean: 0.0, yaw: 1.6, aF: 2.2, eF: 0.7, wpn: 4.0, aB: 1.2, eB: 0.4, hB: 'open', wind: 0.6 }),
    k({ lean: 0.3, yaw: 0.9, x: 1, aF: 0.2, eF: 0.8, wpn: 5.0, aB: 1.5, eB: 0.2, hB: 'open', lF: 0.9, kF: 1.0, lB: -0.6, kB: 0.6, wind: 0.8 }),
    k({ lean: 0.4, x: 5, aF: 1.6, eF: 0.0, wpn: 1.7, aB: -0.6, eB: 0.5, lF: 1.1, kF: 0.8, lB: -0.9, expr: 'shout', wind: -1 }),
    k({ lean: 0.1, x: 3, aF: 2.8, eF: 0.2, wpn: 3.3, aB: 0.2, eB: 0.8, lF: 0.7, kF: 0.4, lB: -0.5, expr: 'shout', wind: 0.7 }),
    k({ lean: 0.5, x: 5, aF: 0.6, eF: 0.1, wpn: 0.6, aB: -0.6, eB: 0.5, lF: 1.1, kF: 1.0, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: -0.25, x: 0, y: 1, aF: 3.1, eF: 0.4, wpn: PI + 0.9, aB: 2.8, eB: 0.5, lF: 0.6, kF: 0.6, lB: -0.4, expr: 'shout', wind: 1 }),
    k({ lean: 0.7, x: 7, aF: 0.95, eF: 0.0, wpn: 0.9, aB: 0.6, eB: 0.6, lF: 1.25, kF: 1.2, lB: -0.9, kB: 0.3, expr: 'shout', wind: -1 }),
    k({ lean: 0.55, x: 6, aF: 0.6, eF: 0.1, wpn: 0.6, aB: 0.2, eB: 0.8, lF: 1.15, kF: 1.1, lB: -0.85, kB: 0.3, wind: -0.5 }),
  ],
  // Fists: a storm of blows and one last upward.
  storm: (k) => [
    k({ lean: 0.1, aF: 0.9, eF: 2.1, aB: 0.9, eB: 2.1, hF: 'fist', hB: 'fist', kF: 0.5, kB: 0.4 }),
    k({ lean: 0.15, aF: 1.1, eF: 1.7, aB: 0.7, eB: 2.2, hF: 'fist', hB: 'open', kF: 0.7, kB: 0.6, expr: 'focus' }),
    k({ lean: -0.12, aF: -0.7, eF: 1.7, aB: 1.5, eB: 0.6, hB: 'open', lF: 0.7, kF: 0.8, kB: 0.6, expr: 'shout', wind: 0.6 }),
    k({ lean: 0.0, x: 1, aF: -0.9, eF: 1.8, aB: 1.6, eB: 0.3, hB: 'open', lF: 0.8, kF: 0.9, kB: 0.6, expr: 'shout', wind: 0.8 }),
    k({ lean: 0.4, x: 6, aF: 1.6, eF: 0.0, hF: 'fist', aB: 0.6, eB: 2.1, lF: 1.0, kF: 0.6, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: 0.4, x: 6, aF: 0.6, eF: 2.1, aB: 1.6, eB: 0.0, hB: 'fist', lF: 1.0, kF: 0.6, lB: -0.8, expr: 'shout', wind: -1 }),
    k({ lean: -0.35, x: 5, aF: 0.4, eF: 1.8, aB: 0.2, eB: 1.6, lF: 1.75, kF: 0.05, lB: -0.2, kB: 0.1, expr: 'shout', wind: -1 }),
    k({ lean: 0.5, x: 5, kF: 1.5, kB: 1.3, lF: 1.0, aF: -0.2, eF: 1.8, aB: 0.9, eB: 1.8, hF: 'fist', expr: 'shout' }),
    k({ lean: -0.25, y: 10, x: 7, lF: 1.2, kF: 1.6, lB: -0.1, kB: 0.2, aF: 2.95, eF: 0.1, hF: 'fist', aB: -0.4, eB: 1.2, expr: 'shout', wind: -1 }),
    k({ lean: -0.1, y: 5, x: 6, lF: 0.9, kF: 1.2, lB: -0.1, kB: 0.5, aF: 2.6, eF: 0.3, aB: 0.0, eB: 1.2 }),
  ],
  // From the throne: an order, a gesture, a sentence.
  decree: (k) => [
    k({ lean: -0.05, tilt: -0.1, aF: 0.8, eF: 1.3, wpn: 2.7, aB: 0.3, eB: 1.5, kF: 0.05, kB: 0.05, lF: 0.15, lB: -0.15 }),
    k({ lean: -0.08, tilt: -0.15, aF: 1.5, eF: 0.9, wpn: 2.9, aB: 0.9, eB: 1.2, hB: 'open', kF: 0.05, kB: 0.05, lF: 0.15, lB: -0.15, wind: 0.4 }),
    k({ lean: -0.1, tilt: -0.2, aF: 2.3, eF: 0.4, wpn: PI, aB: 1.4, eB: 0.4, hB: 'open', lF: 0.2, lB: -0.2, kF: 0.05, wind: 0.7 }),
    k({ lean: -0.12, tilt: -0.22, aF: 2.8, eF: 0.15, wpn: PI + 0.1, aB: 1.6, eB: 0.2, hB: 'open', lF: 0.25, lB: -0.25, kF: 0.05, wind: 1, expr: 'shout' }),
    k({ lean: -0.12, tilt: -0.22, aF: 2.85, eF: 0.12, wpn: PI + 0.1, aB: 1.7, eB: 0.15, hB: 'open', lF: 0.25, lB: -0.25, wind: 0.9, expr: 'shout' }),
    k({ lean: -0.1, tilt: -0.2, aF: 2.8, eF: 0.14, wpn: PI + 0.02, aB: 1.85, eB: 0.12, hB: 'open', lF: 0.25, lB: -0.25, wind: 0.7, expr: 'shout' }),
    k({ lean: -0.14, tilt: -0.24, aF: 2.9, eF: 0.12, wpn: PI + 0.14, aB: 2.0, eB: 0.15, hB: 'open', lF: 0.25, lB: -0.25, wind: 1, expr: 'shout' }),
    k({ lean: 0.2, x: 2, aF: 1.9, eF: 0.05, wpn: 2.0, aB: 0.6, eB: 0.6, hB: 'open', lF: 0.75, kF: 0.4, lB: -0.5, wind: -0.8, expr: 'shout' }),
    k({ lean: 0.32, x: 4, aF: 1.45, eF: 0.0, wpn: 1.4, aB: -0.2, eB: 0.6, hB: 'open', lF: 0.9, kF: 0.5, lB: -0.7, wind: -1, expr: 'shout' }),
    k({ lean: 0.2, x: 3, aF: 1.2, eF: 0.2, wpn: 1.6, aB: 0.0, eB: 0.8, lF: 0.7, kF: 0.4, lB: -0.6, wind: -0.4 }),
  ],
  // Shadow gathers round a crouched body and tears out of it.
  abyss: (k) => [
    k({ lean: 0.4, tilt: 0.3, aF: 0.9, eF: 2.0, aB: 0.9, eB: 2.0, wpn: 2.6, hF: 'open', hB: 'open', kF: 1.0, kB: 0.9, lF: 0.7, expr: 'focus' }),
    k({ lean: 0.55, tilt: 0.4, aF: 1.0, eF: 2.2, aB: 1.0, eB: 2.2, wpn: 2.6, hF: 'open', hB: 'open', kF: 1.4, kB: 1.2, lF: 0.9, wind: 0.5 }),
    k({ lean: 0.2, aF: 0.6, eF: 1.0, aB: 0.5, eB: 1.0, wpn: 2.7, hF: 'open', hB: 'open', kF: 0.8, kB: 0.7, lF: 0.6, wind: 0.8 }),
    k({ lean: -0.2, tilt: -0.35, aF: -0.8, eF: 0.7, aB: 1.4, eB: 0.9, wpn: 2.9, hF: 'open', hB: 'open', kF: 0.5, kB: 0.5, lF: 0.6, lB: -0.6, wind: 1, expr: 'shout' }),
    k({ lean: -0.25, tilt: -0.45, y: 3, aF: -1.0, eF: 0.6, aB: 1.6, eB: 0.8, wpn: 2.9, hF: 'open', hB: 'open', kF: 0.4, kB: 0.5, lF: 0.4, lB: -0.4, wind: 1, expr: 'shout' }),
    k({ lean: -0.22, tilt: -0.4, y: 6, aF: -1.1, eF: 0.5, aB: 1.75, eB: 0.7, wpn: 2.9, hF: 'open', hB: 'open', kF: 0.4, kB: 0.6, lF: 0.35, lB: -0.3, wind: 0.7, expr: 'shout' }),
    k({ lean: -0.28, tilt: -0.48, y: 5, aF: -1.05, eF: 0.6, aB: 1.7, eB: 0.8, wpn: 2.9, hF: 'open', hB: 'open', kF: 0.4, kB: 0.5, lF: 0.35, lB: -0.35, wind: 1, expr: 'shout' }),
    k({ lean: 0.4, x: 4, aF: 2.3, eF: 0.4, aB: 2.2, eB: 0.4, wpn: 2.6, hF: 'open', hB: 'open', lF: 1.0, kF: 0.8, lB: -0.7, wind: -1, expr: 'shout' }),
    k({ lean: 0.65, x: 6, aF: 1.1, eF: 0.2, aB: 1.0, eB: 0.3, wpn: 1.4, hF: 'open', hB: 'open', lF: 1.15, kF: 1.0, lB: -0.8, wind: -1, expr: 'shout' }),
    k({ lean: 0.5, x: 5, aF: 0.7, eF: 0.6, aB: 0.6, eB: 0.7, wpn: 1.8, hF: 'open', hB: 'open', lF: 1.0, kF: 0.9, lB: -0.7, wind: -0.5 }),
  ],
  // The great throw: a long wind-up with the whole back.
  javelin: (k) => [
    k({ lean: 0, aF: 1.0, eF: 1.4, wpn: 2.6, aB: 0.6, eB: 1.0 }),
    k({ lean: -0.1, x: -2, aF: 2.2, eF: 0.8, wpn: 2.2, aB: 1.2, eB: 0.4, hB: 'open' }),
    k({ lean: -0.25, x: -4, aF: -1.4, eF: -0.1, wpn: PI + 1.35, aB: 1.6, eB: 0.1, hB: 'open', kB: 0.8, lF: 0.8, kF: 0.3, wind: 0.6, yaw: 1.3 }),
    k({ lean: -0.35, x: -5, aF: -1.6, eF: 0.0, wpn: PI + 1.4, aB: 1.75, eB: 0.05, hB: 'open', kB: 1.0, lF: 0.9, kF: 0.2, wind: 0.9, expr: 'shout', yaw: 1.5 }),
    k({ lean: -0.38, x: -5, aF: -1.65, eF: 0.0, wpn: PI + 1.4, aB: 1.8, eB: 0.05, hB: 'open', kB: 1.05, lF: 0.95, kF: 0.2, wind: 1, expr: 'shout', yaw: 1.5 }),
    k({ lean: -0.4, x: -5, aF: -1.7, eF: 0.0, wpn: PI + 1.44, aB: 1.85, eB: 0.05, hB: 'open', kB: 1.1, lF: 0.95, kF: 0.2, wind: 0.8, expr: 'shout', yaw: 1.55 }),
    k({ lean: -0.4, x: -5, aF: -1.68, eF: 0.0, wpn: PI + 1.4, aB: 1.82, eB: 0.05, hB: 'open', kB: 1.05, lF: 0.95, kF: 0.2, wind: 1, expr: 'shout', yaw: 1.5 }),
    k({ lean: 0.35, x: 4, aF: 2.3, eF: 0.0, wpn: 1.9, hF: 'open', aB: -0.4, eB: 0.6, lF: 1.1, kF: 0.8, lB: -0.9, wind: -1, expr: 'shout', yaw: 0 }),
    k({ lean: 0.7, x: 7, aF: 1.3, eF: 0.0, wpn: 1.3, hF: 'open', aB: -0.8, eB: 0.6, lF: 1.25, kF: 1.0, lB: -1.05, kB: 0.1, wind: -1, expr: 'shout', yaw: -0.2 }),
    k({ lean: 0.6, x: 6, aF: 0.7, eF: 0.1, wpn: 1.2, hF: 'open', aB: -0.6, eB: 0.7, lF: 1.15, kF: 0.95, lB: -1.0, kB: 0.15, wind: -0.5 }),
  ],
  // Turns and turns, the clothes flying, and stops dead with an open hand.
  dance: (k) => [
    k({ lean: 0.1, tilt: 0.2, aF: 0.6, eF: 1.0, aB: 0.5, eB: 1.0, hF: 'open', hB: 'open', lF: 0.5, kF: 0.8, lB: -0.4, kB: 0.6, expr: 'closed' }),
    k({ lean: 0.0, aF: 1.5, eF: 0.5, aB: 1.4, eB: 0.5, hF: 'open', hB: 'open', wind: 0.5, yaw: 1.4 }),
    k({ lean: 0.0, aF: 2.0, eF: 0.4, aB: 1.6, eB: 0.2, wpn: 2.2, hF: 'open', hB: 'open', wind: 1, yaw: 3.0, lF: 0.3, kF: 0.4, lB: -0.2 }),
    k({ lean: -0.05, aF: 2.6, eF: 0.3, aB: 1.6, eB: 0.1, wpn: 2.8, hF: 'open', hB: 'open', wind: 1, yaw: 4.7, lF: 0.2, kF: 0.1, lB: -0.2 }),
    k({ lean: -0.05, y: 2, aF: 1.7, eF: 0.05, aB: 2.7, eB: 0.2, wpn: 1.8, hF: 'open', hB: 'open', wind: 1, yaw: 6.2, lF: 0.4, kF: 0.8, lB: -0.05, kB: 0.1, expr: 'shout' }),
    k({ lean: 0.05, y: 4, aF: 2.7, eF: 0.2, aB: 1.5, eB: 0.1, wpn: 2.9, hF: 'open', hB: 'open', wind: 1, yaw: 6.6, lF: 0.4, kF: 0.8, lB: -0.1, kB: 0.2, expr: 'shout' }),
    k({ lean: 0.0, y: 3, aF: 1.6, eF: 0.05, aB: 2.5, eB: 0.2, wpn: 1.7, hF: 'open', hB: 'open', wind: 1, yaw: 6.1, lF: 0.4, kF: 0.8, lB: -0.05, kB: 0.1, expr: 'shout' }),
    k({ lean: 0.25, x: 3, aF: 2.0, eF: 0.0, aB: -0.6, eB: 0.2, wpn: 2.0, hF: 'open', hB: 'open', lF: 0.9, kF: 0.5, lB: -0.8, wind: -1, expr: 'shout', yaw: 6.4 }),
    k({ lean: 0.4, x: 5, aF: 1.55, eF: 0.0, aB: -0.8, eB: 0.1, wpn: 1.5, hF: 'open', hB: 'open', lF: 1.1, kF: 0.6, lB: -0.95, wind: -1, expr: 'shout', yaw: 6.4 }),
    k({ lean: 0.25, x: 4, aF: 1.2, eF: 0.3, aB: -0.4, eB: 0.4, hF: 'open', hB: 'open', lF: 0.9, kF: 0.6, lB: -0.8, wind: -0.4, yaw: 6.7 }),
  ],
};

/** Which movements each fighter uses, and how big: [finisher light, finisher heavy, towards, defensive, supreme, swing]. */
type Style = [fin1: string, fin2: string, f: string, d: string, ult: string, swing: number];
const WHO: Record<string, Style> = {
  jesus: ['push', 'rise', 'command', 'halt', 'embrace', 0.85],
  elias: ['whirl', 'reap', 'lance', 'cloak', 'sky', 1.05],
  daniel: ['rise', 'cross', 'command', 'still', 'prayer', 0.9],
  josue: ['flurry', 'leap', 'lance', 'brace', 'trumpet', 1.05],
  gideao: ['turn', 'overhead', 'hurl', 'kneel', 'trumpet', 1],
  gabriel: ['whirl', 'uppercut', 'fling', 'slip', 'heights', 1.1],
  salomao: ['cross', 'overhead', 'command', 'plant', 'decree', 0.9],
  tentador: ['cross', 'reap', 'slip', 'still', 'abyss', 1],
  filisteu: ['flurry', 'shove', 'hurl', 'brace', 'blade', 1],
  serpentina: ['whirl', 'uppercut', 'lance', 'slip', 'abyss', 1.1],
  jezabel: ['turn', 'rise', 'fling', 'cloak', 'dance', 1],
  herodes: ['overhead', 'shove', 'command', 'brace', 'decree', 0.95],
  farao: ['cross', 'turn', 'pound', 'plant', 'sky', 0.95],
  nabuco: ['reap', 'leap', 'pound', 'brace', 'decree', 1.05],
  vorag: ['cross', 'butt', 'hoist', 'brace', 'abyss', 1.15],
  golias: ['shove', 'leap', 'pound', 'brace', 'javelin', 1.05],
  malakor: ['whirl', 'rise', 'roll', 'slip', 'abyss', 1.1],
  rainha: ['turn', 'overhead', 'lance', 'halt', 'decree', 0.95],
  princesa: ['cross', 'rise', 'fling', 'still', 'dance', 1],
  guerreira: ['flurry', 'leap', 'fly', 'brace', 'blade', 1.05],
  lutadora: ['knee', 'wheel', 'fly', 'hop', 'storm', 1.1],
  pastora: ['reap', 'whirl', 'roll', 'kneel', 'dance', 0.95],
  atiradora: ['axe', 'knee', 'hurl', 'hop', 'sky', 1.05],
  rei: ['overhead', 'whirl', 'pound', 'halt', 'decree', 1],
  principe: ['turn', 'flurry', 'lance', 'slip', 'blade', 1.05],
  guerreiro: ['overhead', 'whirl', 'ram', 'parry', 'blade', 1.1],
  lutador: ['butt', 'knee', 'hoist', 'brace', 'earth', 1.1],
  capitao: ['shove', 'flurry', 'command', 'parry', 'blade', 1],
  lanceiro: ['reap', 'lunge', 'fly', 'hop', 'javelin', 1.05],
  gigante: ['leap', 'butt', 'hoist', 'brace', 'earth', 1.1],
  pescador: ['whirl', 'uppercut', 'hurl', 'plant', 'earth', 1],
  sacerdote: ['push', 'rise', 'roll', 'slip', 'prayer', 0.85],
  trombeteiro: ['axe', 'turn', 'blast', 'halt', 'trumpet', 1],
};

export interface Techniques {
  fin1: Pose[];
  fin2: Pose[];
  skillf: Pose[];
  skilld: Pose[];
  ult: Pose[];
}

export function techniques(id: string, { k, robe, H, blow, chain }: Kit): Techniques | null {
  const w = WHO[id];
  if (!w) return null;
  const [f1, f2, f, d, u, swing] = w;
  const rest = k({});
  const modest = ['jesus', 'rainha', 'princesa', 'pastora', 'jezabel', 'serpentina'].includes(id);
  // Bigger or smaller gestures, around the fighter's own stance.
  const big: K = (p) => {
    const q = k(p);
    if (swing === 1) return q;
    for (const j of ['lean', 'aF', 'aB', 'lF', 'lB', 'x'] as const) if (p[j] !== undefined) q[j] = rest[j] + ((p[j] as number) - rest[j]) * (Math.abs(p[j] as number) > 2.4 ? Math.min(1, swing) : swing);
    return q;
  };
  const calm = (list: Pose[], wind: number) => (robe ? list.map((q) => ({ ...q, wind: q.wind * wind, lF: modest && q.lF > 0.55 && q.kF < 1.3 ? 0.55 : q.lF, lB: modest ? Math.max(q.lB, -0.45) : q.lB })) : list);
  const fin = (n: string) => calm(blow(rest, FIN[n] ? FIN[n](big) : n === 'push' ? H.shove : H[n as HeavyStyle]), 0.8);
  return { fin1: fin(f1), fin2: fin(f2), skillf: calm(SKILL[f](big, chain), 0.6), skilld: calm(SKILL[d](big, chain), 0.6), ult: calm(ULT[u](big), 0.4) };
}
