/**
 * The Arena fighters drawn in pixel art: a skeleton posed per frame, dressed in layers (legs,
 * tunic or robe, torso, sash, cape, hair, beard, headgear) and holding its own gear (staff,
 * crook, spear, sword, oar, scepter, sling, torch, trumpet, shield, wings). Everything is drawn
 * facing right on an integer grid; the raster adds shading, outlines and inner contours.
 */
import { capsule, ellipse, finish, line, poly, Px, rod, BASE, DARK, LIGHT, SHADE } from './raster';

export type HairStyle = 'short' | 'curly' | 'wavy' | 'long' | 'flow' | 'bald' | 'none';
export type HeadGear = 'crown' | 'helmet' | 'plumes' | 'hood' | 'turban' | 'tiara' | 'kidaris' | 'band' | 'horns' | 'nemes';
export type Weapon = 'staff' | 'crook' | 'spear' | 'sword' | 'oar' | 'scepter' | 'sling' | 'scroll' | 'torch' | 'trumpet' | 'none';

export interface FigSpec {
  /** Size of the whole figure (1 = 70 px tall). */
  scale?: number;
  build?: 'slim' | 'normal' | 'strong' | 'huge';
  fem?: boolean;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  beard?: 'short' | 'long';
  /** Glowing eyes (creatures of darkness). */
  eyes?: string;
  /** Face lost in the hood's shadow. */
  hideFace?: boolean;
  top: string;
  sleeve: 'none' | 'short' | 'long';
  skirt?: 'tunic' | 'robe';
  skirtColor?: string;
  legs: string;
  feet: string;
  belt?: string;
  sash?: string;
  trim?: string;
  cape?: string;
  /** Short shoulder mantle in front of the cape. */
  mantle?: string;
  armor?: string;
  bracers?: string;
  head?: { kind: HeadGear; color: string; accent?: string };
  weapon?: { kind: Weapon; color: string; accent?: string };
  shield?: { color: string; accent: string };
  wings?: string;
  claws?: string;
  /** Scales or pattern drawn over the top (serpent creature). */
  scales?: string;
}

/** Joint angles of a frame (radians). Limb angles are measured from straight down, positive forward. */
export interface Pose {
  x: number;
  y: number;
  /** Skip the automatic grounding (jumps): y is then the lift. */
  air?: boolean;
  /** Whole-body rotation around the feet (falls). */
  rot: number;
  lean: number;
  tilt: number;
  aF: number;
  eF: number;
  aB: number;
  eB: number;
  lF: number;
  kF: number;
  lB: number;
  kB: number;
  /** Absolute angle of the held weapon (from straight down). */
  wpn: number;
  hF: 'fist' | 'open' | 'grip';
  hB: 'fist' | 'open' | 'grip';
  /** 3D only: turn of the trunk (0 = facing the foe, a full circle and more in spins); worked out from the arms when missing. */
  yaw?: number;
  /** Cape and hair lag (-1 back … 1 forward) and wing flap. */
  wind: number;
  expr: 'neutral' | 'focus' | 'shout' | 'hurt' | 'closed' | 'happy';
}

type P = [number, number];
/** Solid block of pixels (eyes, buckles, trims). */
function fill(px: Px, x: number, y: number, w: number, h: number, z: number, part: number, mat: number, tone: number) {
  for (let j = 0; j < Math.max(1, Math.round(h)); j++) for (let i = 0; i < Math.max(1, Math.round(w)); i++) px.set(Math.round(x) + i, Math.round(y) + j, z, part, mat, tone);
}
const dir = (a: number): P => [Math.sin(a), Math.cos(a)];
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];

interface Skel {
  hip: P;
  top: P;
  neck: P;
  head: P;
  sF: P;
  sB: P;
  eF: P;
  eB: P;
  hF: P;
  hB: P;
  hipF: P;
  hipB: P;
  kF: P;
  kB: P;
  aF: P;
  aB: P;
  tF: P;
  tB: P;
  lean: number;
  u: P;
  p: P;
}

function dims(s: FigSpec, res = 1) {
  const k = (s.scale ?? 1) * res;
  const b = s.build ?? 'normal';
  const w = b === 'huge' ? 1.45 : b === 'strong' ? 1.22 : b === 'slim' ? 0.88 : 1;
  return {
    k,
    w,
    res,
    headR: 8 * k * (b === 'huge' ? 0.88 : 1),
    torso: 20 * k,
    chest: 7.4 * k * w,
    waist: 6 * k * (w * 0.85 + 0.15),
    upper: 11.5 * k,
    fore: 10.5 * k,
    thigh: 14.5 * k,
    shin: 14 * k,
    foot: 5.5 * k,
    armR: 2.9 * k * w,
    legR: 3.6 * k * (w * 0.8 + 0.2),
    handR: 2.7 * k * (b === 'huge' ? 1.25 : 1),
  };
}

