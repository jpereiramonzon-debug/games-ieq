/**
 * Online fights of the Arena. The host's phone runs the fight (the same engine as the tournament,
 * without the AI) and sends a snapshot every frame; the guest sends its buttons and plays the
 * snapshots back about 70 ms late, interpolating positions so motion stays smooth on an uneven
 * network. The host (P1) plays side a and the guest (P2) side b. Effects (sparks, rings, texts) and sound events travel once, when they appear.
 */
import type { Fight, FightEvent, FState, Input, Pop, Ring } from './engine';
import { noInput } from './engine';

/** Peer id prefix of Arena rooms (kept apart from the David duo rooms). */
export const ARENA_PREFIX = 'jogosieq-arena-';
/** Version of the fight messages: raise it whenever the snapshot changes. */
export const ARENA_V = 7;
export type Side = 'a' | 'b';

// ------------------------------------------------------------------ input

const BITS: (keyof Input)[] = ['left', 'right', 'block', 'jump', 'light', 'heavy', 'special', 'dodge'];
export const packInput = (i: Partial<Input>) => BITS.reduce((n, k, b) => (i[k] ? n | (1 << b) : n), 0);
export const unpackInput = (n: number): Input => {
  const i = noInput();
  BITS.forEach((k, b) => (i[k] = !!(n & (1 << b))));
  return i;
};

/** Host side: what the guest is holding plus the presses not yet used by the engine. */
export class RemotePad {
  private held = 0;
  private edges = 0;
  set(held: number, edges: number) {
    this.held = held & 0b111;
    this.edges |= edges & ~0b111;
  }
  take(): Input {
    const i = unpackInput(this.held | this.edges);
    this.edges = 0;
    return i;
  }
}

// ------------------------------------------------------------------ snapshot

const FK = ['x', 'y', 'vx', 'vy', 'face', 'hp', 'max', 'en', 'mode', 't', 'atk', 'combo', 'comboT', 'inv', 'dodgeCd', 'flash', 'buffer', 'superMove', 'fired', 'guard', 'anim', 'rounds', 'size', 'dot', 'dotDps', 'dotKind', 'netT', 'counterT', 'armorT', 'skill', 'grabT', 'react', 'len', 'hitT', 'hitPow', 'hitReg', 'hitDir', 'fall', 'squat', 'landT', 'step'] as const;
const r2 = (v: number) => Math.round(v * 100) / 100;
const packF = (s: FState) => FK.map((k) => (typeof s[k] === 'number' ? r2(s[k] as number) : s[k]));

export interface Snap {
  t: 's';
  /** Host clock (seconds) and world width. */
  ht: number;
  w: number;
  a: unknown[];
  b: unknown[];
  g: [string, number, number, number, number, number, number, number, string, number, number];
  bn: Fight['banner'];
  cn: Fight['cine'];
  win: Side | '';
  rw: Side | '';
  sh: unknown[];
  st: unknown[];
  /** New effects: sparks packed as [x, y, vx, vy, life, max, color, size], rings and texts. */
  fx: [(number | string)[][], Ring[], Pop[]];
  ev: [FightEvent, Side | ''][];
}

