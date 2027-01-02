/**
 * The joints of every photographed frame (art/arena-3d/bones.py) and how one pose turns into another.
 * The picture follows them in the vertex shader (see SPRITE_VS): between two photographs the limbs
 * swing on their joints, where a cross-fade alone would show two bodies.
 */

/** x, y of each joint, arena units from the foot point of a fighter of size 1. */
export type Skel = Float32Array;
const N = 19;
const [HEAD, NECK, PELVIS, SH_R, EL_R, HA_R, SH_L, EL_L, HA_L, HIP_R, KN_R, AN_R, TO_R, HIP_L, KN_L, AN_L, TO_L, WA, WB] = Array.from({ length: N }, (_, i) => i);
/** Joint to joint, with how far the body reaches around it: what is further out is cloth, hair or wing. */
const SEGS: readonly (readonly [number, number, number])[] = [
  [NECK, HEAD, 6],
  [PELVIS, NECK, 7.5],
  [SH_R, EL_R, 3],
  [EL_R, HA_R, 3],
  [SH_L, EL_L, 3],
  [EL_L, HA_L, 3],
  [HIP_R, KN_R, 4],
  [KN_R, AN_R, 3],
  [AN_R, TO_R, 3],
  [HIP_L, KN_L, 4],
  [KN_L, AN_L, 3],
  [AN_L, TO_L, 3],
  [WA, WB, 3],
];
export const SEG_N = SEGS.length;
const SHIELD_ARM = 5;
/** The disc of a shield is as stiff as the arm that carries it. */
export const reach = (shield: boolean) => Float32Array.from(SEGS, (s, i) => (shield && i === SHIELD_ARM ? 17 : s[2]));

/** Skin goes with its bone; a skirt only half with the thighs, and a long robe hangs over both legs at once. */
export const soft = (skirt?: string) => Float32Array.from(SEGS, (_, i) => (i < 6 || i > 11 ? 2 : skirt === 'robe' ? 70 : skirt && (i === 6 || i === 9) ? 9 : 2));

export const skel = (v: readonly number[]): Skel => Float32Array.from(v, (n) => n / 10);