function solve(s: FigSpec, q: Pose, res: number): Skel {
  const d = dims(s, res);
  const hip: P = [0, -(d.thigh + d.shin + 2 * d.k)];
  const u: P = [Math.sin(q.lean), -Math.cos(q.lean)];
  const p: P = [Math.cos(q.lean), Math.sin(q.lean)];
  const top = add(hip, u, d.torso);
  const neck = add(top, u, 2 * d.k);
  const head = add(add(neck, u, d.headR * 0.95), [Math.sin(q.tilt) * 2, 0]);
  const sF = add(top, p, 1.2 * d.k);
  const sB = add(top, p, -2.2 * d.k);
  const eF = add(sF, dir(q.aF), d.upper);
  const hF = add(eF, dir(q.aF + q.eF), d.fore);
  const eB = add(sB, dir(q.aB), d.upper);
  const hB = add(eB, dir(q.aB + q.eB), d.fore);
  const hipF = add(hip, p, 1.4 * d.k);
  const hipB = add(hip, p, -1.6 * d.k);
  const kF = add(hipF, dir(q.lF), d.thigh);
  const aF = add(kF, dir(q.lF - q.kF), d.shin);
  const kB = add(hipB, dir(q.lB), d.thigh);
  const aB = add(kB, dir(q.lB - q.kB), d.shin);
  // Feet stay level, the toes point down a little when the shin swings back.
  const toe = (ank: P, shinA: number): P => {
    const drop = Math.max(0, -shinA) * 0.9;
    return [ank[0] + d.foot * Math.cos(drop), ank[1] + 1.5 * d.k + d.foot * Math.sin(drop)];
  };
  return { hip, top, neck, head, sF, sB, eF, eB, hF, hB, hipF, hipB, kF, kB, aF, aB, tF: toe(aF, q.lF - q.kF), tB: toe(aB, q.lB - q.kB), lean: q.lean, u, p };
}

/** Rotate and place the skeleton: ground it (lowest foot on y = 0) unless airborne. */
function place(sk: Skel, q: Pose, ox: number, gy: number, res: number): Skel {
  const pts = Object.entries(sk).filter(([k]) => k !== 'lean' && k !== 'u' && k !== 'p') as [keyof Skel, P][];
  const c = Math.cos(q.rot);
  const sn = Math.sin(q.rot);
  const rot = (v: P): P => [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c];
  const out = { ...sk } as Skel;
  for (const [k, v] of pts) (out[k] as P) = rot(v);
  out.u = rot(sk.u);
  out.p = rot(sk.p);
  let low = 0;
  if (!q.air) {
    low = -Infinity;
    for (const [k] of pts) low = Math.max(low, (out[k] as P)[1] + (k === 'aF' || k === 'aB' ? 2 : 0));
    if (q.rot) low = Math.max(low, out.head[1] + 6);
  }
  for (const [k] of pts) {
    const v = out[k] as P;
    (out[k] as P) = [v[0] + ox + q.x * res, v[1] - low + gy - q.y * res];
  }
  return out;
}

// ------------------------------------------------------------------ drawing

// Depth layers.
const Z = { wingB: 1, cape: 2, hairBack: 3, armB: 5, shieldB: 6, legB: 7, legF: 9, torso: 12, skirt: 14, belt: 15, sash: 16, mantle: 17, head: 18, beard: 19, hair: 20, gear: 21, armF: 23, wpn: 24, wingF: 25 };
// Part ids (inner contours appear between different parts).
const PT = { body: 1, armB: 2, legB: 3, legF: 4, skirt: 5, head: 6, hair: 7, gear: 8, armF: 9, wpn: 10, cape: 11, belt: 12, sash: 13, wing: 14, shield: 15, beard: 16, mantle: 17 };

