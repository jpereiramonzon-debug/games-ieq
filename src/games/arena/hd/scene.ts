/**
 * Films a fight with the 3D fighters: reads the state of the engine every frame and decides the
 * camera, the lights, the effects of each blow and the scenes of the supremes. It only draws; the
 * engine never waits for it.
 */
import { FLOOR, LANDING, SQUAT, type Fight, type FState, type Shot, type Spark, type Strike } from '../engine';
import type { StageId } from '../fighters';
import { frameOf } from '../draw';
import { ANIM_DEFS, EXTRA_DEFS, type AnimName, type ExtraName } from '../px/anims';
import { movesOf, type FxStyle } from '../moves';
import { CINE, CINE_FREEZE, CINE_WIND, kitOf, skillOf } from '../kits';
import { ArenaGL, FX, PART, type Cam, type Light, type Shot3D } from './gl';
import { forget, loadSheet, picture, type Frame, type Sheet3D } from './assets';
import { between, pace, type Skel } from './morph';
import { PLACES } from './places';
import { PROPS, type Prop } from './props';
import { ULTS, type Act, type Stagehand } from './ults';

type RGB = readonly [number, number, number];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (v: number) => {
  const k = clamp(v, 0, 1);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rand = Math.random;
const memo = new Map<string, RGB>();
/** Colour of a hex string as light. */
export function rgb(h: string): RGB {
  let c = memo.get(h);
  if (!c) {
    const p = (i: number) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2;
    memo.set(h, (c = [p(1), p(3), p(5)]));
  }
  return c;
}
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const WHITEISH: RGB = [0.9, 0.92, 1];
const DUST: RGB = [0.34, 0.27, 0.19];
const FIRE: RGB = [1, 0.42, 0.1];
const WATER: RGB = [0.5, 0.85, 1];
/** Width of the pictures of the places. */
const WIDE = 480;

/** What to draw of a fighter in this frame: two pictures, how much of the second, and the pose both are bent into. */
interface Posed {
  sheet: Sheet3D;
  a: Frame;
  b?: Frame;
  mix: number;
  pose?: Skel;
  l: ReturnType<typeof frameOf>;
  at: number;
}
interface Mem {
  /** Last positions, for the blur and the afterimages. */
  px: number;
  py: number;
  ghosts: { l: ReturnType<typeof frameOf>; x: number; y: number; face: number; at: number }[];
  swing: object | null;
  air: boolean;
  step: number;
  mode: string;
  t: number;
  /** The animation showing, since when, its last frame and the one before it, to melt one into the other. */
  anim: string;
  since: number;
  cur?: Frame;
  from?: Frame;
  i: number;
  posed?: Posed;
  /** The pose shown when the last change of animation began. */
  was?: Skel;
  /** Speed followed a beat late: what the body still feels of the last move. */
  lag: number;
  bend: [number, number, number];
  /** Cloth and hair: where they are, how fast they swing, and the neck they hang from. */
  sway: [number, number, number, number];
  swingV: [number, number];
  neck?: [number, number];
}

/** Who else appears in a supreme (small sheets with only the poses it needs). */
const GUEST: Record<string, string> = { davi: 'golias-m', daniel: 'gabriel-m' };
/** Pictures come out in the middle of the frame: feet near the bottom, whatever the zoom. */
const BASE = 172;

export class FightScene implements Stagehand {
  readonly gl: ArenaGL;
  ready = false;
  private far: ImageBitmap | null = null;
  private mid: ImageBitmap | null = null;
  private floor: ImageBitmap | null = null;
  private props: ImageBitmap | null = null;
  private sheets = new Map<string, Sheet3D>();
  /** Everything arrived (or gave up): the fight may start. */
  settled = false;
  private dead = false;
  private cam: Cam = { x: 0, y: 90, z: 1 };
  private lights: Light[] = [];
  private seenS = new WeakSet<object>();
  private seenR = new WeakSet<object>();
  private seenK = new WeakSet<object>();
  private mem = new WeakMap<FState, Mem>();
  private airAcc = 0;
  private punch = 0;
  /** The place dims a little while a special is on, so its light reads even at midday. */
  private hush = 0;
  private cineN = 0;
  private cineRef: object | null = null;
  private t = 0;

  constructor(
    cv: HTMLCanvasElement,
    private ids: [string, string],
    private stage: StageId,
  ) {
    this.gl = new ArenaGL(cv);
    const extra = ids.map((i) => GUEST[i]).filter(Boolean);
    void Promise.all([Promise.all([...ids, ...extra].map(loadSheet)), ...['far', 'mid', 'floor'].map((l) => picture(`places/${stage}-${l}`)), picture('props')]).then(([sheets, far, mid, floor, props]) => {
      if (this.dead) return;
      if (!sheets[0] || !sheets[1] || !far || !mid || !floor || !props) return void (this.settled = true);
      for (const s of sheets) if (s) this.sheets.set(s.id, s);
      for (const p of [far, mid]) this.gl.soft.add(p);
      this.far = far;
      this.mid = mid;
      this.floor = floor;
      this.props = props;
    });
  }
  dispose() {
    this.dead = true;
    this.gl.dispose();
  }
  /** Uploads one picture per frame until everything is on the graphics card. */
  warm() {
    if (this.ready) return !this.gl.lost;
    if (!this.far || !this.mid || !this.floor || !this.props) return false;
    const all = [...this.sheets.values()];
    if (this.gl.preload([this.far, this.mid, this.floor, this.props, ...all.flatMap((s) => [...s.color, ...s.normal])])) {
      this.ready = this.settled = true;
      all.forEach(forget);
    }
    return this.ready;
  }

  // ---------------------------------------------------------------- helpers

  actor(id: string) {
    return this.sheets.get(id);
  }
  settle() {
    this.gl.flush(this.props);
  }
  light(x: number, y: number, r: number, k: number, c: RGB) {
    if (k > 0.01) this.lights.push({ x, y, r, k, c });
  }
  prop(p: Prop, x: number, y: number, k = 1, rot = 0, a = 1, tint: RGB = [1, 1, 1], flip = 1) {
    const [u, v, w, h, hw, hh] = PROPS[p];
    this.gl.fx(FX.prop, x, y, hw * k * flip, hh * k, mul(tint, PLACES[this.stage].key), a, rot, [u, v, w, h]);
  }
  spray(n: number, x: number, y: number, v: number, c: RGB, o: { kind?: number; up?: number; life?: number; size?: number; spread?: number; dir?: number; a?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? rand() * Math.PI * 2 : o.dir + (rand() - 0.5) * (o.spread ?? 1.2);
      const s = v * (0.35 + rand() * 0.9);
      this.gl.spawn(o.kind ?? PART.spark, x + (rand() - 0.5) * 4, y + (rand() - 0.5) * 4, Math.cos(a) * s, Math.sin(a) * s - (o.up ?? 0), (o.life ?? 0.45) * (0.6 + rand() * 0.7), (o.size ?? 1.1) * (0.6 + rand() * 0.8), c, o.a ?? 1);
    }
  }
  dust(x: number, n: number, v: number, dir = 0, size = 5) {
    const c = mul(DUST, PLACES[this.stage].key);
    // Thrown out from under the feet to both sides, so it never hides who stands there.
    const a = 0.3 * Math.min(1, Math.sqrt(5 / n));
    for (let i = 0; i < n; i++) {
      const side = dir || (i % 2 ? 1 : -1);
      this.gl.spawn(PART.dust, x + side * (dir ? rand() * 8 - 4 : 6 + rand() * 10), FLOOR + 1 - rand() * 3, side * v * (0.3 + rand() * 0.8), -4 - rand() * 9, 0.4 + rand() * 0.4, size * (0.5 + rand() * 0.6), c, a);
    }
  }

  // ---------------------------------------------------------------- one frame

  /** Draws the fight and returns the camera, so texts can be written over the right place. */
  draw(f: Fight, w: number, t: number, dt: number, ms: number, narrow: boolean): Cam {
    const gl = this.gl;
    this.t = t;
    gl.t = t;
    const place = PLACES[this.stage];
    const c = f.cine;
    if (c !== this.cineRef && (!c || !this.cineRef || c.by !== (this.cineRef as typeof c).by || c.t < 0.1)) this.cineN = 0;
    this.cineRef = c;
    const e = c ? c.t - CINE_WIND : -1;
    const run = !!c && c.res === 'hit';
    // Colours of the room during a supreme: the place goes dark around it.
    const kit = c ? kitOf(c.id) : null;
    const casting = f.shots.length + f.strikes.length > 0 || f.a.mode === 'special' || f.b.mode === 'special';
    this.hush += ((casting ? 0.3 * (0.4 + 0.6 * place.key) : 0) - this.hush) * Math.min(1, dt * 7);
    const dark = Math.max(this.hush, clamp(f.darken * 0.6, 0, 0.62), c ? 0.6 * ease(c.t / 0.25) * (run ? 1 - ease((e - CINE[c.id].dur + 0.35) / 0.35) : 1) : 0);
    const gray = c?.id === 'ester' && run ? ease(e / 0.15) * (1 - ease((e - 1.35) / 0.2)) * 0.85 : 0;

    const cam = this.camera(f, w, dt, narrow);
    this.lights = [];
    // ------ what the effects need first: lights (queued effects are drawn later, in order)
    this.ambient(place, w, t, dt);
    for (const s of [f.a, f.b]) {
      this.give(f, s, t, dt);
      this.motion(s, t);
    }
    this.sparks(f);
    this.gatherLights(f, t);
    if (c && kit) this.light(f[c.by].x, f[c.by].y - 60 * f[c.by].size, 150, c.t < CINE_WIND ? 0.4 + c.t : 0.5, rgb(kit.u.glow));

    gl.begin(w, cam, this.lights, t, ms);
    // What is far follows the camera, so it seems to move less.
    const pan = cam.x - w / 2;
    const x0 = w / 2 - WIDE / 2;
    const act = c && run ? this.act(f, e) : null;
    const u = c ? ULTS[c.id] : undefined;
    const mood = c?.id === 'jose' ? ([0.5, 0.55, 0.95] as RGB) : u?.tint;
    const in_ = act ? ease(e / 0.3) * (1 - act.after) : 0;
    const tint: RGB = mood && run ? [lerp(1, mood[0], in_), lerp(1, mood[1], in_), lerp(1, mood[2], in_)] : [1, 1, 1];
    // A little out of focus, greyer and darker than the fighters: they are what matters.
    const near = clamp((cam.z - 1) * 1.5, 0, 1.6);
    const o = { dim: Math.max(dark, 0.1 + 0.1 * place.key), gray: Math.max(gray, 0.2), tint };
    gl.layer(this.far!, x0 + pan * 0.6, 0, x0 + pan * 0.6 + WIDE, 180.5, { ...o, heat: place.heat * 0.5, lit: 0.35, soft: 0.6 + near * 1.3 });
    if (c && run) this.cineBack(f, e, w);
    if (act) u?.back?.(act);
    gl.flush(this.props);
    const mx = x0 + pan * 0.1;
    gl.layer(this.floor!, x0, 0, x0 + WIDE, 180.5, { ...o, dim: Math.max(dark, 0.06), lit: 1.05 });
    gl.layer(this.mid!, mx, 0, mx + WIDE, 180.5, { ...o, lit: 0.9, soft: near * 0.7 });
    this.fires(place, mx, t);
    for (const [x, lean, k] of place.shafts) gl.fx(FX.beam, w * x + lean * 60 + Math.sin(t * 0.2 + x * 9) * 3, 70, 26, 130, place.shaft, k * 0.7 * (1 - dark) * (0.85 + 0.15 * Math.sin(t * 0.7 + x * 20)), -lean, [0, 0], x * 10);
    // ------ behind the fighters
    for (const s of f.strikes) this.strikeBack(s, t);
    if (c) this.cineFloor(f, e);
    if (act) u?.floor?.(act);
    gl.flush(this.props);
    // ------ the fighters: shadow, mirror, body
    const order = [f.a, f.b].sort((p, q) => (p.mode === 'attack' || p.mode === 'special' ? 1 : 0) - (q.mode === 'attack' || q.mode === 'special' ? 1 : 0));
    for (const s of order) this.shadow(f, s, t, place.mirror, place.sun);
    for (const s of order) this.fighter(f, s, t, dt, place.tint, place.rim, dark);
    // ------ in front
    for (const s of f.strikes) this.strike(s, t);
    for (const p of f.shots) this.shot(p, t);
    for (const s of [f.a, f.b]) this.around(f, s, t);
    for (const g of f.rings) {
      const a = g.life / g.max;
      const flat = g.y >= FLOOR - 1;
      gl.fx(FX.ring, g.x, g.y, g.r * 1.15, flat ? g.r * 0.26 : g.r * 1.15, mul(rgb(g.color), 1.4), a * a, 0, [0.22]);
    }
    if (c && !u) this.cineFront(f, e, w);
    if (act && u) {
      if (act.hit) this.punch = act.end ? 2 : 0.8;
      u.front(act);
    }
    gl.flush(this.props);
    gl.particles();
    // ------ impact frames and grade
    this.punch = Math.max(0, this.punch - dt * 7);
    if (f.hitstop > 0.07) this.punch = Math.max(this.punch, clamp(f.hitstop * 9, 0, 1.5));
    const v = c && run ? c.x : (f.a.x + f.b.x) / 2;
    gl.end({ punch: this.punch, ctr: [clamp(0.5 + ((v - cam.x) * cam.z) / w, 0.1, 0.9), 0.5], flash: clamp(f.screenFlash, 0, 1) * (f.cine ? 0.3 : 0.45), flashC: rgb(f.screenColor).map(Math.sqrt) as unknown as RGB });
    return cam;
  }

  /** What a scene needs to know about this frame. Counts the blows, so it is asked once per frame. */
  private act(f: Fight, e: number): Act {
    const c = f.cine!;
    const s = f[c.by];
    const o = c.by === 'a' ? f.b : f.a;
    const { ticks } = CINE[c.id];
    const last = ticks[ticks.length - 1];
    const u = kitOf(c.id)!.u;
    const hit = ULTS[c.id] ? this.beat(e, ticks) : 0;
    if (e < last || !this.mark) this.mark = o.x;
    const x = c.x === this.markOf ? this.mark : (this.mark = o.x);
    this.markOf = c.x;
    return { S: this, g: this.gl, e, t: this.t, x, chest: o.y - 48 * o.size, s, o, face: s.x <= c.x ? 1 : -1, col: rgb(u.color), glow: rgb(u.glow), ticks, last, hit, end: hit === ticks.length, after: clamp((e - last) / 0.35, 0, 1) };
  }

  /** Follows both fighters, leans in when they are close, and frames the supremes. */
  private camera(f: Fight, w: number, dt: number, narrow: boolean): Cam {
    const { a, b, cine: c } = f;
    const gap = Math.abs(a.x - b.x);
    const big = Math.max(a.size, b.size);
    // Close: a fighter takes most of the height. It only opens as much as the two need to stay inside.
    const close = 1.76 / (1 + (big - 1) * 0.8);
    const vis = w * this.crop;
    let z = clamp(vis / (gap + (narrow ? 62 : 84) * big), narrow ? 1 : 1.18, close);
    let x = (a.x + b.x) / 2;
    let base = BASE;
    let speed = 5;
    // Where the feet are about to be: the camera is already open when the head gets there.
    const soon = (s: FState) => (s.y < FLOOR - 1 ? s.y + Math.min(0, s.vy) * 0.12 : s.y);
    const high = Math.min(soon(a), soon(b));
    // Jumps and throws: opens enough for the highest head and the floor to stay in the picture.
    if (high < FLOOR - 2) {
      base -= Math.min(5, (FLOOR - 2 - high) * 0.2);
      z = Math.max(1.02, Math.min(z, 180 / (base - high + 84 * (a.y < b.y ? a.size : b.size))));
      speed = 13;
    }
    const down = a.mode === 'down' ? a : b.mode === 'down' ? b : null;
    if (down) {
      // A lying body takes its whole height sideways, away from the foe.
      const away = down.x - (down === a ? b : a).x;
      const edge = down.x + Math.sign(away || 1) * 62 * down.size;
      const other = (down === a ? b : a).x - Math.sign(away || 1) * 26;
      x = (edge + other) / 2;
      z = Math.min(z, clamp(vis / (Math.abs(edge - other) + 10), narrow ? 1 : 1.12, close));
      base += 3;
    }
    if (f.phase === 'intro') {
      const e = f.entrance;
      const p = f.phaseT;
      if (e && p < e) {
        // The entrance: each one alone in the frame, the camera sliding by.
        const second = p > e / 2;
        const s = second ? b : a;
        const q = (second ? p - e / 2 : p) / (e / 2);
        this.cam = { x: s.x + s.face * lerp(2, 12, q), y: s.y - 50 * s.size, z: (1.9 + 0.22 * q) / s.size };
        this.cut = true;
        return this.frame(f, w, true);
      }
      if (this.cut) {
        this.cut = false;
        this.cam = { x: w / 2, y: 100, z: 1.3 };
      }
      speed = 3;
    }
    if (f.phase === 'ko') {
      const l = f.roundWinner === a ? b : a;
      if (f.phaseT < 1.5) {
        z = Math.min(1.95, 2 / l.size);
        x = lerp(l.x, x, 0.25);
        speed = 6;
      } else if (f.roundWinner) {
        z = close;
        x = f.roundWinner.x;
        speed = 3;
      }
    }
    if (f.phase === 'over' && f.winner) {
      // Room for raised arms.
      z = close * 0.86;
      x = f.winner.x;
      speed = 2.5;
    }
    let y = base - 90 / z;
    if (c) {
      const s = f[c.by];
      const e = c.t - CINE_WIND;
      if (c.t < CINE_FREEZE + 0.1) {
        z = 2.25 / s.size;
        x = s.x + s.face * 8;
        y = s.y - 54 * s.size;
        speed = 11;
      } else if (e < 0) {
        z = 1.42;
        y = base - 90 / z;
        speed = 9;
      } else if (c.res === 'hit') {
        const last = CINE[c.id].ticks[CINE[c.id].ticks.length - 1];
        const wide = ULTS[c.id] ? !!ULTS[c.id].wide : c.id !== 'pedro' && c.id !== 'ester';
        const o = c.by === 'a' ? b : a;
        const early = e < last - 0.15;
        z = early ? (wide ? 1.12 + e * 0.12 : 1.38 + e * 0.12) : wide ? 1.4 : 1.6;
        x = early ? c.x + (s.x - c.x) * 0.22 : c.x;
        if (narrow && early) {
          // Both have to fit in the narrow picture.
          z = clamp(vis / (Math.abs(s.x - c.x) + 62), 1, z);
          x = (c.x + s.x) / 2;
        }
        y = early && wide ? 92 : Math.min(base - 90 / z, o.y - 30);
        speed = 7;
      }
    }
    const k = 1 - Math.exp(-dt * speed);
    const m = this.cam;
    if (!m.x) Object.assign(m, { x, y, z });
    m.x += (x - m.x) * k;
    m.y += (y - m.y) * k;
    m.z += (z - m.z) * k;
    // Blows push the camera towards the one who took them.
    this.kick += (0 - this.kick) * Math.min(1, dt * 9);
    if (f.hitstop > 0.05) this.kick = Math.max(this.kick, clamp(f.hitstop * 0.55, 0, 0.09));
    return this.frame(f, w, false);
  }
  /** Part of the canvas that is on the screen (upright phones cut the sides). */
  crop = 1;
  private kick = 0;
  /** Where the foe was at the last blow, and of which supreme. */
  private mark = 0;
  private markOf = NaN;
  private cut = false;

  /** The camera of this frame: shaken by the blows and never past the edge of the picture. */
  private frame(f: Fight, w: number, still: boolean): Cam {
    const m = this.cam;
    const z = m.z * (1 + this.kick);
    const hw = (w * this.crop) / 2 / z;
    const hh = 90 / z;
    const sh = still ? 0 : f.shake * 0.36;
    const sx = Math.sin(this.t * 91) * sh;
    const sy = Math.cos(this.t * 113) * sh * 0.7;
    return { x: clamp(m.x, hw - 24, w - hw + 24) + sx, y: clamp(m.y + sy, hh, 180 - hh), z: Math.max(z, 1 + sh * 0.006) };
  }

  /** Flames and what floats in the air of the place. */
  private ambient(place: (typeof PLACES)[StageId], w: number, t: number, dt: number) {
    this.airAcc += dt * { dust: 7, embers: 12, fireflies: 3, ash: 9, sand: 16, motes: 6 }[place.air];
    while (this.airAcc > 1) {
      this.airAcc--;
      const x = rand() * (w + 40) - 20;
      const g = this.gl;
      if (place.air === 'embers') g.spawn(PART.spark, x, 170, (rand() - 0.5) * 20, -70 - rand() * 60, 1.4 + rand(), 0.7 + rand() * 0.6, FIRE, 0.9);
      else if (place.air === 'fireflies') g.spawn(PART.dust, x, 70 + rand() * 90, (rand() - 0.5) * 16, (rand() - 0.5) * 6, 2.5, 0.7, [1.4, 2.2, 0.6], 0.8);
      else if (place.air === 'sand') g.spawn(PART.dust, -20, 100 + rand() * 70, 190 + rand() * 120, 0, 2.6, 1.2 + rand() * 2.5, [0.62, 0.44, 0.24], 0.16);
      else if (place.air === 'ash') g.spawn(PART.dust, x, 20 + rand() * 90, 12 + rand() * 18, 12, 2.6, 0.5, [0.5, 0.46, 0.44], 0.55);
      else g.spawn(PART.dust, x, 30 + rand() * 120, (rand() - 0.5) * 10, -2, 2.8, 0.45, place.air === 'motes' ? [1.1, 1, 0.7] : [1.1, 0.85, 0.55], 0.4);
    }
    const mx = w / 2 - WIDE / 2;
    for (const [x, y, k] of place.fires) this.light(mx + x, y - 8 * k, 70 + 50 * k, 0.55 + 0.1 * Math.sin(t * 13 + x) + 0.06 * Math.sin(t * 31 + x), FIRE);
  }
  private fires(place: (typeof PLACES)[StageId], x0: number, t: number) {
    for (const [x, y, k] of place.fires) {
      this.gl.fx(FX.fire, x0 + x, y - 14 * k, 9 * k, 17 * k, [1, 1, 1], 1, 0, [0], x);
      this.gl.fx(FX.glow, x0 + x, y - 10 * k, 44 * k, 44 * k, FIRE, 0.42 + 0.06 * Math.sin(t * 17 + x));
    }
    this.gl.flush(this.props);
  }

  // ---------------------------------------------------------------- fighters

  private rec(s: FState): Mem {
    let m = this.mem.get(s);
    if (!m) this.mem.set(s, (m = { px: s.x, py: s.y, ghosts: [], swing: null, air: false, step: 0, mode: s.mode, t: 0, anim: '', since: -9, lag: 0, bend: [0, 0, 0], i: 0, sway: [0, 0, 0.4, 0], swingV: [0, 0] }));
    return m;
  }

  /** Dust, footsteps and landing puffs, from what changed since the last frame. */
  private motion(s: FState, t: number) {
    const m = this.rec(s);
    const air = s.y < FLOOR - 1;
    if (m.air && !air) this.dust(s.x, 12, 90, 0, 6);
    if (!m.air && air) this.dust(s.x, 6, 50);
    m.air = air;
    const step = Math.floor(s.step * 2);
    if (!air && s.mode === 'free' && Math.abs(s.vx) > 80 && step !== m.step) this.dust(s.x - s.face * 6, 3, 34, -Math.sign(s.vx), 4);
    m.step = step;
    if (s.mode !== m.mode) {
      if (s.mode === 'dodge') this.dust(s.x, 8, 80, s.face, 5);
      if (s.mode === 'ko') this.punch = 1.6;
    }
    m.mode = s.mode;
    m.t = t;
  }

  private tmp: Skel = new Float32Array(38);

  private pose(f: Fight, s: FState, t: number): Posed {
    const sheet = this.sheets.get(s.f.id)!;
    const l = frameOf(s, t, f);
    const like = l.anim in EXTRA_DEFS ? EXTRA_DEFS[l.anim as ExtraName].like : 'idle';
    const list = (sheet.anims[l.anim] ?? sheet.anims[like] ?? sheet.anims.idle)!;
    const a = list[Math.min(list.length - 1, l.i)];
    const b: Frame | undefined = l.j === undefined ? undefined : list[Math.min(list.length - 1, l.j)];
    const m = this.rec(s);
    if (m.posed && m.posed.at === t) return m.posed;
    const bones = sheet.bones;
    const loop = l.anim in EXTRA_DEFS ? EXTRA_DEFS[l.anim as ExtraName].loop : ANIM_DEFS[l.anim as AnimName].loop;
    // Another move, or the same one again from its start.
    if (l.anim !== m.anim || (!loop && l.i < m.i)) {
      m.from = m.cur;
      if (m.posed?.pose) (m.was ??= new Float32Array(m.posed.pose.length)).set(m.posed.pose);
      m.anim = l.anim;
      m.since = t;
    }
    m.i = l.i;
    // One move runs into the next: at once when a blow lands, softer between calm ones.
    const sharp = s.mode === 'hurt' || s.mode === 'attack' || s.mode === 'ko' || s.hitT < 0.05;
    const out: Posed = (m.posed ??= { sheet, a, mix: 0, l, at: t });
    Object.assign(out, { sheet, l, at: t, a, b, mix: 0 });
    let go = b && b !== a ? (l.mix ?? 0) : 0;
    const sa = bones?.get(a);
    if (sa) {
      // The bones are always on their way, so the movement never stops between two pictures; the
      // picture itself changes around the middle, when both are bent into the same pose.
      const sb = (b && bones!.get(b)) ?? sa;
      go = pace(sa, sb, go);
      const pose = between(sa, sb, go, (out.pose ??= new Float32Array(sa.length)));
      const e = (t - m.since) / (sharp ? 0.06 : 0.13);
      const near = b && go > 0.5 ? b : a;
      if (m.from && m.was && e < 1) {
        const k = pace(m.was, pose, ease(e));
        between(m.was, pose, k, this.tmp);
        pose.set(this.tmp);
        out.a = m.from;
        out.b = near;
        out.mix = clamp(ease((k - 0.2) / 0.6), 0.02, 1);
        if (out.mix > 0.5) m.cur = near;
      } else {
        out.mix = ease((go - 0.32) / 0.36);
        m.cur = near;
      }
      return out;
    }
    const e = (t - m.since) / (sharp ? 0.045 : 0.09);
    if (m.from && m.from !== a && e < 1) return Object.assign(out, { a: m.from, b: a, mix: ease(e) });
    out.mix = ease((go - 0.55) / 0.45);
    m.cur = b && out.mix > 0.5 ? b : a;
    return out;
  }

  /**
   * What the drawn frames cannot know: the body gives way where the blow lands and springs back,
   * bends its knees and stretches with the leap, leans with its own weight and breathes.
   */
  private give(f: Fight, s: FState, t: number, dt: number) {
    const m = this.rec(s);
    const z = s.size;
    let head = 0;
    let hips = 0;
    let tall = 0;
    // The blow: strongest at the contact (held during the pause), then a spring that dies out.
    if (s.hitT < 0.7) {
      const p = [2.6, 4.2, 6.5, 9][s.hitPow] * Math.exp(-s.hitT * 7.5) * Math.cos(s.hitT * 19) * s.hitDir * s.face;
      const held = f.hitstop > 0 && s.hitT < 0.02 ? Math.sin(t * 150) * (0.5 + s.hitPow * 0.45) : 0;
      if (s.hitReg === 0) head += p * 1.25 + held;
      else if (s.hitReg === 1) {
        hips += p + held;
        head -= p * 0.45;
      } else {
        hips += p * 0.55 + held;
        head -= p * 0.7;
      }
    }
    // The blow given: the weight goes through it, and the body stops with the fist.
    if (s.mode === 'attack' && s.atk && f.hitstop > 0) head += (s.atk.kind === 'heavy' ? 2.4 : 1.2) + Math.sin(t * 150) * 0.35;
    if (s.mode === 'free' || s.mode === 'attack' || s.mode === 'hurt') {
      if (s.squat > 0) tall -= 0.05 * Math.sin((1 - s.squat / SQUAT) * 1.57);
      else if (s.y < FLOOR - 1) {
        tall += clamp(Math.abs(s.vy) / 300, 0, 1) * 0.04;
        // A leap forward leads with the chest; backwards, with the hips.
        if (s.mode === 'free') head += clamp(s.vx * 0.045, -6, 6) * s.face;
      }
      else if (s.landT > 0) tall -= 0.05 * Math.sin((s.landT / LANDING) * 3.14);
    }
    if ((s.mode === 'down' || s.mode === 'ko') && s.y > FLOOR - 3 && s.t < 0.45 && s.t >= 0.29) tall -= 0.1 * Math.sin(((s.t - 0.29) / 0.16) * 3.14);
    // Weight: head and shoulders follow the feet a beat late, in starts, stops and turns.
    if (f.hitstop <= 0) m.lag += (s.vx - m.lag) * (1 - Math.exp(-dt * 11));
    // Cloth and hair hang from the body: they stay behind when it goes, and swing past when it stops.
    if (f.hitstop <= 0 && dt > 0) {
      const p = m.posed?.pose;
      const nx = p ? p[2] : 0;
      const ny = p ? p[3] : 0;
      const k = Math.min(dt, 0.033);
      const ux = s.vx * s.face + clamp((nx - (m.neck?.[0] ?? nx)) / k, -160, 160) * 0.6;
      const uy = s.vy + clamp((ny - (m.neck?.[1] ?? ny)) / k, -160, 160) * 0.6;
      (m.neck ??= [0, 0])[0] = nx;
      m.neck[1] = ny;
      const to = [clamp(-ux * 0.03, -6, 6) * z, clamp(-uy * 0.016, -4, 4) * z];
      for (const i of [0, 1] as const) {
        m.swingV[i] += ((to[i] - m.sway[i]) * 130 - m.swingV[i] * 9) * k;
        m.sway[i] = clamp(m.sway[i] + m.swingV[i] * k, -8 * z, 8 * z);
      }
      m.sway[2] = (0.35 + Math.min(1.1, Math.hypot(ux, uy) * 0.005)) * z;
      m.sway[3] = t * 5.5;
    }
    const up = s.mode === 'free' || s.mode === 'block' || s.mode === 'attack' || s.mode === 'win';
    if (up) head += clamp((m.lag - s.vx) * 0.045, -5, 5) * s.face;
    // At rest each one breathes and shifts their weight in their own time: light people quick, heavy ones slow and deep, and hard when hurt.
    if (s.mode === 'free' && Math.abs(s.vx) < 8 && s.y >= FLOOR - 1) {
      const worn = s.hp < s.max * 0.3 ? 1 : 0;
      const own = (s.f.id.charCodeAt(0) * 7 + s.f.id.length * 13) % 10;
      const pace = 1.5 + s.f.velocidade * 0.22 + worn * 1.6;
      tall += Math.sin(s.anim * pace + own) * (0.006 + s.f.forca * 0.0012 + worn * 0.008);
      hips += Math.sin(s.anim * pace * 0.41 + own) * (0.7 + (own % 3) * 0.25);
      head += Math.sin(s.anim * pace * 0.41 + own - 0.7) * 0.9 + worn * 2.2;
    }
    if (s.mode === 'stun') head += Math.sin(s.anim * 4.2) * 2.4;
    m.bend = [clamp(head, -12, 12) * z, clamp(hips, -9, 9) * z, clamp(tall, -0.14, 0.09)];
  }

  private shadow(f: Fight, s: FState, t: number, mirror: number, sun: [number, number]) {
    const p = this.pose(f, s, t);
    const base: Omit<Shot3D, 'mode'> = { sheet: p.sheet, a: p.a, b: p.b, mix: p.mix, pose: p.pose, sway: this.rec(s).sway, x: s.x, y: s.y, face: s.face, size: s.size, bend: this.rec(s).bend };
    this.gl.body({ ...base, mode: 1, alpha: 0.5 * clamp(1 - (FLOOR - s.y) / 130, 0.25, 1), sun });
    if (mirror > 0) this.gl.body({ ...base, mode: 2, alpha: mirror });
    // Contact: a darker pool right under the feet.
    const lift = clamp((FLOOR - s.y) / 90, 0, 1);
    this.gl.fx(FX.smoke, s.x, FLOOR + 1, 21 * s.size * (1 - lift * 0.4), 4.5, [0, 0, 0], 0.55 * (1 - lift * 0.8), 0, [], 3);
    this.gl.flush(this.props);
  }

  private fighter(f: Fight, s: FState, t: number, dt: number, tint: RGB, rim: RGB, dark: number) {
    const m = this.rec(s);
    const p = this.pose(f, s, t);
    const k = Math.max(dt, 0.008);
    const vx = (s.x - m.px) / k;
    const vy = (s.y - m.py) / k;
    m.px = s.x;
    m.py = s.y;
    const v = Math.hypot(vx, vy);
    const fast = s.mode === 'dodge' || (s.mode === 'special' && v > 170) || (s.mode === 'attack' && v > 150);
    // Afterimages of rushes, dives and dodges.
    if (fast && v < 2400 && (!m.ghosts.length || t - m.ghosts[m.ghosts.length - 1].at > 0.03)) m.ghosts.push({ l: p.l, x: s.x, y: s.y, face: s.face, at: t });
    while (m.ghosts.length && (t - m.ghosts[0].at > 0.18 || m.ghosts.length > 5)) m.ghosts.shift();
    const own = skillOf(s);
    const glow = rgb(s.mode === 'special' ? (s.skill === 'u' ? (kitOf(s.f.id)?.u.color ?? '#ffffff') : (own?.color ?? s.f.special.color)) : movesOf(s.f.id).trail);
    for (const g of m.ghosts) {
      const list = p.sheet.anims[g.l.anim] ?? p.sheet.anims.dodge ?? p.sheet.anims.idle!;
      this.gl.body({ sheet: p.sheet, a: list[Math.min(list.length - 1, g.l.i)], x: g.x, y: g.y, face: g.face, size: s.size, alpha: 0.2 * (1 - (t - g.at) / 0.18), flash: 0.55, flashC: glow });
    }
    const caster = f.cine && f[f.cine.by] === s;
    // Blurred by its own speed; the blows of the arms by a fixed smear while they are out.
    let blur: [number, number] = [0, 0];
    if (v > 120 && v < 2400) blur = [-vx * 0.013 * s.face, -vy * 0.013];
    else if (s.mode === 'attack' && s.atk && s.t > s.atk.startup * 0.7 && s.t < s.atk.startup + s.atk.active) blur = [-(s.atk.kind === 'heavy' ? 3 : 1.8), 0.8];
    blur = [clamp(blur[0], -6, 6), clamp(blur[1], -5, 5)];
    const lift = 1 - dark * (caster ? 0.05 : 0.45);
    // Struck: lit up by the blow along the edges, with its own colours (white over it would wash it out).
    const hit = clamp(s.flash / 0.12, 0, 1);
    const status: RGB = s.dot > 0 ? (s.dotKind === 'burn' ? [1.2, 0.5, 0.15] : [0.35, 0.9, 0.15]) : [0, 0, 0];
    const armor = s.armorT > 0 ? 0.8 + 0.4 * Math.sin(t * 24) : 0;
    const low = kitOf(s.f.id)?.trait === 'fury' && s.hp > 0 && s.hp < s.max * 0.3 ? 0.5 + 0.3 * Math.sin(t * 6) : 0;
    const cast = s.mode === 'special' ? 0.55 : 0;
    const extra: RGB = [status[0] + armor + low + glow[0] * cast, status[1] + armor * 0.7 + low * 0.4 + glow[1] * cast, status[2] + armor * 0.15 + low * 0.1 + glow[2] * cast];
    const aura = s.f.aura ? mul(rgb(s.f.aura), 0.8) : ([0, 0, 0] as RGB);
    const vanish = s.mode === 'special' && own?.kind === 'blink' ? clamp(Math.abs(s.t - own.at) / 0.12, 0, 1) : 1;
    if (s.f.aura) this.gl.fx(FX.glow, s.x, s.y - 44 * s.size, 52 * s.size, 58 * s.size, rgb(s.f.aura), 0.2 + 0.05 * Math.sin(t * 3));
    this.gl.flush(this.props);
    this.gl.body({
      sheet: p.sheet,
      a: p.a,
      b: p.b,
      mix: p.mix,
      pose: p.pose,
      sway: m.sway,
      x: s.x,
      bend: m.bend,
      y: s.y,
      face: s.face,
      size: s.size,
      alpha: (s.mode === 'dodge' && s.inv > 0 ? 0.62 : 1) * vanish,
      flash: 1 - vanish,
      flashC: glow,
      tint: mul(tint, lift * (1 + hit * 0.45)),
      rim: [rim[0] * 1.3 + extra[0] + aura[0] + hit * 1.1, rim[1] * 1.3 + extra[1] + aura[1] + hit, rim[2] * 1.3 + extra[2] + aura[2] + hit * 0.8],
      blur,
    });
  }

  /** Trails of the blows, guards, stances and what sticks to a fighter. */
  private around(f: Fight, s: FState, t: number) {
    const g = this.gl;
    const z = s.size;
    const cy = s.y - 44 * z;
    const a = s.atk;
    if (s.mode === 'attack' && a && s.t > a.startup * 0.8 && s.t < a.startup + a.active + a.recover * 0.45) {
      const p = (s.t - a.startup * 0.8) / (a.startup * 0.2 + a.active + a.recover * 0.45);
      const c = rgb(movesOf(s.f.id).trail);
      const heavy = a.kind === 'heavy';
      const big = a.fin ? 1.35 : 1;
      const r = (heavy ? 31 : 21) * z * big;
      const up = a.mod === 'launch';
      if (a.left > 1 || a.mod === 'double') {
        const q = (p * 2) % 1;
        g.fx(FX.slash, s.x + s.face * 13 * z, cy + (p > 0.5 ? 7 : -5) * z, r, r * 0.72, mul(c, 1.5), 1 - q * 0.7, p > 0.5 ? 0.5 * s.face : -0.4 * s.face, [q, s.face], s.anim);
      } else g.fx(FX.slash, s.x + s.face * (heavy ? 14 : 15) * z, cy + (up ? 2 : a.mod === 'sweep' ? 22 : -3) * z, r, r * (up ? 1.15 : a.mod === 'sweep' ? 0.42 : 0.78), mul(c, heavy ? 1.8 : 1.2), (heavy ? 1 : 0.75) * (1 - p * p), up ? -0.7 * s.face : 0.15 * s.face, [p, s.face], s.anim);
      // Straight blows also push the air in front of the fist.
      if (!heavy && p < 0.6) g.fx(FX.streak, s.x + s.face * 24 * z, cy - 8 * z, 15 * z, 4 * z, c, 0.5 * (1 - p), s.face > 0 ? 0 : Math.PI);
    }
    if (s.guard > 0) {
      const c = rgb(s.f.special.glow);
      g.fx(FX.dome, s.x, s.y - 40 * z, 31 * z, 48 * z, c, 0.4 + 0.12 * Math.sin(t * 9));
      this.light(s.x, cy, 90, 0.5, c);
      if (rand() < 0.3) g.spawn(PART.spark, s.x + (rand() - 0.5) * 44 * z, s.y - rand() * 20, 0, -40 - rand() * 40, 0.9, 0.9, c);
    }
    if (s.mode === 'block') g.fx(FX.dome, s.x + s.face * 15 * z, s.y - 45 * z, 10 * z, 33 * z, [0.32, 0.62, 1], s.flash > 0 ? 1.1 : 0.3);
    if (s.mode === 'stun' && !(f.cine && f.cine.res === 'hit') && s.grabT <= 0)
      for (let n = 0; n < 4; n++) {
        const k = t * 5 + (n * Math.PI) / 2;
        g.fx(FX.star, s.x + Math.cos(k) * 11 * z, s.y - 82 * z + Math.sin(k) * 3, 4.5, 4.5, [1, 0.78, 0.3], 0.6 + 0.35 * Math.sin(k));
      }
    if (s.netT > 0) g.fx(FX.net, s.x, s.y - 38 * z, 25 * z, 42 * z, [1, 1, 1], Math.min(1, s.netT * 4));
    if (s.dot > 0) {
      const burn = s.dotKind === 'burn';
      if (burn) {
        g.fx(FX.fire, s.x, s.y - 34 * z, 17 * z, 36 * z, [1, 1, 1], 0.42, 0, [0], 5);
        this.light(s.x, cy, 80, 0.6, FIRE);
      } else if (rand() < 0.35) g.spawn(PART.dust, s.x + (rand() - 0.5) * 24 * z, s.y - rand() * 66 * z, 0, -8, 0.8, 3.5, [0.2, 0.55, 0.06], 0.35);
    }
    if (s.counterT > 0) {
      const own = skillOf(s);
      const c = rgb(own?.glow ?? '#ffe08a');
      if (own?.style === 'rock') {
        g.fx(FX.crack, s.x, FLOOR + 3, 34 * z, 9, [1, 0.62, 0.25], 0.9, 0, [0], 2);
        g.fx(FX.dome, s.x, s.y - 38 * z, 26 * z, 46 * z, [0.85, 0.55, 0.3], 0.6);
        this.prop('rock2', s.x - 15 * z, FLOOR - 3, 0.8 * z, 0.3);
        this.prop('rock3', s.x + 17 * z, FLOOR - 3, 0.8 * z, -0.4);
      } else if (own?.style === 'shield' || own?.style === 'fire' || own?.style === 'dark') {
        g.fx(FX.dome, s.x + s.face * 8 * z, s.y - 42 * z, 26 * z, 48 * z, c, 0.32 + 0.1 * Math.sin(t * 12));
        if (own.style === 'fire') for (const d of [-1, 1]) g.fx(FX.fire, s.x + d * 20 * z, FLOOR - 16 * z, 9 * z, 20 * z, [1, 1, 1], 0.9, 0, [0], d + 2);
        if (own.style === 'dark') g.fx(FX.smoke, s.x, FLOOR - 8, 40 * z, 13 * z, [0.05, 0.005, 0.015], 1, 0, [], t);
        this.light(s.x, cy, 90, 0.6, c);
      } else {
        g.fx(FX.dial, s.x, s.y - 42 * z, 36 * z, 36 * z, c, 0.55, t * 0.6, [t * 2]);
        for (let n = 0; n < 5; n++) {
          const k = t * 1.8 + n * 1.257;
          g.fx(FX.star, s.x + Math.cos(k) * 30 * z, s.y - 46 * z + Math.sin(k) * 26 * z, 6, 6, c, 0.8);
        }
        this.light(s.x, cy, 90, 0.5, c);
      }
    }
    if (s.mode !== 'special') return;
    const own = skillOf(s);
    const gc = rgb(own?.glow ?? s.f.special.glow);
    if (s.skill !== 'u' && s.t < 0.34) {
      // Power gathers before it is let go.
      const p = s.t / 0.34;
      g.fx(FX.glow, s.x + s.face * 12 * z, cy - 6 * z, 40 * z * (1.3 - p * 0.6), 40 * z * (1.3 - p * 0.6), mul(gc, 0.9), 0.55 * Math.sin(p * Math.PI));
      this.light(s.x + s.face * 14, cy, 90, Math.sin(p * Math.PI), gc);
      if (rand() < 0.8) {
        const k = rand() * 6.28;
        g.spawn(PART.spark, s.x + Math.cos(k) * 34 * z, cy + Math.sin(k) * 34 * z, -Math.cos(k) * 90, -Math.sin(k) * 90, 0.3, 1.1, gc);
      }
    }
    if (own?.kind === 'bulwark') {
      const k = s.t < own.at ? 0.5 + s.soak * 0.06 : Math.max(0, 1.6 - (s.t - own.at) * 6);
      const c = own.style === 'rock' ? ([1, 0.55, 0.16] as RGB) : gc;
      g.fx(FX.dome, s.x, s.y - 42 * z, 31 * z, 50 * z, c, k * 0.4);
      this.light(s.x, cy, 100, Math.min(1, k), c);
      if (own.style === 'shield' && s.t < own.at) this.prop('shield', s.x + s.face * 15 * z, cy + 4, 0.95 * z, Math.sin(t * 40) * 0.02 * Math.min(1, s.soak), clamp(s.t * 8, 0, 1));
      if (own.style === 'gold' && s.t < own.at) g.fx(FX.sun, s.x, cy, 46 * z, 60 * z, gc, 0.4);
    }
    if (own?.kind === 'sceptre' && s.t > 0.1 && s.t < 0.66) {
      const k = Math.sin(((s.t - 0.1) / 0.56) * Math.PI);
      if (own.style === 'sound') g.fx(FX.sound, s.x + s.face * 30 * z, s.y - 50 * z, 46 * z, 46 * z, gc, 1.2 * k, 0, [0, s.face]);
      else if (own.style === 'wind' || own.style === 'dark') {
        const wc = own.style === 'dark' ? ([0.05, 0.01, 0.08] as RGB) : ([0.55, 0.45, 0.32] as RGB);
        for (let n = 0; n < 6; n++) {
          const q = t * 11 + n * 1.05;
          g.fx(FX.smoke, s.x + Math.cos(q) * 30 * z, s.y - (8 + n * 14) * z, 24 * z, 9 * z, wc, 0.7 * k, 0, [], n);
        }
        g.fx(FX.slash, s.x, cy, 44 * z, 20 * z, gc, 1.3 * k, 0, [(s.t * 3) % 1, s.face], 2);
      } else g.fx(FX.dome, s.x + s.face * 26 * z, s.y - 46 * z, 14 * z, 42 * z, gc, k);
      g.fx(FX.sun, s.x + s.face * 27 * z, s.y - 53 * z, 24 * z, 24 * z, gc, 0.45 * k);
      this.light(s.x + s.face * 26, cy, 110, k, gc);
    }
    if (own?.kind === 'dash' && s.t < 0.5) this.rush(s, own.style, gc, t);
    if (own?.kind === 'backshot' && s.t < 0.3) g.fx(FX.ring, s.x + s.face * 14, FLOOR - 1, 18 + s.t * 90, 4 + s.t * 14, DUST, 1 - s.t / 0.3, 0, [0.4]);
    if (!own && s.skill !== 'u' && movesOf(s.f.id).special.kind === 'flash' && s.t > 0.16) {
      const p = clamp((s.t - 0.16) / 0.44, 0, 1);
      g.fx(FX.sun, s.x, s.y - 50 * z, 60 + p * 130, 60 + p * 130, gc, 0.42 * (1 - p));
      for (let n = 0; n < 6; n++) g.fx(FX.beam, s.x, s.y - 50 * z, 9 + p * 8, 170, gc, 0.17 * (1 - p), n * 0.52 + t * 0.15, [0.5, 0], n);
      this.light(s.x, cy, 240, 0.8 * (1 - p), gc);
    }
    if (!own && s.skill !== 'u' && ['dash', 'dive'].includes(movesOf(s.f.id).special.kind) && s.t > 0.2) {
      const k = Math.atan2(s.vy, s.vx);
      g.fx(FX.streak, s.x - Math.cos(k) * 22, cy - Math.sin(k) * 22, 52 * z, 22 * z, gc, 0.55, k);
      this.light(s.x, cy, 100, 0.7, gc);
    }
  }

  /** What a charge drags along, by its nature. */
  private rush(s: FState, style: FxStyle, gc: RGB, t: number) {
    const g = this.gl;
    const z = s.size;
    const cy = s.y - 44 * z;
    const back = s.face > 0 ? 0 : Math.PI;
    const x = s.x - s.face * 16 * z;
    if (style === 'surf') {
      g.fx(FX.water, x, FLOOR - 13, 40 * z, 20, [1, 1, 1], 0.95, 0, [s.face, 0.5, 1], 4);
      if (rand() < 0.9) this.spray(3, s.x - s.face * 6, FLOOR - 4, 90, WATER, { up: 60, life: 0.5, size: 1 });
      return;
    }
    const dirt = style === 'poison' ? ([0.2, 0.55, 0.06] as RGB) : style === 'sand' ? ([0.62, 0.44, 0.22] as RGB) : null;
    if (style === 'fire') {
      for (let n = 0; n < 4; n++) g.fx(FX.fire, x - s.face * (6 + n * 15) * z, cy + (n % 2 ? 9 : -5) * z, 14 * z, (38 - n * 4) * z, [1, 1, 1], 0.95 - n * 0.2, -s.face * 1.4, [0], n * 2);
      if (rand() < 0.9) this.spray(3, x, cy, 110, FIRE, { up: 40, life: 0.6 });
      this.light(s.x, cy, 130, 1, FIRE);
    } else {
      g.fx(FX.streak, x - s.face * 20 * z, cy, 66 * z, 25 * z, dirt ?? gc, 0.75, back);
      g.fx(FX.streak, x - s.face * 8 * z, cy - 12 * z, 48 * z, 7 * z, WHITEISH, 0.7, back);
      this.light(s.x, cy, 100, 0.7, gc);
      if (dirt) g.fx(FX.smoke, x - s.face * 14, FLOOR - 10, 44 * z, 14 * z, dirt, 0.6, 0, [], t);
      else if (rand() < 0.7) this.spray(2, x, cy + (rand() - 0.5) * 40, 60, gc, { life: 0.4 });
    }
    // The front of the charge: a shield, a point of light or a pressed wall of air.
    if (style === 'shield') this.prop('shield', s.x + s.face * 24 * z, cy, 0.7 * z, t * 3, 0.9);
    g.fx(FX.ring, s.x + s.face * 22 * z, cy, 7 * z, 30 * z, gc, 0.8, 0, [0.35]);
    if (rand() < 0.6) this.dust(x, 2, 60, -s.face, 5);
  }

  // ---------------------------------------------------------------- sparks of the engine, on the GPU

  private sparks(f: Fight) {
    for (const p of f.sparks as Spark[]) {
      if (this.seenS.has(p)) continue;
      this.seenS.add(p);
      const c = rgb(p.color);
      const l = Math.max(c[0], c[1], c[2]);
      // Earthy colours are bits of stone, the others shine.
      if (l < 0.55 && c[0] > c[2] * 1.3) this.gl.spawn(PART.debris, p.x, p.y, p.vx, p.vy, p.max * 1.5, p.size * 0.9, mul(c, 1.1));
      else if (rand() < 0.62) this.gl.spawn(PART.spark, p.x, p.y, p.vx, p.vy, p.max, p.size * 0.95, mul(c, 1.2));
    }
    for (const r of f.rings) {
      if (this.seenR.has(r)) continue;
      this.seenR.add(r);
      if (r.y >= FLOOR - 1) this.dust(r.x, 16, 130, 0, 7);
      else if (r.grow > 140) {
        this.spray(12, r.x, r.y, 190, mul(rgb(r.color), 1.3), { life: 0.32, size: 1 });
        this.gl.fx(FX.glow, r.x, r.y, 1, 1, [0, 0, 0], 0);
      }
    }
  }

  private gatherLights(f: Fight, t: number) {
    for (const r of f.rings) if (r.y < FLOOR - 1) this.light(r.x, r.y, 60 + r.grow * 0.35, (r.life / r.max) * 0.95, rgb(r.color));
    for (const p of f.shots) {
      if (p.t < 0 || p.style === 'stone' || p.style === 'spear' || p.style === 'net' || p.style === 'serpent') continue;
      const hot = p.style === 'pillar' || p.style === 'furnace' || p.style === 'fire';
      this.light(p.x, p.kind === 'projectile' ? p.y : FLOOR - 34, hot ? 130 : 95, (hot ? 0.95 : 0.6) + 0.08 * Math.sin(t * 27), hot ? FIRE : p.style === 'water' ? [0.12, 0.4, 0.7] : rgb(p.glow));
    }
    for (const b of f.strikes) {
      const k = (b.t - b.warn) / 0.35;
      if (k < 0 || k > 1 || b.style === 'rock' || b.style === 'sheaf') continue;
      this.light(b.x, FLOOR - 40, b.style === 'grain' || b.style === 'hail' ? 45 : 170, (1 - k) * 1.2, b.style === 'fire' || b.style === 'torch' ? FIRE : b.style === 'dark' ? rgb(b.color) : rgb(b.glow));
    }
  }

  // ---------------------------------------------------------------- specials

  private strikeBack(b: Strike, t: number) {
    if (b.t < 0) return;
    const big = b.big ? 1.4 : 1;
    if (b.t < b.warn) {
      const p = b.t / b.warn;
      const small = b.style === 'grain' || b.style === 'hail';
      this.gl.fx(FX.ring, b.x, FLOOR + 1, (small ? 9 : 20) * big * (1.5 - p * 0.5), (small ? 2.4 : 5) * big, rgb(b.glow), 0.35 + 0.65 * p, 0, [0.35]);
      if (b.from === 'ground') this.gl.fx(FX.crack, b.x, FLOOR + 3, 24 * big, 7, rgb(b.glow), p, 0, [0], b.x);
      return;
    }
    const p = (b.t - b.warn) / 0.35;
    if (b.style === 'rock' || b.style === 'claw' || b.style === 'hands' || b.style === 'torch') this.gl.fx(FX.crack, b.x, FLOOR + 3, 28 * big, 8, b.style === 'rock' ? [1, 0.5, 0.16] : rgb(b.glow), 1 - p, 0, [0], b.x);
    void t;
  }

  private strike(b: Strike, t: number) {
    if (b.t < 0) return;
    const g = this.gl;
    const big = b.big ? 1.4 : 1;
    if (b.t < b.warn) {
      const k = b.t / b.warn;
      const y = FLOOR * k * k;
      if (b.style === 'hail') {
        this.prop('ice', b.x, y - 6, 0.7 * big, t * 9 + b.x);
        g.fx(FX.streak, b.x, y - 20, 18, 3, [0.5, 0.8, 1], 0.7, Math.PI / 2);
      } else if (b.style === 'grain') this.prop('sheaf', b.x, y - 14, 0.6, Math.sin(b.x) * 0.5 + b.t * 2);
      else if (b.style === 'seal') {
        this.prop('seal', b.x, y * 0.9 - 12, 1.1 * big, Math.sin(t * 7) * 0.2);
        g.fx(FX.streak, b.x, y * 0.9 - 40, 34, 16, [1, 0.12, 0.08], 0.7, Math.PI / 2);
      } else if (b.style === 'word') {
        this.prop('scroll', b.x, 40 + y * 0.42, 0.85, Math.sin(t * 5) * 0.1, clamp(k * 4, 0, 1));
        g.fx(FX.sun, b.x, 40 + y * 0.42, 34, 28, [1, 0.8, 0.4], 0.7);
      } else if (b.style === 'fire') g.fx(FX.beam, b.x, 40, 8 * big, 130, FIRE, 0.4 * k, 0, [0, 0], b.x);
      return;
    }
    const p = (b.t - b.warn) / 0.35;
    const fade = 1 - p * p;
    const first = !this.seenK.has(b);
    if (first) this.seenK.add(b);
    switch (b.style) {
      case 'rock': {
        const up = ease(p * 5) * (1 - ease((p - 0.6) / 0.4));
        this.prop('spike', b.x, FLOOR + 22 * big * (1 - up) - 13 * big, big, Math.sin(b.x * 7) * 0.12, 1, [1, 1, 1], Math.sin(b.x * 3) > 0 ? 1 : -1);
        if (first) {
          this.spray(9, b.x, FLOOR - 4, 120, [0.36, 0.26, 0.17], { kind: PART.debris, up: 120, life: 0.9, size: 1.7 });
          this.dust(b.x, 8, 90, 0, 8);
        }
        break;
      }
      case 'spears': {
        const up = ease(p * 5) * (1 - ease((p - 0.6) / 0.4));
        for (const n of [-1, 0, 1]) this.prop('spear', b.x + n * 8, FLOOR - 24 + 58 * (1 - up) + Math.abs(n) * 5, 0.95, -Math.PI / 2 + n * 0.16 + 0.1 * (b.owner.face || 1));
        g.fx(FX.streak, b.x, FLOOR - 40, 46, 13, rgb(b.glow), 0.9 * fade, -Math.PI / 2);
        if (first) this.dust(b.x, 7, 90, 0, 7);
        break;
      }
      case 'sheaf': {
        const up = ease(p * 4);
        this.prop('sheaf', b.x, FLOOR - 17 + 30 * (1 - up), 1, Math.sin(b.x) * 0.15 + ease((p - 0.4) / 0.6) * 0.9 * (b.owner.face || 1), clamp((1 - p) * 3, 0, 1));
        g.fx(FX.glow, b.x, FLOOR - 16, 26, 30, [1, 0.68, 0.18], 0.5 * fade);
        if (first) this.spray(8, b.x, FLOOR - 20, 80, [1, 0.72, 0.25], { up: 50, life: 0.7, size: 1 });
        break;
      }
      case 'torch':
      case 'fire': {
        const sky = b.style === 'fire';
        g.fx(FX.fire, b.x, FLOOR - 30 * big, 24 * big, 36 * big, [1, 1, 1], fade, 0, [0], b.x);
        if (sky) {
          g.fx(FX.beam, b.x, 38, 26 * big, 132, FIRE, 1.5 * fade, 0, [1.4, 0.2], b.x);
          g.fx(FX.fire, b.x, 84, 15 * big, 84, [1, 1, 1], fade, Math.PI, [0], b.x + 3);
        }
        g.fx(FX.glow, b.x, FLOOR - 18, 60 * big, 50 * big, FIRE, 0.7 * fade);
        if (first) {
          this.spray(sky ? 26 : 12, b.x, FLOOR - 6, 170, FIRE, { up: 110, life: 0.8, size: 1.3 });
          this.dust(b.x, 9, 110, 0, 9);
        }
        break;
      }
      case 'hands':
      case 'claw': {
        const up = ease(p * 5) * (1 - ease((p - 0.65) / 0.35));
        const cl = b.style === 'claw';
        for (const sd of [-1, 1]) this.prop(cl ? 'claw' : 'darkhand', b.x + sd * 12 * big, FLOOR - 21 * big + 44 * big * (1 - up), big, sd * -0.22, 1, [1, 1, 1], sd);
        g.fx(FX.glow, b.x, FLOOR - 10, 44 * big, 30 * big, rgb(b.glow), 0.5 * fade);
        g.fx(FX.smoke, b.x, FLOOR - 8, 34 * big, 16 * big, [0.05, 0.02, 0.07], 0.75 * fade, 0, [], b.x);
        if (first) this.spray(12, b.x, FLOOR - 4, 110, rgb(b.glow), { up: 90, life: 0.6 });
        break;
      }
      case 'hail':
      case 'grain': {
        const c: RGB = b.style === 'hail' ? [0.6, 0.86, 1] : [1, 0.72, 0.24];
        g.fx(FX.glow, b.x, FLOOR - 5, 16, 10, c, 0.8 * fade);
        if (first) this.spray(6, b.x, FLOOR - 4, 90, c, { up: 60, life: 0.4, size: 0.9 });
        break;
      }
      case 'seal': {
        this.prop('seal', b.x, FLOOR - 14 * big, 1.25 * big * (1 + 0.3 * (1 - ease(p * 6))), 0, clamp((1 - p) * 3, 0, 1));
        g.fx(FX.ring, b.x, FLOOR, 20 + p * 60, 5 + p * 14, [1, 0.14, 0.08], fade, 0, [0.3]);
        g.fx(FX.glow, b.x, FLOOR - 14, 52 * big, 40 * big, [1, 0.12, 0.06], 0.7 * fade);
        if (first) this.dust(b.x, 12, 130, 0, 7);
        break;
      }
      case 'dark': {
        g.fx(FX.dark, b.x, 80, 24 * big * (1 + p * 0.3), 90, rgb(b.color), fade, 0, [], b.x);
        g.fx(FX.glow, b.x, FLOOR - 8, 50, 24, rgb(b.color), 0.8 * fade);
        if (first) this.spray(16, b.x, FLOOR - 6, 130, rgb(b.color), { up: 70, life: 0.7 });
        break;
      }
      default: {
        g.fx(FX.beam, b.x, 40, (b.big ? 40 : 27) * (1 - p * 0.35), 132, rgb(b.glow), 1.5 * fade, 0, [1.6, 0.12], b.x);
        g.fx(FX.sun, b.x, FLOOR - 4, 46 * big, 18 * big, rgb(b.glow), 0.7 * fade);
        if (first) this.spray(18, b.x, FLOOR - 6, 150, rgb(b.glow), { up: 90, life: 0.7 });
      }
    }
  }

  private shot(p: Shot, t: number) {
    if (p.t < 0) return;
    const g = this.gl;
    const d = Math.sign(p.vx) || 1;
    const big = p.big ? 1.35 : 1;
    const c = rgb(p.glow);
    const k = Math.atan2(p.vy, p.vx);
    const grow = ease(p.t / 0.12);
    if (p.kind === 'wall') {
      const a = grow * clamp(p.life * 2.5, 0, 1);
      if (p.style === 'gold') {
        this.prop('column', p.x, FLOOR - 43 + 90 * (1 - grow), 0.9, 0, a, [1.4, 1.1, 0.65]);
        g.fx(FX.beam, p.x, 32, 24, 132, c, 0.6 * a, 0, [0.5, 0.02], 3);
        g.fx(FX.glow, p.x, FLOOR - 30, 56, 60, c, 0.4 * a);
        return;
      }
      if (p.style === 'water') {
        g.fx(FX.water, p.x, FLOOR - 38 * grow, 24, 44 * grow, [1, 1, 1], a, 0, [0, 0.9, 1], 5);
        g.fx(FX.ring, p.x, FLOOR + 1, 34, 8, WATER, 0.7 * a, 0, [0.3]);
        if (rand() < 0.8) this.spray(3, p.x, FLOOR - 74 * rand(), 60, WATER, { up: 50, life: 0.5 });
        return;
      }
      if (p.style === 'sand') {
        for (let n = 0; n < 7; n++) g.fx(FX.smoke, p.x + Math.sin(t * 7 + n) * 6, FLOOR - 6 - n * 12, 22 - n * 0.9, 13, [0.62, 0.44, 0.22], 0.85 * a, 0, [], n * 2.3);
        if (rand() < 0.8) this.gl.spawn(PART.dust, p.x + (rand() - 0.5) * 20, FLOOR - 4, (rand() - 0.5) * 40, -120 - rand() * 60, 0.9, 5, [0.62, 0.44, 0.22], 0.5);
        return;
      }
      g.fx(FX.fire, p.x, FLOOR - 40, 19, 46, [1, 1, 1], a, 0, [0], 7);
      g.fx(FX.beam, p.x, 32, 20, 132, FIRE, 0.55 * a, 0, [0.5, 0.05], 3);
      g.fx(FX.glow, p.x, FLOOR - 26, 62, 60, FIRE, 0.42 * a);
      g.fx(FX.crack, p.x, FLOOR + 3, 28, 8, [1, 0.4, 0.1], a, 0, [0], 6);
      if (rand() < 0.7) g.spawn(PART.spark, p.x + (rand() - 0.5) * 20, FLOOR - rand() * 30, (rand() - 0.5) * 30, -90 - rand() * 80, 0.8, 1.1, FIRE);
      return;
    }
    if (p.kind === 'wave') {
      if (p.style === 'serpent') {
        this.prop('serpent', p.x - d * 22, FLOOR - 8 + Math.sin(t * 17) * 0.8, 0.86 * grow + 0.1, Math.sin(t * 15) * 0.05, 1, [1, 1, 1], d);
        if (rand() < 0.4) this.dust(p.x - d * 30, 1, 20, -d, 3.5);
        return;
      }
      if (p.style === 'water') {
        const h = (p.big ? 66 : 50) * grow;
        g.fx(FX.water, p.x - d * 20, FLOOR - h / 2 + 3, 40 * big, h / 2 + 3, [1, 1, 1], 1, 0, [d, 0.35, 1], 1);
        g.fx(FX.smoke, p.x + d * 8, FLOOR - 4, 26, 10, [0.8, 0.92, 1], 0.5, 0, [], t);
        if (rand() < 0.9) this.spray(3, p.x + d * 10, FLOOR - h * rand(), 70, WATER, { up: 40, life: 0.5, size: 1 });
        return;
      }
      if (p.style === 'furnace' || p.style === 'fire' || p.style === 'torch') {
        for (let n = 0; n < 3; n++) g.fx(FX.fire, p.x - d * n * 13, FLOOR - (20 - n * 4) * big, (15 - n * 2) * big, (25 - n * 5) * big, [1, 1, 1], grow, d * 0.18, [0], n * 3);
        g.fx(FX.glow, p.x - d * 8, FLOOR - 16, 56, 42, FIRE, 0.6);
        if (rand() < 0.8) this.spray(2, p.x, FLOOR - 8, 60, FIRE, { up: 70, life: 0.7 });
        return;
      }
      if (p.style === 'sand' || p.style === 'dark') {
        const dk = p.style === 'dark';
        const sc: RGB = dk ? [0.03, 0.005, 0.06] : [0.62, 0.44, 0.22];
        for (let n = 0; n < 5; n++) g.fx(FX.smoke, p.x - d * n * 12, FLOOR - (17 - n * 2) * big, (24 - n * 2) * big, (24 - n * 4) * big, sc, grow * (1 - n * 0.14), 0, [], n * 2 + t * 0.6);
        if (dk) {
          g.fx(FX.glow, p.x, FLOOR - 14, 48, 32, rgb(p.color), 0.9);
          this.prop('darkhand', p.x + d * 6, FLOOR - 17 + Math.sin(t * 13) * 2, 0.75 * grow + 0.05, d * 0.75, 1, [1, 1, 1], d);
        } else if (rand() < 0.8) this.dust(p.x, 2, 70, d, 6);
        return;
      }
      if (p.style === 'sound') {
        g.fx(FX.sound, p.x - d * 14, FLOOR - 22, 46 * big, 40 * big, c, 1.3 * grow, 0, [0, d]);
        for (let n = 0; n < 3; n++) g.fx(FX.ring, p.x - d * n * 13, FLOOR - 20, 7, (26 - n * 5) * big, c, 1 - n * 0.28, 0, [0.35]);
        if (rand() < 0.6) this.dust(p.x, 1, 60, d, 5);
        return;
      }
      const h = (p.big ? 46 : 34) * grow;
      g.fx(FX.beam, p.x, FLOOR - h, 17 * big, h * 1.15, c, 1.2, 0, [1, 0.05], 2);
      g.fx(FX.streak, p.x - d * 20, FLOOR - h * 0.45, 40, h * 0.7, rgb(p.color), 0.8, d > 0 ? 0 : Math.PI);
      if (p.style === 'grain') this.prop('sheaf', p.x, FLOOR - 17, 0.9, Math.sin(t * 9) * 0.3);
      if (rand() < 0.8) this.spray(2, p.x, FLOOR - rand() * h, 50, c, { up: 40, life: 0.5 });
      return;
    }
    switch (p.style) {
      case 'stone':
        g.fx(FX.streak, p.x - Math.cos(k) * 19, p.y - Math.sin(k) * 19, 22 * big, 4.4 * big, [0.8, 0.82, 0.9], 0.6, k);
        this.prop('stone', p.x, p.y, 0.78 * big, t * 21);
        return;
      case 'spear':
        g.fx(FX.streak, p.x - Math.cos(k) * 40, p.y - Math.sin(k) * 40, 46, 6, [0.75, 0.8, 0.95], 0.5, k);
        this.prop('spear', p.x - Math.cos(k) * 14, p.y - Math.sin(k) * 14, 1.15 * big, k);
        return;
      case 'net': {
        const r = (8 + Math.min(12, p.t * 34)) * big;
        g.fx(FX.net, p.x, p.y, r * (1 + 0.08 * Math.sin(t * 18)), r * 1.15, [1, 1, 1], 1, t * 1.6 * d);
        g.fx(FX.streak, p.x - d * r * 1.5, p.y, r * 1.5, r * 0.5, WATER, 0.3, d > 0 ? 0 : Math.PI);
        return;
      }
      case 'feather':
        g.fx(FX.streak, p.x - Math.cos(k) * 22, p.y - Math.sin(k) * 22, 32 * big, 7 * big, c, 1, k);
        this.prop('feather', p.x, p.y, 0.72 * big, k + Math.sin(t * 14 + p.vy) * 0.08, 1, [1.4, 1.35, 1.2]);
        return;
      case 'jar':
        g.fx(FX.glow, p.x, p.y, 30, 30, FIRE, 0.8);
        g.fx(FX.fire, p.x, p.y - 12, 8, 14, [1, 1, 1], 0.9, 0, [0], 3);
        this.prop('jar', p.x, p.y, 0.85 * big, t * 7 * d);
        if (rand() < 0.7) this.spray(1, p.x, p.y, 30, FIRE, { life: 0.5 });
        return;
      case 'word':
        g.fx(FX.sun, p.x, p.y, 34 * big, 30 * big, c, 0.8);
        g.fx(FX.streak, p.x - Math.cos(k) * 24, p.y - Math.sin(k) * 24, 34, 15, rgb(p.color), 0.8, k);
        this.prop('scroll', p.x, p.y, 0.72 * big, Math.sin(t * 9) * 0.16);
        return;
      case 'veil':
        for (let n = 0; n < 7; n++) g.fx(FX.streak, p.x - d * n * 7, p.y + Math.sin(t * 13 - n * 0.75) * 7, 9, 5, rgb(p.color), 1.1 - n * 0.13, k + Math.cos(t * 13 - n * 0.75) * 0.7);
        g.fx(FX.star, p.x, p.y + Math.sin(t * 13) * 7, 15, 15, c, 1.3, t * 4);
        return;
      case 'wind':
        for (let n = 0; n < 3; n++) g.fx(FX.slash, p.x - d * n * 9, p.y, 17 - n * 2, 22 - n * 3, c, 1 - n * 0.3, k, [0.55, 1], n);
        g.fx(FX.streak, p.x - Math.cos(k) * 18, p.y - Math.sin(k) * 18, 28, 13, rgb(p.color), 0.6, k);
        return;
      case 'fire':
        for (let n = 0; n < 3; n++) g.fx(FX.fire, p.x - Math.cos(k) * n * 9, p.y - Math.sin(k) * n * 9 - 3, 11 - n * 2, 17 - n * 3, [1, 1, 1], 1, k - Math.PI / 2, [0], n * 3);
        this.prop('stone', p.x, p.y, 0.7 * big, t * 15, 1, [1.8, 0.7, 0.3]);
        g.fx(FX.glow, p.x, p.y, 34, 34, FIRE, 0.9);
        if (rand() < 0.8) this.spray(1, p.x, p.y, 40, FIRE, { life: 0.5 });
        return;
      case 'sound':
        g.fx(FX.sound, p.x - d * 8, p.y + 6, 40 * big, 40 * big, c, 1, 0, [0, d]);
        g.fx(FX.ring, p.x, p.y + 6, 9 * big, 24 * big, c, 0.9, 0, [0.3]);
        return;
      case 'poison':
        g.fx(FX.glow, p.x, p.y, 17 * big, 17 * big, [0.35, 1, 0.08], 0.7);
        for (let n = 0; n < 4; n++) g.fx(FX.smoke, p.x - Math.cos(k) * n * 4 + Math.sin(t * 20 + n) * 1.4, p.y - Math.sin(k) * n * 4, (6 - n) * big, (6 - n) * big, [0.16, 0.5, 0.04], 0.9 - n * 0.18, 0, [], n + 1);
        return;
      case 'whisper':
      case 'dark':
        g.fx(FX.glow, p.x, p.y, 28 * big, 28 * big, p.style === 'whisper' ? [1, 0.1, 0.14] : rgb(p.color), 0.7);
        g.fx(FX.smoke, p.x - Math.cos(k) * 7, p.y, 19 * big, 14 * big, [0.02, 0, 0.03], 1, 0, [], t);
        g.fx(FX.star, p.x, p.y, 9 * big, 7 * big, [1, 0.16, 0.1], 1.2);
        if (rand() < 0.6) g.spawn(PART.dust, p.x, p.y, -p.vx * 0.1, -10, 0.7, 6, [0.03, 0.01, 0.05], 0.7);
        return;
      default:
        g.fx(FX.streak, p.x - Math.cos(k) * 18, p.y - Math.sin(k) * 18, 28 * big, 9 * big, rgb(p.color), 0.9, k);
        g.fx(FX.sun, p.x, p.y, 17 * big, 17 * big, c, 0.9);
        if (rand() < 0.7) g.spawn(PART.spark, p.x, p.y, -p.vx * 0.12, (rand() - 0.5) * 40, 0.45, 1, c);
    }
  }

  // ---------------------------------------------------------------- supremes

  /** Once per blow of the scene: true on the frame it lands. */
  private beat(e: number, ticks: number[]) {
    if (this.cineN < ticks.length && e >= ticks[this.cineN]) {
      this.cineN++;
      return this.cineN;
    }
    return 0;
  }

  /** Behind the middle scenery: the giant, the night of the dream. */
  private cineBack(f: Fight, e: number, w: number) {
    const c = f.cine!;
    const g = this.gl;
    if (c.id === 'jose') {
      const n = ease(e / 0.3) * (1 - ease((e - 1.75) / 0.2));
      g.fx(FX.smoke, w / 2, 60, w * 1.1, 150, [0.004, 0.006, 0.03], 1.1 * n, 0, [], 2);
      for (let i = 0; i < 26; i++) g.fx(FX.star, (i * 97.3) % w, (i * 41.7) % 95, 3.2, 3.2, [0.8, 0.85, 1], n * (0.35 + 0.3 * Math.sin(this.t * 4 + i)));
    }
  }

  /** On the floor and right behind the fighters. */
  private cineFloor(f: Fight, e: number) {
    const c = f.cine!;
    const s = f[c.by];
    const g = this.gl;
    const kit = kitOf(c.id);
    if (!kit) return;
    const col = rgb(kit.u.color);
    const glow = rgb(kit.u.glow);
    const last = CINE[c.id].ticks[CINE[c.id].ticks.length - 1];
    if (e < 0) {
      // Everyone calls the supreme in the light of their own colour.
      const k = ease(c.t / 0.4);
      const y = s.y - 52 * s.size;
      for (let n = 0; n < 7; n++) g.fx(FX.beam, s.x, y, 9, 260, col, 0.2 * k, n * 0.449 + this.t * 0.35, [0.25, 0], n);
      g.fx(FX.sun, s.x, y, 84 * k, 84 * k, col, 0.26 * k);
      g.fx(FX.crack, s.x, FLOOR + 3, 60 * k, 12, glow, k, 0, [0], 9);
      const a = rand() * 6.28;
      g.spawn(PART.spark, s.x + Math.cos(a) * 70, y + Math.sin(a) * 70, -Math.cos(a) * 170, -Math.sin(a) * 170, 0.42, 1.5, glow);
      if (rand() < 0.5) this.spray(1, s.x + (rand() - 0.5) * 40, FLOOR - 2, 30, glow, { up: 90, life: 0.8 });
      return;
    }
    if (c.res !== 'hit') return;
    const o = c.by === 'a' ? f.b : f.a;
    if (c.id === 'davi') {
      // The shadow of the giant rises behind the foe, and falls with one stone.
      const sheet = this.sheets.get('golias-m');
      const fall = ease((e - 1.35) / 0.4);
      const a = ease(e / 0.4) * (1 - ease((e - 1.6) / 0.15));
      g.fx(FX.smoke, c.x, 100, 110, 100, [0.03, 0.012, 0.01], 0.8 * a, 0, [], 4);
      g.fx(FX.glow, c.x, 70, 130, 120, [0.7, 0.12, 0.04], 0.4 * a);
      g.flush(this.props);
      if (sheet) {
        const list = fall > 0 ? sheet.anims.death! : sheet.anims.idle!;
        const i = fall > 0 ? Math.min(list.length - 1, Math.floor(fall * list.length)) : Math.floor(e * 8) % list.length;
        g.body({ sheet, a: list[i], x: c.x + s.face * (16 + fall * 20), y: FLOOR + 6, face: -s.face, size: 2.05, alpha: 0.86 * a, tint: [0.2, 0.13, 0.12], rim: [1.3, 0.26, 0.08] });
      }
    } else if (c.id === 'moises') {
      const open = ease(e / 0.45);
      const shut = ease((e - 1.3) / 0.25);
      g.fx(FX.glow, c.x, 90, 110, 110, [0.12, 0.45, 0.8], 0.45 * open);
      // The bed of the sea, and the far walls.
      for (const sd of [-1, 1]) g.fx(FX.water, c.x + sd * (92 - 46 * shut), 92 - 6 * open, 52, 92 * open, [0.5, 0.6, 0.75], 1, 0, [sd * -1, 0.9, 1], sd + 3);
      this.seaWall(c.x, e, last, -s.face);
      this.light(c.x, 60, 200, 0.8, [0.2, 0.6, 1]);
    } else if (c.id === 'ester') {
      const k = ease(e / 0.2) * (1 - ease((e - 1.6) / 0.25));
      g.fx(FX.dial, c.x, FLOOR - 58, 74, 74, [0.62, 0.34, 1], 1.1 * k, 0, [e < 1.3 ? 2.2 + Math.floor(e * 3) * 0.12 : 2.6 + (e - 1.3) * 16]);
      g.fx(FX.dial, c.x, FLOOR + 2, 84, 15, [1, 0.7, 0.24], 0.8 * k, 0, [this.t]);
      this.light(c.x, FLOOR - 60, 180, k, [0.6, 0.4, 1]);
    } else if (c.id === 'jose') {
      const k = ease(e / 0.4);
      const x = c.x;
      const drop = ease((e - 1.25) / 0.3);
      g.fx(FX.moon, x - 74 + 34 * drop, 44 + 30 * drop, 26, 26, [0.5, 0.6, 1], k);
      g.fx(FX.sun, x + 70 - 62 * drop, 42 + 10 * drop, 58 + 22 * drop, 58 + 22 * drop, [1, 0.62, 0.2], k * (1 - 0.35 * drop), 0, [1]);
      this.light(x, 50, 220, k * (0.6 + drop), [1, 0.8, 0.5]);
    } else if (c.id === 'sansao') this.light(c.x, 60, 190, 0.7, [1, 0.7, 0.4]);
    else if (c.id === 'pedro') {
      const k = ease(e / 0.3);
      // The sea of Galilee spreads under their feet.
      g.fx(FX.smoke, c.x, FLOOR + 3, 150 * k, 17 * k, [0.02, 0.16, 0.27], 1.25, 0, [], 2);
      for (let n = 0; n < 3; n++) {
        const q = (this.t * 0.8 + n / 3) % 1;
        g.fx(FX.ring, c.x, FLOOR + 3, 125 * k * q, 13 * k * q, WATER, 0.9 * (1 - q), 0, [0.2]);
      }
      this.light(c.x, FLOOR - 40, 170, 0.7, [0.3, 0.7, 1]);
    }
    void o;
  }

  /** One of the two walls of the sea, open and then closing on the foe. */
  private seaWall(x0: number, e: number, last: number, sd: number) {
    const after = clamp((e - last) / 0.3, 0, 1);
    const open = ease(e / 0.45);
    const shut = ease((e - 1.25) / 0.3);
    const h = 88 * open * (1 - after * 0.8);
    const x = x0 + sd * (88 - 64 * shut);
    this.gl.fx(FX.water, x + sd * 20, FLOOR + 12 - h, 66, h, [1, 1, 1], 0.95 * (1 - after), 0, [-sd * (0.4 + shut), 0.75 + 0.25 * (1 - shut), 1], sd + 8);
    if (rand() < 0.9) this.spray(3, x - sd * 26, FLOOR - rand() * h * 1.7, 80, WATER, { up: 20, life: 0.6, size: 1.1 });
    const swim = (e * 0.8 + (sd > 0 ? 0.3 : 0)) % 1;
    if (shut < 0.2) this.prop(sd > 0 ? 'fish' : 'fish2', x + sd * (28 - swim * 40), 74 + Math.sin(e * 9 + sd) * 8, 0.8, Math.sin(e * 12) * 0.2, 0.55 * open * Math.sin(swim * Math.PI), [0.5, 0.75, 1], -sd);
  }

  /** In front of the fighters: the blow itself. */
  private cineFront(f: Fight, e: number, w: number) {
    const c = f.cine!;
    if (e < 0 || c.res !== 'hit') return;
    const s = f[c.by];
    const o = c.by === 'a' ? f.b : f.a;
    const g = this.gl;
    const { ticks } = CINE[c.id];
    const last = ticks[ticks.length - 1];
    const hit = this.beat(e, ticks);
    const end = hit === ticks.length;
    const chest = o.y - 48 * o.size;
    const after = clamp((e - last) / 0.35, 0, 1);
    if (hit) this.punch = end ? 2 : 0.8;
    switch (c.id) {
      case 'davi': {
        const hx = s.x + s.face * 24;
        const hy = s.y - 74 * s.size;
        if (e < 0.55) {
          // A first stone opens the guard.
          const k = clamp((e - 0.3) / 0.25, 0, 1);
          if (k > 0) {
            const x = lerp(hx, c.x, k);
            const y = lerp(hy, chest, k);
            g.fx(FX.streak, x - s.face * 20, y, 30, 5, [1, 0.95, 0.8], 0.9, s.face > 0 ? 0 : Math.PI);
            this.prop('stone', x, y, 1, this.t * 25);
          }
        } else if (e < last) {
          // The one that matters flies slowly, shining, to the forehead.
          const k = clamp((e - 0.75) / (last - 0.75), 0, 1);
          const q = k < 0.75 ? k * 0.7 : 0.525 + (k - 0.75) * 1.9;
          if (k > 0) {
            const x = lerp(hx, c.x + s.face * 10, q);
            const y = lerp(hy, 46, q) - Math.sin(q * Math.PI) * 10;
            const a = Math.atan2(46 - hy, (c.x - hx) || 1);
            g.fx(FX.sun, x, y, 34, 34, [1, 0.82, 0.45], 0.9);
            g.fx(FX.streak, x - Math.cos(a) * 36, y - Math.sin(a) * 36, 48, 13, [1, 0.8, 0.45], 1.2, a);
            this.prop('stone', x, y, 1.7, this.t * 7);
            this.light(x, y, 130, 1.2, [1, 0.85, 0.55]);
            this.spray(2, x, y, 40, [1, 0.8, 0.4], { life: 0.5 });
          }
        }
        if (end) {
          this.spray(46, c.x, 46, 300, [1, 0.85, 0.5], { life: 0.7, size: 1.7 });
          this.spray(16, c.x, 46, 170, [0.4, 0.36, 0.3], { kind: PART.debris, life: 1, size: 1.6 });
          this.dust(c.x, 40, 260, 0, 13);
        }
        if (after > 0 && after < 1) g.fx(FX.ring, c.x, 48, 30 + after * 130, 30 + after * 130, [1, 0.85, 0.5], 1.6 * (1 - after), 0, [0.2]);
        break;
      }
      case 'sansao': {
        // Two columns lean, break and bring the roof with them.
        const side = 62;
        const push = ease((e - 0.2) / 1.0);
        const fall = ease((e - 1.05) / 0.45);
        for (const sd of [-1, 1]) {
          const lean = -sd * (0.07 * push + 1.15 * fall);
          this.prop('column', c.x + sd * (side - 30 * fall), FLOOR - 45 + 6 * fall, 1.02, lean + Math.sin(this.t * 60) * 0.006 * push, clamp((last + 0.4 - e) * 6, 0, 1) * ease(e / 0.12), [0.95, 0.9, 0.82]);
          if (push > 0.2 && rand() < 0.5) this.spray(1, c.x + sd * side, FLOOR - rand() * 90, 40, [0.5, 0.4, 0.28], { kind: PART.debris, life: 0.9, size: 1.3 });
        }
        const y = lerp(-14, 4, push) + Math.pow(clamp((e - 1.12) / (last - 1.12), 0, 1), 2) * (FLOOR - 24);
        this.prop('lintel', c.x, Math.min(FLOOR - 9, y), 1.75, fall * 0.12, clamp((last + 0.4 - e) * 6, 0, 1), [0.95, 0.9, 0.82]);
        for (let n = 0; n < 7; n++) {
          const q = (e - 0.35 - n * 0.14) / 0.42;
          if (q > 0 && q < 1) this.prop((['rock1', 'rock2', 'rock3'] as const)[n % 3], c.x + Math.sin(n * 41) * 58, q * q * FLOOR, 1 + (n % 3) * 0.3, e * 5 + n);
        }
        if (hit) {
          this.dust(c.x, end ? 34 : 12, end ? 340 : 160, 0, end ? 11 : 7);
          this.spray(end ? 50 : 12, c.x + (rand() - 0.5) * 50, FLOOR - 10, end ? 260 : 140, [0.45, 0.36, 0.25], { kind: PART.debris, up: 120, life: 1.1, size: 2 });
        }
        if (after > 0) g.fx(FX.smoke, c.x, FLOOR - 24, 120 * after + 30, 30 * after + 10, mul([0.42, 0.34, 0.25], PLACES[this.stage].key), 0.7 * (1 - after), 0, [], 5);
        break;
      }
      case 'moises': {
        this.seaWall(c.x, e, last, s.face);
        if (hit) {
          this.spray(end ? 80 : 22, c.x, FLOOR - 40, end ? 300 : 170, WATER, { up: 120, life: 0.9, size: 1.7 });
          this.spray(end ? 22 : 7, c.x, FLOOR - 14, 170, [0.7, 0.88, 1], { kind: PART.dust, up: 40, life: 0.7, size: 9, a: 0.3 });
        }
        if (after > 0 && after < 1) g.fx(FX.water, c.x, FLOOR - 46 * (1 - after), 70, 60 * (1 - after), [1, 1, 1], 1 - after, 0, [0, 0.9, 1], 3);
        break;
      }
      case 'pedro': {
        // The net falls wide, closes full of fish, is hauled up and slammed down.
        const drop = ease(e / 0.35);
        const lift = ease((e - 0.85) / 0.4) * (1 - ease((e - 1.35) / 0.2));
        const y = lerp(-40, chest, drop) - 46 * lift;
        const r = lerp(64, 34, ease((e - 0.35) / 0.4));
        const a = 1 - after;
        for (let n = 0; n < 11; n++) {
          const q = clamp((e - 0.3 - n * 0.05) / 0.25, 0, 1);
          if (q <= 0) continue;
          const k = n * 2.399;
          this.prop(n % 2 ? 'fish' : 'fish2', c.x + Math.cos(k) * r * 0.66 + after * Math.cos(k) * 90, y + Math.sin(k) * r * 0.62 - 60 * (1 - q) + after * after * 70, 0.7, k + Math.sin(this.t * 16 + n) * 0.4, q * a);
        }
        g.fx(FX.net, c.x, y, r, r * 1.12, [1, 1, 1], a, Math.sin(this.t * 7) * 0.05);
        // The rope to his hands.
        const hx = s.x + s.face * 20;
        const hy = s.y - 56 * s.size;
        const rx = c.x - s.face * r * 0.8;
        g.fx(FX.streak, (hx + rx) / 2, (hy + y) / 2, Math.hypot(rx - hx, y - hy) / 2, 1.6, [0.6, 0.45, 0.25], 0.8 * a, Math.atan2(y - hy, rx - hx));
        if (rand() < 0.8) this.spray(2, c.x + (rand() - 0.5) * r, y + r * 0.6, 60, WATER, { life: 0.6, size: 1.1 });
        if (hit) {
          this.spray(end ? 60 : 16, c.x, end ? FLOOR - 12 : y, end ? 260 : 130, WATER, { up: end ? 150 : 30, life: 0.8, size: 1.6 });
          if (end) this.dust(c.x, 26, 230, 0, 11);
        }
        if (after > 0) g.fx(FX.ring, c.x, FLOOR, 30 + after * 130, 8 + after * 26, WATER, 1.5 * (1 - after), 0, [0.3]);
        break;
      }
      case 'ester': {
        // Strikes from every side while time stands still; then the decree falls, sealed.
        ticks.slice(0, -1).forEach((k, n) => {
          const q = (e - k + 0.06) / 0.34;
          if (q < 0 || q > 1) return;
          const a = [0.5, -0.6, 2.5, -2.4, 1.5][n % 5];
          g.fx(FX.streak, c.x + Math.cos(a) * (q - 0.35) * 70, chest + Math.sin(a) * (q - 0.35) * 70, 74, 9, [0.85, 0.55, 1], 1.8 * (1 - q), a);
          g.fx(FX.slash, c.x, chest, 40, 40, [0.8, 0.5, 1], 1.3 * (1 - q), a, [q, n % 2 ? 1 : -1], n);
        });
        if (e > 0.95) {
          const k = clamp((e - 1.0) / (last - 1.0), 0, 1);
          const y = lerp(30, chest - 6, k * k * k);
          this.prop('scroll', c.x, y, 1.5 + 0.2 * Math.sin(e * 5), 0, ease((e - 0.95) / 0.15) * (1 - after));
          this.prop('seal', c.x, y + 12, lerp(2.4, 1.1, ease((e - 1.2) / 0.25)), 0, ease((e - 1.2) / 0.12) * (1 - after));
          g.fx(FX.sun, c.x, y, 60, 50, [1, 0.72, 0.3], 0.5 * (1 - after));
          this.light(c.x, y, 160, 1, [1, 0.8, 0.45]);
        }
        if (hit) this.spray(end ? 60 : 9, c.x, chest, end ? 260 : 150, end ? [1, 0.76, 0.32] : [0.8, 0.5, 1], { life: 0.7, size: 1.5 });
        if (after > 0) g.fx(FX.ring, c.x, chest, 20 + after * 150, 20 + after * 150, [1, 0.78, 0.35], 1.7 * (1 - after), 0, [0.18]);
        break;
      }
      case 'jose': {
        // Eleven stars, then the sun and the moon bow over the foe.
        for (let n = 0; n < 11; n++) {
          const q = (e - 0.12 - n * 0.07) / 0.24;
          if (q < 0 || q > 1.3) continue;
          const x0 = c.x + Math.sin(n * 2.3) * 110;
          const k = clamp(q, 0, 1);
          const tx = c.x + Math.sin(n * 5.1) * 12;
          const x = lerp(x0, tx, k);
          const y = lerp(-10, chest + Math.cos(n * 3) * 16, k);
          const a = Math.atan2(chest + 10, tx - x0);
          if (q <= 1) {
            g.fx(FX.streak, x - Math.cos(a) * 26, y - Math.sin(a) * 26, 36, 5, [0.6, 0.7, 1], 1.4, a);
            g.fx(FX.star, x, y, 14, 14, [1, 0.94, 0.7], 1.5, this.t * 3);
          } else g.fx(FX.star, tx, y, 26 * (1.6 - q), 26 * (1.6 - q), [1, 0.94, 0.7], (1.3 - q) * 4);
        }
        const b = ease((e - 1.35) / 0.15) * (1 - after);
        g.fx(FX.beam, c.x, 40, 34, 136, [1, 0.7, 0.28], 0.7 * b, 0, [1.8, 0.1], 3);
        if (hit) this.spray(end ? 70 : 7, c.x, chest, end ? 280 : 140, end ? [1, 0.8, 0.36] : [0.7, 0.78, 1], { life: 0.7, size: 1.4 });
        if (after > 0) g.fx(FX.ring, c.x, FLOOR, 30 + after * 150, 8 + after * 30, [1, 0.8, 0.4], 1.6 * (1 - after), 0, [0.25]);
        break;
      }
    }
    void w;
  }
}