/** Builds snapshots on the host; remembers which effects already went out. */
export class Snapper {
  private sent = new WeakSet<object>();
  private events: [FightEvent, Side | ''][] = [];
  event(f: Fight | null, e: FightEvent, s?: FState) {
    this.events.push([e, !s || !f ? '' : s === f.a ? 'a' : 'b']);
  }
  take(f: Fight, ht: number): Snap {
    const side = (s: FState | null): Side | '' => (!s ? '' : s === f.a ? 'a' : 'b');
    const fresh = <T extends object>(list: T[]) => list.filter((o) => !this.sent.has(o) && (this.sent.add(o), true));
    const ev = this.events;
    this.events = [];
    return {
      t: 's',
      ht: r2(ht),
      w: f.w,
      a: packF(f.a),
      b: packF(f.b),
      g: [f.phase, r2(f.phaseT), f.round, r2(f.clock), r2(f.shake), r2(f.hitstop), r2(f.slow), r2(f.screenFlash), f.screenColor, f.perfect, r2(f.darken)],
      bn: f.banner,
      cn: f.cine && { ...f.cine },
      win: side(f.winner),
      rw: side(f.roundWinner),
      sh: f.shots.map((p) => ({ ...p, owner: side(p.owner) })),
      st: f.strikes.map((p) => ({ ...p, owner: side(p.owner) })),
      fx: [fresh(f.sparks).map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy), r2(p.life), r2(p.max), p.color, p.size]), fresh(f.rings), fresh(f.pops)],
      ev,
    };
  }
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Writes a snapshot into the guest's copy of the fight, scaled to the guest's screen width. */
function apply(f: Fight, s: Snap, next: Snap | null, k: number) {
  const sx = f.w / s.w;
  const load = (st: FState, v: unknown[], nv: unknown[] | undefined) => {
    const o = st as unknown as Record<string, unknown>;
    FK.forEach((key, i) => (o[key] = v[i]));
    if (nv) {
      st.x = lerp(v[0] as number, nv[0] as number, k);
      st.y = lerp(v[1] as number, nv[1] as number, k);
    }
    st.x *= sx;
    st.vx *= sx;
  };
  load(f.a, s.a, next?.a);
  load(f.b, s.b, next?.b);
  const [phase, phaseT, round, clock, shake, hitstop, slow, flash, color, perfect, darken] = s.g;
  Object.assign(f, { phase, phaseT, round, clock, shake, hitstop, slow, screenFlash: flash, screenColor: color, perfect, darken: darken ?? 0 });
  f.banner = s.bn ? { ...s.bn } : null;
  f.cine = s.cn ? { ...s.cn, x: s.cn.x * sx } : null;
  const who = (x: string) => (x === 'a' ? f.a : x === 'b' ? f.b : null);
  f.winner = who(s.win);
  f.roundWinner = who(s.rw);
  f.result = f.winner ? (f.winner === f.a ? 'win' : 'lose') : null;
  const owned = <T>(list: unknown[]) => list.map((p) => ({ ...(p as object), owner: who((p as { owner: string }).owner) ?? f.a, x: (p as { x: number }).x * sx }) as T);
  f.shots = owned(s.sh);
  f.strikes = owned(s.st);
}

/**
 * Guest side: a short queue of snapshots played back a little late. Every frame it applies the
 * snapshots that are due (their effects and sounds once) and interpolates towards the next one.
 */
export class Playback {
  private q: Snap[] = [];
  private play = -1;
  private cur: Snap | null = null;
  constructor(private onEvent: (e: FightEvent, side: Side | '') => void) {}
  push(s: Snap) {
    this.q.push(s);
    if (this.q.length > 40) this.q.shift();
  }
  step(f: Fight, dt: number) {
    const newest = this.q.length ? this.q[this.q.length - 1].ht : this.cur ? this.cur.ht : -1;
    if (newest < 0) return false;
    // About 100 ms behind the newest snapshot: enough to ride out an uneven Wi-Fi.
    const target = newest - 0.1;
    if (this.play < 0 || Math.abs(target - this.play) > 0.3) this.play = target;
    else this.play += dt + (target - this.play) * 0.08;
    while (this.q.length && this.q[0].ht <= this.play) {
      const s = this.q.shift()!;
      this.cur = s;
      const sx = f.w / s.w;
      const [sparks, rings, pops] = s.fx;
      for (const [x, y, vx, vy, life, max, color, size] of sparks as [number, number, number, number, number, number, string, number][])
        f.sparks.push({ x: x * sx, y, vx: vx * sx, vy, life, max, color, size });
      for (const r of rings) f.rings.push({ ...r, x: r.x * sx });
      for (const p of pops) f.pops.push({ ...p, x: p.x * sx });
      for (const [e, side] of s.ev) this.onEvent(e, side);
    }
    if (!this.cur) return false;
    const next = this.q[0] ?? null;
    const k = next ? Math.max(0, Math.min(1, (this.play - this.cur.ht) / Math.max(0.001, next.ht - this.cur.ht))) : 0;
    apply(f, this.cur, next, k);
    f.tickFx(dt);
    return true;
  }
}