export function drawFigure(s: FigSpec, q: Pose, w: number, h: number, ox: number, gy: number, res = 1): ImageData {
  const px = new Px(w, h);
  const d = dims(s, res);
  const k = d.k;
  const u = res;
  const sk = place(solve(s, q, res), q, ox, gy, res);
  const m = (c: string) => px.mat(c);
  const skin = m(s.skin);
  const hairM = m(s.hair);
  const top = m(s.top);
  const legs = m(s.legs);
  const feet = m(s.feet);
  const skirtM = m(s.skirtColor ?? s.top);
  const ink = m('#1a1218');

  // ---- wings and cape behind everything
  if (s.wings) wing(px, sk, m(s.wings), q.wind, Z.wingB, k);
  if (s.cape) {
    const knee = Math.max(sk.kF[1], sk.kB[1]);
    const lag = -q.wind * 7 * k;
    const back = add(sk.top, sk.p, -d.chest - 1);
    poly(px, [add(sk.neck, sk.p, -1), back, [sk.hipB[0] - 9 * k + lag, knee + 5 * k], [sk.hip[0] - 1 + lag * 0.5, knee + 3 * k], add(sk.top, sk.p, 1)], Z.cape, PT.cape, m(s.cape), { axis: (y) => [sk.hip[0] - 4 * k + lag * ((y - sk.top[1]) / 40), 8 * k] }, 1);
  }
  // ---- long hair behind the shoulders
  if (s.hairStyle === 'long' || s.hairStyle === 'flow') {
    const len = s.hairStyle === 'flow' ? 20 : 12;
    const lag = -q.wind * 3 - 1;
    const hb: P = [sk.head[0] - d.headR * 0.6, sk.head[1]];
    poly(px, [[hb[0] - 2.5 * k, hb[1] - 4 * k], [hb[0] + 3.5 * k, hb[1] - 2 * k], [hb[0] + 2 * k + lag, hb[1] + len * k], [hb[0] - 4.5 * k + lag * 1.5, hb[1] + (len - 2) * k]], Z.hairBack, PT.hair, hairM, { axis: () => [hb[0], 3.5 * k] });
  }

  // ---- back arm, shield, back leg
  limbArm(px, s, sk.sB, sk.eB, sk.hB, q.hB, Z.armB, PT.armB, 1, d);
  if (s.shield) {
    const c = sk.hB;
    ellipse(px, c[0] + 1, c[1] - 1, 5.5 * k, 7.5 * k, Z.shieldB + (q.aB > 1 ? 10 : 0), PT.shield, m(s.shield.color));
    ellipse(px, c[0] + 1, c[1] - 1, 1.6 * k, 1.6 * k, Z.shieldB + 1 + (q.aB > 1 ? 10 : 0), PT.shield, m(s.shield.accent));
    line(px, c[0] + 1, c[1] - 7 * k, c[0] + 1, c[1] + 5 * k, Z.shieldB + 1 + (q.aB > 1 ? 10 : 0), PT.shield, m(s.shield.accent), SHADE);
  }
  limbLeg(px, s, sk.hipB, sk.kB, sk.aB, sk.tB, Z.legB, PT.legB, 1, d, legs, feet);
  limbLeg(px, s, sk.hipF, sk.kF, sk.aF, sk.tF, Z.legF, PT.legF, 0, d, legs, feet);

  // ---- torso
  const chestF = add(sk.top, sk.p, d.chest * 0.85 + 0.6 * k);
  const chestB = add(sk.top, sk.p, -d.chest);
  const waistF = add(sk.hip, sk.p, d.waist);
  const waistB = add(sk.hip, sk.p, -d.waist);
  const torsoAxis = (y: number): [number, number] => {
    const t = (y - sk.top[1]) / Math.max(1, sk.hip[1] - sk.top[1]);
    return [sk.top[0] + (sk.hip[0] - sk.top[0]) * t + 0.5 * k, d.chest * (1 - t) + d.waist * t];
  };
  const torsoMat = s.armor ? m(s.armor) : top;
  poly(px, [add(sk.neck, sk.p, -2 * k), add(sk.neck, sk.p, 2 * k), chestF, waistF, waistB, chestB], Z.torso, PT.body, torsoMat, { axis: torsoAxis });
  if (s.sleeve === 'none' || s.fem) {
    // Neck and collarbone skin.
    ellipse(px, sk.neck[0] + 0.5, sk.neck[1] + 1, 2.4 * k, 2.4 * k, Z.torso + 1, PT.body, skin);
  } else ellipse(px, sk.neck[0] + 0.5, sk.neck[1], 2 * k, 1.8 * k, Z.torso + 1, PT.body, skin);
  if (s.armor) {
    // Plates: a lighter rim and a centre line.
    line(px, chestB[0] + 1, chestB[1] + 2, chestF[0] - 1, chestF[1] + 2, Z.torso + 1, PT.body, torsoMat, LIGHT);
    line(px, (chestF[0] + chestB[0]) / 2 + 1, chestF[1] + 3, (waistF[0] + waistB[0]) / 2 + 1, waistF[1] - 2, Z.torso + 1, PT.body, torsoMat, DARK);
    for (let t = 0.15; t < 0.95; t += 0.28) {
      const rv: P = [chestB[0] + (chestF[0] - chestB[0]) * t, chestB[1] + (chestF[1] - chestB[1]) * t + 3 * k];
      px.paint(Math.round(rv[0]), Math.round(rv[1]), torsoMat, LIGHT, PT.body);
      px.paint(Math.round(rv[0]) + 1, Math.round(rv[1]) + 1, torsoMat, DARK, PT.body);
    }
  }
  if (s.scales) {
    const sc = m(s.scales);
    for (let y = Math.round(sk.top[1]) + 2; y < sk.hip[1]; y += 3) for (let x = Math.round(chestB[0]) + ((y / 3) % 2 | 0); x < chestF[0]; x += 3) px.paint(x, y, sc, SHADE, PT.body);
  }

  // ---- skirt (tunic to the knee, robe to the ankle)
  if (s.skirt) {
    const robe = s.skirt === 'robe';
    const hemY = robe ? Math.max(sk.aF[1], sk.aB[1]) - 1 * k : (sk.kF[1] + sk.kB[1]) / 2 + 3 * k;
    const lo = robe ? Math.min(sk.aF[0], sk.aB[0]) : Math.min(sk.kF[0], sk.kB[0]);
    const hi = robe ? Math.max(sk.aF[0], sk.aB[0]) : Math.max(sk.kF[0], sk.kB[0]);
    const cxh = (lo + hi) / 2;
    const half = Math.min((hi - lo) / 2 + (robe ? 3.5 : 3) * k, d.waist + (robe ? 7 : 5) * k);
    const hemB: P = [Math.min(cxh - half, waistB[0] - 1 * k), hemY + 1];
    const hemF: P = [Math.max(cxh + half, waistF[0] + 1 * k), hemY];
    const skAxis = (y: number): [number, number] => {
      const t = Math.max(0, Math.min(1, (y - sk.hip[1]) / Math.max(1, hemY - sk.hip[1])));
      return [sk.hip[0] + ((hemF[0] + hemB[0]) / 2 - sk.hip[0]) * t, d.waist + ((hemF[0] - hemB[0]) / 2 - d.waist) * t];
    };
    poly(px, [add(waistB, sk.p, -0.5), add(waistF, sk.p, 0.5), hemF, [(hemF[0] + hemB[0]) / 2, hemY + 1.5], hemB], Z.skirt, PT.skirt, skirtM, { axis: skAxis });
    // Folds from the waist to the hem.
    // Folds: a shadow crease with a lit edge beside it, wider toward the hem.
    for (const f of [0.2, 0.42, 0.66, 0.86]) {
      const a = add(waistB, sk.p, d.waist * 2 * f);
      const bx = hemB[0] + (hemF[0] - hemB[0]) * f;
      for (let t = 0; t < u; t++) {
        line(px, a[0] + t, a[1] + 3 * u, bx + t, hemY - u, Z.skirt, PT.skirt, skirtM, f > 0.6 ? DARK : SHADE);
        line(px, a[0] - u + t, a[1] + 5 * u, bx - u - t, hemY - u, Z.skirt, PT.skirt, skirtM, LIGHT);
      }
    }
    if (s.trim) for (let t = 0; t < u * 1.5; t++) line(px, hemB[0] + 1, hemY - t, hemF[0] - 1, hemY - t, Z.skirt + 0.5, PT.skirt, m(s.trim), t ? BASE : LIGHT);
  }
  if (s.belt) {
    const a = add(waistB, sk.u, 1.2 * k);
    const b = add(waistF, sk.u, 1.2 * k);
    poly(px, [add(a, sk.u, 1.6 * k), add(b, sk.u, 1.6 * k), add(b, sk.u, -0.8 * k), add(a, sk.u, -0.8 * k)], Z.belt, PT.belt, m(s.belt), { axis: torsoAxis });
    // Buckle.
    const bk = add(add(b, sk.p, -2.2 * k), sk.u, 0.4 * k);
    fill(px, bk[0] - u, bk[1] - u, 2 * u, 2 * u, Z.belt + 0.5, PT.belt, m('#e8c040'), LIGHT);
  }
  if (s.sash) {
    const a = add(chestB, sk.u, -1 * k);
    const b = add(waistF, sk.u, 1 * k);
    poly(px, [a, add(a, sk.p, 3.2 * k), add(b, sk.u, 1.5 * k), add(b, sk.p, -3.4 * k)], Z.sash, PT.sash, m(s.sash), { axis: torsoAxis });
  }
  if (s.mantle) {
    const lag = -q.wind * 2;
    poly(px, [add(sk.neck, sk.p, -3 * k), add(sk.neck, sk.p, 3 * k), add(chestF, sk.u, -5 * k), [chestB[0] - 1 + lag, chestB[1] + 6 * k]], Z.mantle, PT.mantle, m(s.mantle), { axis: torsoAxis });
  }

  // ---- head
  drawHead(px, s, sk, q, d, skin, hairM, ink, m);

  // ---- front arm and weapon
  limbArm(px, s, sk.sF, sk.eF, sk.hF, q.hF, Z.armF, PT.armF, 0, d);
  if (s.weapon && s.weapon.kind !== 'none') weapon(px, s, sk, q, d, m);
  if (s.wings) wing(px, sk, m(s.wings), q.wind, Z.wingF, k, true);
  return finish(px);
}