/** The segments of a skeleton for the shader, at the size of the fighter. */
export function segments(s: Skel, size: number, out: Float32Array, at: number) {
  for (let i = 0; i < SEG_N; i++) {
    const [a, b] = SEGS[i];
    out[at + i * 4] = s[a * 2] * size;
    out[at + i * 4 + 1] = s[a * 2 + 1] * size;
    out[at + i * 4 + 2] = s[b * 2] * size;
    out[at + i * 4 + 3] = s[b * 2 + 1] * size;
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const turn = (a: number, b: number) => {
  const d = (b - a) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** The pose between two others: every bone swings from its joint; planted feet go straight. */
export function between(a: Skel, b: Skel, t: number, o: Skel): Skel {
  if (t <= 0 || a === b) return o.set(a), o;
  if (t >= 1) return o.set(b), o;
  const go = (j: number) => {
    o[j * 2] = mix(a[j * 2], b[j * 2], t);
    o[j * 2 + 1] = mix(a[j * 2 + 1], b[j * 2 + 1], t);
  };
  /** Joint `j` carried by `p`, as it is. */
  const carry = (j: number, p: number) => {
    for (let k = 0; k < 2; k++) o[j * 2 + k] = o[p * 2 + k] + mix(a[j * 2 + k] - a[p * 2 + k], b[j * 2 + k] - b[p * 2 + k], t);
  };
  /** Joint `j` swinging around `p`. */
  const swing = (j: number, p: number) => {
    const ax = a[j * 2] - a[p * 2];
    const ay = a[j * 2 + 1] - a[p * 2 + 1];
    const bx = b[j * 2] - b[p * 2];
    const by = b[j * 2 + 1] - b[p * 2 + 1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    // Seen from its end a bone has no direction to speak of.
    if (la < 1.5 || lb < 1.5) return carry(j, p);
    const r = Math.atan2(ay, ax);
    const q = r + turn(r, Math.atan2(by, bx)) * t;
    const l = mix(la, lb, t);
    o[j * 2] = o[p * 2] + Math.cos(q) * l;
    o[j * 2 + 1] = o[p * 2 + 1] + Math.sin(q) * l;
  };
  go(PELVIS);
  swing(NECK, PELVIS);
  swing(HEAD, NECK);
  const up = (s: Skel) => Math.atan2(s[NECK * 2 + 1] - s[PELVIS * 2 + 1], s[NECK * 2] - s[PELVIS * 2]);
  const roll = Math.min(1, Math.max(0, (Math.abs(turn(up(a), up(b))) - 0.4) / 0.5));
  for (const [s, e, h] of [
    [SH_R, EL_R, HA_R],
    [SH_L, EL_L, HA_L],
  ]) {
    carry(s, NECK);
    swing(e, s);
    swing(h, e);
  }
  for (const [h, k, n, f] of [
    [HIP_R, KN_R, AN_R, TO_R],
    [HIP_L, KN_L, AN_L, TO_L],
  ]) {
    carry(h, PELVIS);
    swing(k, h);
    swing(n, k);
    // Standing, the foot goes straight from one place to the other; a body that turns over carries it along.
    for (let c = 0; c < 2; c++) o[n * 2 + c] = mix(mix(a[n * 2 + c], b[n * 2 + c], t), o[n * 2 + c], roll);
    swing(f, n);
  }
  // The weapon turns in the hand.
  const held = (s: Skel) => {
    const q = Math.atan2(s[WB * 2 + 1] - s[WA * 2 + 1], s[WB * 2] - s[WA * 2]);
    const c = Math.cos(q);
    const n = Math.sin(q);
    const x = s[WA * 2] - s[HA_R * 2];
    const y = s[WA * 2 + 1] - s[HA_R * 2 + 1];
    return [q, x * c + y * n, y * c - x * n, Math.hypot(s[WB * 2] - s[WA * 2], s[WB * 2 + 1] - s[WA * 2 + 1])];
  };
  const A = held(a);
  const B = held(b);
  const q = A[0] + turn(A[0], B[0]) * t;
  const c = Math.cos(q);
  const n = Math.sin(q);
  const l = mix(A[1], B[1], t);
  const v = mix(A[2], B[2], t);
  const len = mix(A[3], B[3], t);
  o[WA * 2] = o[HA_R * 2] + c * l - n * v;
  o[WA * 2 + 1] = o[HA_R * 2 + 1] + n * l + c * v;
  o[WB * 2] = o[WA * 2] + c * len;
  o[WB * 2 + 1] = o[WA * 2 + 1] + n * len;
  return o;
}

/** The limbs, whose wide swings a picture cannot follow all the way. */
const LIMBS = [2, 3, 4, 5, 6, 7, 9, 10, 12];
/**
 * How far along to show a pose `t` of the way from one to the other. Small moves go evenly; the wider a
 * limb swings, the quicker it passes the middle, where it is far from both pictures.
 */
export function pace(a: Skel, b: Skel, t: number): number {
  if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
  let most = 0;
  for (const i of LIMBS) {
    const [p, q] = SEGS[i];
    const ax = a[q * 2] - a[p * 2];
    const ay = a[q * 2 + 1] - a[p * 2 + 1];
    const bx = b[q * 2] - b[p * 2];
    const by = b[q * 2 + 1] - b[p * 2 + 1];
    if (Math.hypot(ax, ay) > 4 && Math.hypot(bx, by) > 4) most = Math.max(most, Math.abs(turn(Math.atan2(ay, ax), Math.atan2(by, bx))));
  }
  const k = Math.min(5, Math.max(1, most / 0.55));
  const u = Math.pow(t, k);
  return u / (u + Math.pow(1 - t, k));
}

/** 1 when the weapon has turned too far from either picture to be bent along with the body. */
export function swings(a: Skel, b: Skel, pose: Skel): number {
  const at = (s: Skel) => Math.atan2(s[WB * 2 + 1] - s[WA * 2 + 1], s[WB * 2] - s[WA * 2]);
  if (Math.hypot(pose[WB * 2] - pose[WA * 2], pose[WB * 2 + 1] - pose[WA * 2 + 1]) < 4) return 0;
  const q = at(pose);
  return Math.max(Math.abs(turn(q, at(a))), Math.abs(turn(q, at(b)))) > 0.2 ? 1 : 0;
}