function limbArm(px: Px, s: FigSpec, sh: P, el: P, hand: P, hs: Pose['hF'], z: number, part: number, dim: number, d: ReturnType<typeof dims>) {
  const skin = px.mat(s.skin);
  const sleeve = px.mat(s.armor && s.sleeve === 'none' ? s.skin : s.top);
  const upperM = s.sleeve === 'none' ? skin : sleeve;
  const foreM = s.sleeve === 'long' ? sleeve : skin;
  capsule(px, sh[0], sh[1], el[0], el[1], d.armR * 1.08, d.armR * 0.95, z, part, upperM, dim);
  capsule(px, el[0], el[1], hand[0], hand[1], d.armR * 0.95, d.armR * 0.82, z + 0.4, part, foreM, dim);
  if (s.sleeve === 'short') capsule(px, sh[0], sh[1], sh[0] + (el[0] - sh[0]) * 0.45, sh[1] + (el[1] - sh[1]) * 0.45, d.armR * 1.25, d.armR * 1.15, z + 0.2, part, sleeve, dim);
  if (s.sleeve === 'long') {
    // Wide cuff.
    const c: P = [el[0] + (hand[0] - el[0]) * 0.78, el[1] + (hand[1] - el[1]) * 0.78];
    ellipse(px, c[0], c[1], d.armR * 1.2, d.armR * 1.2, z + 0.5, part, sleeve, dim);
  }
  if (s.bracers) capsule(px, el[0] + (hand[0] - el[0]) * 0.45, el[1] + (hand[1] - el[1]) * 0.45, el[0] + (hand[0] - el[0]) * 0.82, el[1] + (hand[1] - el[1]) * 0.82, d.armR * 1.05, d.armR * 0.95, z + 0.6, part, px.mat(s.bracers), dim);
  const hr = d.handR * (hs === 'open' ? 1.15 : 1);
  ellipse(px, hand[0], hand[1], hr, hr * (hs === 'open' ? 1.2 : 1), z + 1, part, skin, dim);
  if (s.claws) for (const o of [-1, 0, 1]) px.set(Math.round(hand[0] + hr + 0.5), Math.round(hand[1] + o * 1.2), z + 1.2, part, px.mat(s.claws), LIGHT);
  if (hs === 'fist') for (let t = -1; t <= 1; t++) px.paint(Math.round(hand[0] + hr * 0.35), Math.round(hand[1] + t * hr * 0.45), skin, DARK, part);
}

function limbLeg(px: Px, s: FigSpec, hp: P, kn: P, an: P, toe: P, z: number, part: number, dim: number, d: ReturnType<typeof dims>, legs: number, feet: number) {
  capsule(px, hp[0], hp[1], kn[0], kn[1], d.legR * 1.12, d.legR * 0.95, z, part, legs, dim);
  capsule(px, kn[0], kn[1], an[0], an[1], d.legR * 0.95, d.legR * 0.72, z + 0.3, part, legs, dim);
  // Sandal or boot: heel at the ankle, toe forward.
  const k = d.k;
  poly(px, [[an[0] - 2 * k, an[1] - 1.5 * k], [an[0] + 1.5 * k, an[1] - 1.5 * k], [toe[0] + 0.5 * k, toe[1] - 1.8 * k], [toe[0] + 1 * k, toe[1] + 0.6 * k], [an[0] - 2.2 * k, an[1] + 2 * k]], z + 0.6, part, feet, { axis: () => [an[0], 3 * k], tilt: -0.3 }, dim);
  if (s.legs === s.skin) for (const o of [3, 6.5]) line(px, an[0] - 1.6 * k, an[1] - o * k, an[0] + 1.3 * k, an[1] - (o + 1.5) * k, z + 0.7, part, feet, SHADE);
}

function drawHead(px: Px, s: FigSpec, sk: Skel, q: Pose, d: ReturnType<typeof dims>, skin: number, hairM: number, ink: number, m: (c: string) => number) {
  const k = d.k;
  const [cx, cy] = sk.head;
  const r = d.headR;
  // Skull, jaw and nose.
  ellipse(px, cx, cy, r * 0.94, r, Z.head, PT.head, skin);
  ellipse(px, cx + 1.8 * k, cy + 2.6 * k, r * 0.62, r * 0.55, Z.head + 0.1, PT.head, skin);
  px.set(Math.round(cx + r * 0.94 + 0.4), Math.round(cy + 0.5 * k), Z.head + 0.2, PT.head, skin, BASE);
  // Ear.
  if (s.hairStyle === 'short' || s.hairStyle === 'bald' || s.hairStyle === 'curly' || s.hairStyle === 'none')
    ellipse(px, cx - 0.8 * k, cy + 1.2 * k, 1.4 * k, 1.9 * k, Z.head + 0.3, PT.head, skin, 1);
  // Beard (under the hair so the sideburns join it).
  if (s.beard) {
    const bl = s.beard === 'long' ? 9 * k : 3 * k;
    poly(px, [[cx - 0.5 * k, cy + 1 * k], [cx + r * 0.95, cy + 2.2 * k], [cx + r * 0.85, cy + r * 0.75 + bl * 0.7], [cx + 2 * k, cy + r * 0.8 + bl], [cx - 1.5 * k, cy + r * 0.5 + bl * 0.6]], Z.beard, PT.beard, hairM, { axis: () => [cx + 1, r] });
    // Mouth gap in the beard.
    line(px, cx + r * 0.55, cy + 4 * k, cx + r * 0.9, cy + 4 * k, Z.beard + 0.1, PT.beard, skin, q.expr === 'shout' ? DARK : SHADE);
    for (let o = -0.5; o < r * 0.9 / k; o += 1.6) line(px, cx + o * k, cy + r * 0.62, cx + (o + 0.4) * k, cy + r * 0.62 + bl * 0.8, Z.beard + 0.1, PT.beard, hairM, (o * 10) % 2 ? DARK : LIGHT);
  }
  // Face: eye (white, iris, glint), brow, nose, mouth; or glowing eyes in a dark face.
  const u = d.res;
  const ex = Math.round(cx + 0.36 * r);
  const ey = Math.round(cy - 0.06 * r);
  if (s.hideFace) {
    poly(px, [[cx + 0.5, cy - 3 * k], [cx + r + 1, cy - 2 * k], [cx + r + 1, cy + r], [cx + 0.5, cy + r]], Z.gear + 1, PT.head, m('#120a14'), DARK);
  }
  const white = m('#f4f0e8');
  if (s.eyes) {
    const g = m(s.eyes);
    fill(px, ex - u, ey, 3 * u, 2 * u, Z.gear + 2, PT.head, g, LIGHT);
    fill(px, ex, ey, u, u, Z.gear + 2.1, PT.head, white, LIGHT);
  } else if (q.expr === 'closed') {
    fill(px, ex - u, ey + u, 3 * u, u, Z.head + 1, PT.head, ink, BASE);
  } else if (q.expr === 'hurt') {
    line(px, ex - u, ey - u, ex + u, ey + 0.5 * u, Z.head + 1, PT.head, ink, BASE);
    line(px, ex + u, ey + 0.5 * u, ex - u, ey + 2 * u, Z.head + 1, PT.head, ink, BASE);
  } else {
    fill(px, ex - u, ey, u, 2 * u, Z.head + 1, PT.head, white, BASE);
    fill(px, ex, ey, u * 1.5, 2.5 * u, Z.head + 1, PT.head, m('#3a2214'), DARK);
    fill(px, ex, ey, Math.max(1, u / 2), Math.max(1, u / 2), Z.head + 1.1, PT.head, white, LIGHT);
    if (s.fem) fill(px, ex + u, ey - u, u, u, Z.head + 1, PT.head, ink, BASE);
  }
  if (!s.hideFace) {
    const angry = q.expr === 'focus' || q.expr === 'shout';
    for (let t = 0; t < Math.max(1, u * 0.75); t++) line(px, ex - 1.4 * u, ey - (angry ? 2.2 : 1.8) * u + t, ex + 1.8 * u, ey - 1.5 * u + t, Z.head + 1, PT.head, hairM, DARK);
    // Nose tip and its shadow.
    fill(px, cx + r * 0.92, cy + 0.12 * r, u, u, Z.head + 0.2, PT.head, skin, BASE);
    fill(px, cx + r * 0.78, cy + 0.32 * r, u, Math.max(1, u / 2), Z.head + 0.3, PT.head, skin, SHADE);
    if (s.fem) fill(px, ex - u, ey + 3 * u, 2 * u, u, Z.head + 0.4, PT.head, m('#e88a8a'), BASE);
    if (!s.beard) {
      const my = Math.round(cy + 0.5 * r);
      if (q.expr === 'shout' || q.expr === 'happy') {
        fill(px, ex, my, 2 * u, 1.5 * u, Z.head + 1, PT.head, ink, BASE);
        fill(px, ex, my + u, 2 * u, Math.max(1, u / 2), Z.head + 1.1, PT.head, m('#c8404a'), BASE);
      } else fill(px, ex + u * 0.5, my, 2 * u, Math.max(1, u * 0.75), Z.head + 1, PT.head, skin, DARK);
      if (s.fem) fill(px, ex + u, my, u, u, Z.head + 1.1, PT.head, m('#c8505a'), BASE);
    }
  }
  // Hair cap and its style.
  const style = s.hairStyle;
  if (style !== 'bald' && style !== 'none') {
    const face = (x: number, y: number) => !(x > cx - 0.2 * k && y > cy - 3 * k);
    ellipse(px, cx - 0.9 * k, cy - 1.4 * k, r + 0.6 * k, r * 0.95, Z.hair, PT.hair, hairM, 0, face);
    if (style === 'curly' || style === 'wavy')
      for (let a = -2.6; a <= 0.6; a += 0.55) {
        const bx = cx - 1 * k + Math.cos(a) * (r + 0.4 * k);
        const by = cy - 1.4 * k + Math.sin(a) * (r * 0.92);
        ellipse(px, bx, by, 2.1 * k, 2.1 * k, Z.hair, PT.hair, hairM, 0, face);
      }
    // Fringe over the forehead and the strands.
    poly(px, [[cx + 0.5 * k, cy - r + 0.5], [cx + r * 0.95, cy - 4.2 * k], [cx + r * 0.55, cy - 3 * k], [cx + 0.2 * k, cy - 3.4 * k]], Z.hair + 0.2, PT.hair, hairM, { axis: () => [cx, r] });
    line(px, cx - 3 * k, cy - r + 2, cx + 1 * k, cy - 4 * k, Z.hair + 0.3, PT.hair, hairM, SHADE);
    // Sheen across the top of the hair, and a few strands.
    for (let a = -2.3; a < -0.9; a += 0.08) {
      const hx = cx - 0.9 * k + Math.cos(a) * r * 0.72;
      const hy = cy - 1.4 * k + Math.sin(a) * r * 0.66;
      px.paint(Math.round(hx), Math.round(hy), hairM, LIGHT, PT.hair);
    }
    for (const o of [-0.55, -0.15]) line(px, cx + o * r, cy - r * 0.75, cx + (o - 0.25) * r, cy - r * 0.1, Z.hair + 0.3, PT.hair, hairM, DARK);
  }
  const g = s.head;
  if (g) headGear(px, g, cx, cy, r, k, q, m);
}

function headGear(px: Px, g: NonNullable<FigSpec['head']>, cx: number, cy: number, r: number, k: number, q: Pose, m: (c: string) => number) {
  const c = m(g.color);
  const a = m(g.accent ?? g.color);
  const z = Z.gear;
  switch (g.kind) {
    case 'crown': {
      const y0 = cy - r + 1.5 * k;
      poly(px, [[cx - r * 0.95, y0], [cx + r * 0.95, y0], [cx + r * 0.95, y0 + 3 * k], [cx - r * 0.95, y0 + 3 * k]], z, PT.gear, c, { axis: () => [cx, r] });
      for (const t of [-0.75, -0.2, 0.35, 0.85]) {
        const x = cx + t * r;
        poly(px, [[x - 1.6 * k, y0 + 0.5], [x, y0 - 3.5 * k], [x + 1.6 * k, y0 + 0.5]], z, PT.gear, c, LIGHT);
      }
      px.set(Math.round(cx + 0.3 * r), Math.round(y0 + 1.5 * k), z + 1, PT.gear, a, LIGHT);
      break;
    }
    case 'band':
      line(px, cx - r, cy - r * 0.45, cx + r * 0.9, cy - r * 0.6, z, PT.gear, c, LIGHT);
      line(px, cx - r, cy - r * 0.45 + 1, cx + r * 0.9, cy - r * 0.6 + 1, z, PT.gear, c, BASE);
      break;
    case 'tiara':
      line(px, cx - r * 0.5, cy - r * 0.7, cx + r * 0.9, cy - r * 0.55, z, PT.gear, c, LIGHT);
      poly(px, [[cx + r * 0.3, cy - r * 0.62], [cx + r * 0.45, cy - r - 2 * k], [cx + r * 0.6, cy - r * 0.6]], z, PT.gear, c, LIGHT);
      px.set(Math.round(cx + r * 0.45), Math.round(cy - r * 0.75), z + 1, PT.gear, a, LIGHT);
      break;
    case 'helmet':
    case 'plumes':
      ellipse(px, cx - 0.4 * k, cy - 1.8 * k, r + 1.2 * k, r * 0.95, z, PT.gear, c, 0, (x, y) => y < cy - 0.32 * r || (x < cx - 0.1 * r && y < cy + 0.2 * r));
      for (let t = 0; t < k / 2; t++) line(px, cx - r - 1, cy - 0.32 * r - t, cx + r + 1, cy - 0.32 * r - t, z + 0.5, PT.gear, c, t ? LIGHT : DARK);
      if (g.kind === 'plumes')
        for (let t = -0.8; t <= 0.81; t += 0.4) {
          const x = cx + t * r;
          capsule(px, x, cy - r * 0.8, x - 0.5 * k - q.wind, cy - r - 6 * k, 1.1 * k, 0.8 * k, z - 0.5, PT.gear, a);
        }
      else capsule(px, cx - r, cy - r * 0.95, cx + r * 0.5, cy - r - 2 * k, 1.2 * k, 1 * k, z + 0.6, PT.gear, a);
      break;
    case 'hood':
      ellipse(px, cx - 1 * k, cy - 0.4 * k, r + 2.4 * k, r + 2 * k, z, PT.gear, c, 0, (x, y) => !(x > cx + 1.8 * k && y > cy - 3.2 * k && y < cy + r + 1));
      poly(px, [[cx - r - 2 * k, cy], [cx - 1, cy + r], [cx - 2 * k, cy + r + 6 * k], [cx - r - 4 * k, cy + r + 5 * k]], z - 0.5, PT.gear, c, { axis: () => [cx - r, r] });
      break;
    case 'turban':
      ellipse(px, cx - 0.6 * k, cy - r * 0.45, r + 1.4 * k, r * 0.72, z, PT.gear, c, 0, (_x, y) => y < cy - 1.2 * k);
      for (const o of [-2.2, 0.4]) line(px, cx - r, cy - r * 0.45 + o * k, cx + r, cy - r * 0.75 + o * k, z + 0.5, PT.gear, c, SHADE);
      px.set(Math.round(cx + r * 0.6), Math.round(cy - r * 0.8), z + 1, PT.gear, a, LIGHT);
      break;
    case 'kidaris':
      poly(px, [[cx - r * 0.85, cy - r + 1.5 * k], [cx + r * 0.85, cy - r + 1.5 * k], [cx + r * 0.75, cy - r - 8 * k], [cx - r * 0.75, cy - r - 8 * k]], z, PT.gear, c, { axis: () => [cx, r * 0.8] });
      for (const o of [-2, -5.5]) line(px, cx - r * 0.8, cy - r + o * k, cx + r * 0.8, cy - r + o * k, z + 0.5, PT.gear, a, LIGHT);
      break;
    case 'nemes':
      // Striped royal headcloth falling to the shoulders.
      ellipse(px, cx - 0.6 * k, cy - 1.2 * k, r + 1.2 * k, r, z, PT.gear, c, 0, (x, y) => !(x > cx + 1.4 * k && y > cy - 2.6 * k));
      poly(px, [[cx - r - 1, cy - 1], [cx - 1 * k, cy + 1], [cx - 1 * k, cy + r + 5 * k], [cx - r - 3 * k, cy + r + 4 * k]], z, PT.gear, c, { axis: () => [cx - r * 0.6, r] });
      for (let o = -r + 1; o < r + 4 * k; o += 2.5 * k) line(px, cx - r - 2, cy + o, cx - 1 * k, cy + o, z + 0.5, PT.gear, a, BASE);
      line(px, cx - r, cy - r * 0.55, cx + r * 0.9, cy - r * 0.55, z + 0.6, PT.gear, a, LIGHT);
      break;
    case 'horns':
      for (const [bx, dx] of [
        [-0.5, -1],
        [0.4, 1],
      ] as const) {
        const x = cx + bx * r;
        capsule(px, x, cy - r * 0.7, x + dx * 2 * k, cy - r - 4 * k, 1.6 * k, 1.1 * k, z, PT.gear, c);
        capsule(px, x + dx * 2 * k, cy - r - 4 * k, x + dx * 4 * k, cy - r - 7 * k, 1.1 * k, 0.6 * k, z, PT.gear, c);
      }
      break;
  }
}

function weapon(px: Px, s: FigSpec, sk: Skel, q: Pose, d: ReturnType<typeof dims>, m: (c: string) => number) {
  const w = s.weapon!;
  const c = m(w.color);
  const acc = m(w.accent ?? w.color);
  const k = d.k;
  const h = sk.hF;
  const v = dir(q.wpn);
  const z = Z.wpn;
  const along = (len: number): P => add(h, v, len);
  switch (w.kind) {
    case 'staff':
    case 'crook': {
      const a = along(-12 * k);
      const b = along(26 * k);
      rod(px, a[0], a[1], b[0], b[1], 1.05 * k, z, PT.wpn, c);
      if (w.kind === 'crook') {
        // Shepherd's hook at the top end.
        const pp: P = [v[1], -v[0]];
        const c1 = add(b, v, 2.5 * k);
        const c2 = add(add(b, v, 4 * k), pp, 3 * k);
        const c3 = add(add(b, v, 2 * k), pp, 5.5 * k);
        capsule(px, b[0], b[1], c1[0], c1[1], 1.05 * k, 1.05 * k, z, PT.wpn, c);
        capsule(px, c1[0], c1[1], c2[0], c2[1], 1.05 * k, 1.05 * k, z, PT.wpn, c);
        capsule(px, c2[0], c2[1], c3[0], c3[1], 1.05 * k, 1 * k, z, PT.wpn, c);
      } else ellipse(px, b[0], b[1], 1.8 * k, 1.8 * k, z, PT.wpn, acc);
      break;
    }
    case 'spear': {
      const a = along(-14 * k);
      const b = along(24 * k);
      rod(px, a[0], a[1], b[0], b[1], 0.9 * k, z, PT.wpn, c);
      const tip = add(b, v, 6 * k);
      const pp: P = [v[1], -v[0]];
      poly(px, [add(b, pp, 2 * k), tip, add(b, pp, -2 * k), add(b, v, -1.5 * k)], z + 0.5, PT.wpn, acc, LIGHT);
      break;
    }
    case 'sword': {
      const b = along(17 * k);
      const pp: P = [v[1], -v[0]];
      poly(px, [add(add(h, v, 2 * k), pp, 1.3 * k), add(b, pp, 1 * k), add(b, v, 2.5 * k), add(b, pp, -1 * k), add(add(h, v, 2 * k), pp, -1.3 * k)], z, PT.wpn, acc, { axis: () => [h[0], 2] });
      capsule(px, add(h, pp, 3.2 * k)[0] + v[0] * 1.5, add(h, pp, 3.2 * k)[1] + v[1] * 1.5, add(h, pp, -3.2 * k)[0] + v[0] * 1.5, add(h, pp, -3.2 * k)[1] + v[1] * 1.5, 0.9 * k, 0.9 * k, z + 0.5, PT.wpn, c);
      break;
    }
    case 'oar': {
      const a = along(-20 * k);
      const b = along(14 * k);
      rod(px, a[0], a[1], b[0], b[1], 1 * k, z, PT.wpn, c);
      const pp: P = [v[1], -v[0]];
      const e = add(a, v, -6 * k);
      poly(px, [add(a, pp, 1.2 * k), add(e, pp, 2.8 * k), add(e, v, -2 * k), add(e, pp, -2.8 * k), add(a, pp, -1.2 * k)], z, PT.wpn, c, { axis: () => [a[0], 3] });
      break;
    }
    case 'scepter': {
      const a = along(-3 * k);
      const b = along(11 * k);
      rod(px, a[0], a[1], b[0], b[1], 0.9 * k, z, PT.wpn, c);
      ellipse(px, b[0] + v[0] * 1.5, b[1] + v[1] * 1.5, 2.2 * k, 2.2 * k, z + 0.5, PT.wpn, acc);
      break;
    }
    case 'torch': {
      const b = along(10 * k);
      rod(px, h[0] - v[0] * 2, h[1] - v[1] * 2, b[0], b[1], 1.1 * k, z, PT.wpn, c);
      const f = add(b, v, 2.5 * k);
      ellipse(px, f[0], f[1], 2.6 * k, 3.4 * k, z + 0.5, PT.wpn, m('#ff8a2a'));
      ellipse(px, f[0], f[1] + 0.8, 1.3 * k, 1.8 * k, z + 0.6, PT.wpn, m('#ffe070'));
      break;
    }
    case 'trumpet': {
      const b = along(13 * k);
      capsule(px, h[0], h[1], b[0], b[1], 0.8 * k, 1.3 * k, z, PT.wpn, c);
      ellipse(px, b[0], b[1], 2.4 * k, 2.4 * k, z + 0.5, PT.wpn, c);
      break;
    }
    case 'scroll': {
      const pp: P = [v[1], -v[0]];
      const a = add(h, pp, 4 * k);
      const b = add(h, pp, -4 * k);
      capsule(px, a[0], a[1], b[0], b[1], 1.6 * k, 1.6 * k, z, PT.wpn, c);
      for (const e of [a, b]) ellipse(px, e[0], e[1], 1.3 * k, 1.3 * k, z + 0.5, PT.wpn, acc);
      break;
    }
    case 'sling': {
      // Cord from the hand to the leather pouch.
      const e = add(h, v, 9 * k);
      line(px, h[0], h[1], e[0], e[1], z, PT.wpn, c, BASE);
      line(px, h[0] + 1, h[1], e[0] + 1, e[1], z, PT.wpn, c, SHADE);
      ellipse(px, e[0], e[1], 2 * k, 1.6 * k, z + 0.5, PT.wpn, acc);
      break;
    }
  }
}

function wing(px: Px, sk: Skel, mat: number, flap: number, z: number, k: number, front = false) {
  const base: P = add(sk.top, sk.p, -1.5 * k);
  const f = (front ? 0.8 : 1) * k;
  const lift = flap * 5;
  const sx = front ? -3 : 0;
  const dim = front ? 0 : 1;
  // Arm of the wing (coverts), then three rows of long feathers fanning down and back.
  poly(px, [base, [base[0] - 4 * f + sx, base[1] - (13 + lift) * f], [base[0] - 14 * f + sx, base[1] - (16 + lift) * f], [base[0] - 20 * f + sx, base[1] - (10 + lift * 0.6) * f], [base[0] - 10 * f + sx, base[1] - 4 * f]], z + 0.4, PT.wing, mat, { axis: () => [base[0] - 9 * f, 10 * f], tilt: -0.6 }, dim);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const x0 = base[0] - (4 + t * 16) * f + sx;
      const y0 = base[1] - (12 + lift) * f * (1 - t * 0.5) + r * 6 * f - (1 - t) * 2;
      const len = (8 + r * 3 + t * 3) * f;
      capsule(px, x0, y0, x0 - 3 * f * (0.5 + t), y0 + len, 2.1 * f, 1.4 * f, z + r * 0.1 - 0.3, PT.wing + 1 + r, mat, dim + (r === 2 ? 1 : 0));
    }
  }
}

/** Neutral pose (all limbs at rest). */
export const REST: Pose = { x: 0, y: 0, rot: 0, lean: 0, tilt: 0, aF: 0.1, eF: 0.2, aB: -0.1, eB: 0.2, lF: 0.12, kF: 0.05, lB: -0.12, kB: 0.05, wpn: Math.PI, hF: 'fist', hB: 'fist', wind: 0, expr: 'neutral' };
