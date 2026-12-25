/**
 * Fight engine of the Arena: two fighters on a floor, light and heavy attacks that chain into
 * combos, blocking, dodging, an energy bar that powers the special move (a stronger "supremo" when
 * full), projectiles and effects, and an AI that plays the evil side. Pure simulation: drawing is
 * in draw.ts and the screen in Arena.tsx.
 */
import { assertMatch, type Fighter } from './fighters';
import { movesOf, type FxStyle, type HeavyMod, type OnHit } from './moves';

export const FLOOR = 160;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const SPECIAL_COST = 35;

export interface Input {
  left: boolean;
  right: boolean;
  block: boolean;
  /** Edge-triggered: true for the frame the button went down. */
  jump: boolean;
  light: boolean;
  heavy: boolean;
  special: boolean;
  dodge: boolean;
}
export const noInput = (): Input => ({ left: false, right: false, block: false, jump: false, light: false, heavy: false, special: false, dodge: false });

type Mode = 'free' | 'attack' | 'special' | 'hurt' | 'block' | 'dodge' | 'stun' | 'ko' | 'win';
type AtkKind = 'light' | 'heavy';

interface Atk {
  kind: AtkKind;
  startup: number;
  active: number;
  recover: number;
  reach: number;
  dmg: number;
  push: number;
  hit: boolean;
  combo: number;
  mod: HeavyMod | null;
  /** Double blows: hits still to land and when the next one may land. */
  left: number;
  next: number;
  swung: boolean;
}

export interface FState {
  f: Fighter;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  hp: number;
  max: number;
  en: number;
  mode: Mode;
  t: number;
  atk: Atk | null;
  /** Consecutive hits that chained in time. */
  combo: number;
  comboT: number;
  inv: number;
  dodgeCd: number;
  flash: number;
  /** Buffered button pressed slightly early (keeps combos smooth). */
  buffer: { k: 'light' | 'heavy' | 'special'; t: number } | null;
  superMove: boolean;
  fired: boolean;
  guard: number;
  anim: number;
  rounds: number;
  size: number;
  /** Damage over time (poison or fire): seconds left, damage per second, which one. */
  dot: number;
  dotDps: number;
  dotKind: '' | 'poison' | 'burn';
  /** Caught in Peter's net (seconds, for the drawing). */
  netT: number;
  /** Solomon's counter stance: seconds it stays ready. */
  counterT: number;
  /** Cannot be knocked out of the current move (seconds). */
  armorT: number;
}

/** What a special leaves on the opponent when it lands. */
interface HitFx {
  onHit?: OnHit;
  push?: number;
  pierce?: boolean;
  unblockable?: boolean;
  steal?: number;
}
export interface Shot extends HitFx {
  kind: 'projectile' | 'wave';
  style: FxStyle;
  owner: FState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grav: number;
  homing: boolean;
  /** Keeps going after it hits (walls of water, trumpet blasts). */
  through: boolean;
  hit: boolean;
  dmg: number;
  color: string;
  glow: string;
  big: boolean;
  life: number;
  t: number;
}
export interface Strike extends HitFx {
  kind: 'beam';
  style: FxStyle;
  /** Falls from the sky or bursts out of the ground. */
  from: 'sky' | 'ground';
  owner: FState;
  x: number;
  /** Negative while waiting its turn in a series. */
  t: number;
  warn: number;
  dmg: number;
  color: string;
  glow: string;
  big: boolean;
  done: boolean;
  /** Follows the opponent until its warning starts. */
  track: boolean;
  /** Strikes of one group hit only once in all (a row of rocks). */
  group: number;
  heal: number;
}
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}
export interface Pop {
  text: string;
  x: number;
  y: number;
  t: number;
  color: string;
  big?: boolean;
}
export interface Ring {
  x: number;
  y: number;
  r: number;
  grow: number;
  life: number;
  max: number;
  color: string;
}

export type Phase = 'intro' | 'fight' | 'ko' | 'over';
export type FightEvent = 'hit' | 'heavy' | 'block' | 'special' | 'super' | 'ko' | 'round' | 'fight' | 'whiff' | 'dodge' | 'time' | 'swing' | 'hswing' | 'sphit' | 'jump' | 'land' | 'counter';

const rand = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function fighter(f: Fighter, x: number, face: 1 | -1, bonus: number): FState {
  const max = Math.round((90 + f.resistencia * 12) * (f.size ? 1 + (f.size - 1) * 0.6 : 1) * bonus);
  return {
    f,
    x,
    y: FLOOR,
    vx: 0,
    vy: 0,
    face,
    hp: max,
    max,
    en: 0,
    mode: 'free',
    t: 0,
    atk: null,
    combo: 0,
    comboT: 0,
    inv: 0,
    dodgeCd: 0,
    flash: 0,
    buffer: null,
    superMove: false,
    fired: false,
    guard: 0,
    anim: 0,
    rounds: 0,
    size: f.size ?? 1,
    dot: 0,
    dotDps: 0,
    dotKind: '',
    netT: 0,
    counterT: 0,
    armorT: 0,
  };
}

/** Attack timings: quicker fighters recover faster, stronger ones hit harder. */
function makeAtk(s: FState, kind: AtkKind, combo: number): Atk {
  const quick = 1.15 - s.f.velocidade * 0.06;
  const str = s.f.forca;
  const base = { hit: false, combo, mod: null, left: 1, next: 0, swung: false };
  if (kind === 'light') return { ...base, kind, startup: 0.07 * quick, active: 0.08, recover: 0.13 * quick, reach: 30 * s.size, dmg: 4 + str * 0.6, push: 24 };
  // Each fighter's heavy blow has its own trait (see moves.ts).
  const mod = movesOf(s.f.id).mod;
  const a: Atk = { ...base, kind, mod, startup: 0.19 * quick, active: 0.1, recover: 0.27 * quick, reach: 37 * s.size, dmg: 8 + str * 1.2, push: s.f.id === 'sansao' ? 130 : 80 };
  if (mod === 'reach') {
    a.reach += 14 * s.size;
    a.startup *= 1.1;
  } else if (mod === 'double') {
    a.left = 2;
    a.active = 0.2;
    a.dmg *= 0.62;
  } else if (mod === 'push') a.push *= 1.8;
  else if (mod === 'launch') a.dmg *= 0.92;
  else if (mod === 'lunge') a.startup *= 1.12;
  return a;
}

export class Fight {
  a: FState;
  b: FState;
  w: number;
  phase: Phase = 'intro';
  phaseT = 0;
  round = 1;
  clock = ROUND_TIME;
  shots: Shot[] = [];
  strikes: Strike[] = [];
  sparks: Spark[] = [];
  pops: Pop[] = [];
  rings: Ring[] = [];
  shake = 0;
  hitstop = 0;
  slow = 1;
  screenFlash = 0;
  screenColor = '#ffffff';
  banner: { text: string; sub?: string; t: number } | null = null;
  winner: FState | null = null;
  roundWinner: FState | null = null;
  /** The player (side a) won the match. */
  result: 'win' | 'lose' | null = null;
  perfect = 0;
  /** Darkness over the arena (the final boss's special). */
  darken = 0;
  private groups = new Set<number>();
  private groupN = 0;
  /** Two people play (online): no AI, no difficulty bonus. */
  readonly pvp: boolean;
  private ai: Ai | null;
  constructor(
    hero: Fighter,
    foe: Fighter,
    w: number,
    level: number,
    diff: number,
    private emit: (e: FightEvent, s?: FState) => void = () => undefined,
    opts: { pvp?: boolean } = {},
  ) {
    // The rule of the arena, checked again right before the fight.
    assertMatch(hero, foe);
    this.w = w;
    this.pvp = !!opts.pvp;
    const foeBonus = this.pvp ? 1 : [0.85, 1, 1.12][diff] * (1 + level * 0.04);
    this.a = fighter(hero, w * 0.3, 1, this.pvp ? 1 : [1.15, 1, 0.95][diff]);
    this.b = fighter(foe, w * 0.7, -1, foeBonus);
    this.ai = this.pvp ? null : new Ai(this.b, this.a, clamp(level + diff - 1, 0, 5));
    this.startRound();
  }

  private startRound() {
    for (const [s, x, face] of [
      [this.a, this.w * 0.3, 1],
      [this.b, this.w * 0.7, -1],
    ] as const) {
      s.x = x;
      s.y = FLOOR;
      s.vx = s.vy = 0;
      s.face = face;
      s.hp = s.max;
      s.mode = 'free';
      s.t = 0;
      s.atk = null;
      s.inv = 0;
      s.combo = 0;
      s.guard = 0;
      s.flash = 0;
      s.buffer = null;
      s.en = Math.min(s.en, 30);
    }
    this.shots = [];
    this.strikes = [];
    this.clock = ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundWinner = null;
    this.banner = { text: this.a.rounds === ROUNDS_TO_WIN - 1 && this.b.rounds === ROUNDS_TO_WIN - 1 ? 'Round final' : `Round ${this.round}`, t: 0 };
    this.emit('round');
  }

  resize(w: number) {
    const k = w / this.w;
    this.a.x *= k;
    this.b.x *= k;
    this.w = w;
  }

  /** `inputB` drives side b when two people play; otherwise the AI does. */
  update(dtRaw: number, input: Input, inputB?: Input) {
    if (this.hitstop > 0) {
      this.hitstop -= dtRaw;
      this.tickFx(dtRaw * 0.3);
      return;
    }
    const dt = dtRaw * this.slow;
    this.phaseT += dtRaw;
    if (this.banner) this.banner.t += dtRaw;
    this.shake = Math.max(0, this.shake - dtRaw * 30);
    this.screenFlash = Math.max(0, this.screenFlash - dtRaw * 2.5);
    this.darken = Math.max(0, this.darken - dtRaw * 0.8);

    if (this.phase === 'intro') {
      if (this.phaseT > 1.2 && this.banner?.text !== 'Lute!') {
        this.banner = { text: 'Lute!', t: 0 };
        this.emit('fight');
      }
      if (this.phaseT > 1.9) {
        this.phase = 'fight';
        this.banner = null;
      }
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
    } else if (this.phase === 'fight') {
      this.clock -= dtRaw;
      this.step(this.a, input, dt);
      this.step(this.b, inputB ?? this.ai?.think(dt, this) ?? noInput(), dt);
      if (this.clock <= 0) this.timeUp();
    } else if (this.phase === 'ko') {
      this.slow = this.phaseT < 1.2 ? 0.35 : 1;
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
      if (this.phaseT > 2.8) this.afterRound();
    } else {
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
    }
    this.separate();
    this.tickShots(dt);
    this.tickFx(dt);
  }

  private timeUp() {
    this.emit('time');
    const ka = this.a.hp / this.a.max;
    const kb = this.b.hp / this.b.max;
    const win = ka >= kb ? this.a : this.b;
    const lose = win === this.a ? this.b : this.a;
    this.endRound(win, lose, 'Tempo!');
  }

  private endRound(win: FState, lose: FState, text: string) {
    this.phase = 'ko';
    this.phaseT = 0;
    this.roundWinner = win;
    win.rounds++;
    if (win === this.a && win.hp === win.max) this.perfect++;
    this.banner = { text, sub: `${win.f.name} vence o round`, t: 0 };
    if (lose.hp > 0) {
      lose.mode = 'hurt';
      lose.t = 0;
    }
  }

  private afterRound() {
    const done = this.a.rounds >= ROUNDS_TO_WIN || this.b.rounds >= ROUNDS_TO_WIN;
    if (done) {
      this.winner = this.a.rounds >= ROUNDS_TO_WIN ? this.a : this.b;
      this.result = this.winner === this.a ? 'win' : 'lose';
      this.phase = 'over';
      this.phaseT = 0;
      this.slow = 1;
      const w = this.winner;
      w.mode = 'win';
      w.t = 0;
      if (this.pvp) this.banner = { text: `${w.f.name} vence!`, sub: w === this.a ? 'O bem venceu' : 'Boa luta!', t: 0 };
      else this.banner = { text: this.result === 'win' ? 'O bem venceu!' : 'Não desista!', sub: this.result === 'win' ? `${w.f.name} vence` : `${w.f.name} venceu desta vez`, t: 0 };
      return;
    }
    this.round++;
    this.slow = 1;
    this.startRound();
  }

  // ------------------------------------------------------------------ fighters

  private other(s: FState) {
    return s === this.a ? this.b : this.a;
  }

  private step(s: FState, inp: Input, dt: number) {
    const o = this.other(s);
    s.t += dt;
    s.anim += dt;
    s.inv = Math.max(0, s.inv - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.dodgeCd = Math.max(0, s.dodgeCd - dt);
    s.guard = Math.max(0, s.guard - dt);
    s.netT = Math.max(0, s.netT - dt);
    s.armorT = Math.max(0, s.armorT - dt);
    if (s.counterT > 0 && (s.counterT -= dt) <= 0 && s.mode === 'special') this.counterMiss(s, o);
    if (s.dot > 0) {
      s.dot -= dt;
      // Poison and fire wear down but never knock out on their own.
      if (this.phase === 'fight' && s.hp > 1) s.hp = Math.max(1, s.hp - s.dotDps * dt);
      if (rand() < dt * 14) {
        const burn = s.dotKind === 'burn';
        this.sparks.push({ x: s.x + (rand() - 0.5) * 16 * s.size, y: s.y - rand() * 60 * s.size, vx: (rand() - 0.5) * 10, vy: burn ? -60 - rand() * 40 : -20 - rand() * 20, life: 0.5, max: 0.5, color: burn ? (rand() < 0.5 ? '#ff8a2a' : '#ffe080') : rand() < 0.5 ? '#8af03a' : '#d8ffb0', size: 2 });
      }
      if (s.dot <= 0) s.dotKind = '';
    }
    s.comboT -= dt;
    if (s.comboT <= 0) s.combo = 0;
    if (s.buffer && (s.buffer.t -= dt) <= 0) s.buffer = null;
    const ground = s.y >= FLOOR - 0.5;
    const live = this.phase === 'fight';
    // Buttons pressed during an action are remembered for a moment.
    if (live) {
      if (inp.light) s.buffer = { k: 'light', t: 0.22 };
      if (inp.heavy) s.buffer = { k: 'heavy', t: 0.22 };
      if (inp.special) s.buffer = { k: 'special', t: 0.22 };
    }

    switch (s.mode) {
      case 'free': {
        if (ground) s.face = o.x >= s.x ? 1 : -1;
        if (!live) {
          s.vx *= 0.8;
          break;
        }
        if (ground && inp.block) {
          s.mode = 'block';
          s.t = 0;
          s.vx = 0;
          break;
        }
        if (ground && inp.dodge && s.dodgeCd <= 0) {
          s.mode = 'dodge';
          s.t = 0;
          s.inv = 0.3;
          s.dodgeCd = 0.75;
          s.vx = -s.face * 240;
          this.emit('dodge', s);
          break;
        }
        const b = s.buffer;
        if (b) {
          s.buffer = null;
          if (b.k === 'special') {
            if (s.en >= SPECIAL_COST) {
              this.startSpecial(s);
              break;
            }
            this.pop(s, 'Sem energia', '#c8c8d8');
          } else {
            const chain = s.combo > 0 && s.comboT > 0 ? s.combo : 0;
            s.atk = makeAtk(s, b.k, chain);
            s.mode = 'attack';
            s.t = 0;
            if (ground) s.vx = 0;
            if (s.atk.mod === 'armor') s.armorT = s.atk.startup + s.atk.active;
            break;
          }
        }
        const sp = 40 + s.f.velocidade * 12;
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (ground) {
          s.vx = dir * sp * (dir === -s.face ? 0.8 : 1);
          if (inp.jump) {
            s.vy = -255;
            s.vx = dir * sp * 1.1;
            this.emit('jump', s);
          }
        }
        break;
      }
      case 'attack': {
        const a = s.atk;
        if (!a) {
          s.mode = 'free';
          s.t = 0;
          break;
        }
        const total = a.startup + a.active + a.recover;
        if (!a.swung && s.t >= a.startup * 0.6) {
          a.swung = true;
          this.emit(a.kind === 'heavy' ? 'hswing' : 'swing', s);
        }
        // Lunging blows cover ground while winding up.
        if (a.mod === 'lunge' && s.t < a.startup + a.active * 0.5) s.vx = s.face * 250;
        if (s.t >= a.startup && s.t < a.startup + a.active && !a.hit && s.t >= a.next) this.tryHit(s, o, a);
        if (s.t >= total) {
          if (!a.hit) this.emit('whiff', s);
          s.mode = 'free';
          s.t = 0;
          s.atk = null;
        }
        if (s.y >= FLOOR && a.mod !== 'lunge') s.vx *= 0.7;
        else if (a.mod === 'lunge' && s.t >= a.startup + a.active) s.vx *= 0.7;
        break;
      }
      case 'special':
        this.tickSpecial(s, o);
        break;
      case 'block':
        s.vx *= 0.7;
        if (!inp.block || !live) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'dodge':
        s.vx *= 0.9;
        if (s.t > 0.3) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'hurt':
        s.vx *= 0.88;
        if (s.t > 0.3 && s.hp > 0) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'stun':
        s.vx *= 0.85;
        if (s.t > 0.95) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'ko':
        s.vx *= 0.92;
        break;
      case 'win':
        s.vx = 0;
        break;
    }
    // Gravity and the floor.
    s.vy += 760 * dt;
    s.y += s.vy * dt;
    if (s.y > FLOOR) {
      if (s.vy > 240) this.emit('land', s);
      s.y = FLOOR;
      s.vy = 0;
    }
    s.x = clamp(s.x + s.vx * dt, 18, this.w - 18);
  }

  /** Bodies do not overlap: push them apart. */
  private separate() {
    const min = 18 * (this.a.size + this.b.size) * 0.5;
    const dx = this.b.x - this.a.x;
    if (Math.abs(dx) < min && Math.abs(this.a.y - this.b.y) < 40) {
      const push = (min - Math.abs(dx)) / 2;
      const d = dx >= 0 ? 1 : -1;
      this.a.x = clamp(this.a.x - d * push, 18, this.w - 18);
      this.b.x = clamp(this.b.x + d * push, 18, this.w - 18);
    }
  }

  private tryHit(s: FState, o: FState, a: Atk) {
    const dx = (o.x - s.x) * s.face;
    if (dx < -6 || dx > a.reach + 8 * o.size) return;
    if (Math.abs(o.y - s.y) > 46 * Math.max(s.size, o.size)) return;
    a.hit = true;
    const third = a.combo >= 2;
    const heavy = a.kind === 'heavy';
    const mult = third ? 1.5 : 1;
    const landed = this.damage(s, o, a.dmg * mult, a.push * (third ? 1.8 : 1), { heavy: heavy || third, onHit: a.mod === 'burn' ? 'burn' : undefined });
    if (a.left > 1) {
      // Two-hit blows: the second one comes a moment later.
      a.left--;
      a.hit = false;
      a.next = s.t + 0.08;
    }
    if (landed) {
      s.combo = a.combo + 1;
      s.comboT = 0.6;
      if (s.combo >= 2) this.pop(o, `Combo ${s.combo}`, '#ffe08a', s.combo >= 3);
      if (a.mod === 'launch' && o.hp > 0) {
        o.vy = -270;
        o.y -= 1;
      } else if (a.mod === 'sweep' && o.hp > 0 && o.y >= FLOOR - 2) {
        o.mode = 'stun';
        o.t = 0.4;
        this.pop(o, 'Rasteira!', '#ffe08a');
      }
    }
  }

  /** Apply a hit; returns true when it got through (not blocked or dodged). */
  private damage(
    from: FState,
    to: FState,
    dmg: number,
    push: number,
    opt: { heavy?: boolean; unblockable?: boolean; pierce?: boolean; color?: string; special?: boolean; onHit?: OnHit; steal?: number } = {},
  ): boolean {
    if (this.phase !== 'fight') return false;
    if (to.inv > 0 || to.mode === 'ko' || to.guard > 0) {
      if (to.guard > 0) this.burst(to.x, to.y - 40 * to.size, '#fff2a0', 8, 2);
      return false;
    }
    // Solomon's wisdom: the blow is read and answered.
    if (to.counterT > 0 && to.mode === 'special') {
      this.counterHit(to, from);
      return false;
    }
    const dir = to.x >= from.x ? 1 : -1;
    const facing = to.face === -dir;
    const y = to.y - 44 * to.size;
    if (to.mode === 'block' && facing && !opt.unblockable) {
      const chip = dmg * (opt.pierce ? 0.6 : 0.18);
      to.hp = Math.max(1, to.hp - chip);
      to.vx = dir * push * 0.5;
      to.en = Math.min(100, to.en + 5);
      from.en = Math.min(100, from.en + 2);
      this.burst(to.x - dir * 10, y, '#9ad8ff', 8, 1.5);
      this.rings.push({ x: to.x - dir * 8, y, r: 6, grow: 90, life: 0.25, max: 0.25, color: '#9ad8ff' });
      this.pop(to, opt.pierce ? 'Atravessou!' : 'Defesa', '#9ad8ff');
      this.hitstop = 0.04;
      this.emit('block', to);
      return false;
    }
    const k = 1.15 - to.f.resistencia * 0.06;
    const done = Math.min(to.hp, dmg * k);
    to.hp = Math.max(0, to.hp - dmg * k);
    if (opt.steal) from.hp = Math.min(from.max, from.hp + done * opt.steal);
    // Armoured moves take the damage without stopping (unless it knocks out).
    const armored = to.armorT > 0 && to.hp > 0;
    if (!armored) {
      to.mode = to.hp <= 0 ? 'ko' : 'hurt';
      to.t = 0;
      to.atk = null;
      to.vx = dir * push;
      if (opt.heavy) to.vy = Math.min(to.vy, -110);
    } else this.pop(to, 'Firme!', '#ffd23a');
    to.flash = 0.12;
    from.en = Math.min(100, from.en + (opt.heavy ? 10 : 7));
    to.en = Math.min(100, to.en + 5);
    this.burst(to.x - dir * 6, y, opt.color ?? (opt.heavy ? '#ffd23a' : '#ffffff'), opt.heavy ? 16 : 9, opt.heavy ? 2.5 : 1.6);
    this.rings.push({ x: to.x - dir * 6, y, r: 4, grow: opt.heavy ? 160 : 100, life: 0.2, max: 0.2, color: opt.heavy ? '#ffd23a' : '#ffffff' });
    this.hitstop = opt.heavy ? 0.09 : 0.05;
    this.shake = opt.heavy ? 6 : 3;
    if (opt.special) this.emit('sphit', from);
    else this.emit(opt.heavy ? 'heavy' : 'hit', to);
    if (to.hp <= 0) {
      this.knockOut(from, to);
      return true;
    }
    // Armour keeps the fighter on their feet, but poison, fire and draining still get through.
    if (opt.onHit && (!armored || opt.onHit === 'poison' || opt.onHit === 'burn' || opt.onHit === 'drain')) this.afflict(from, to, opt.onHit, dir);
    return true;
  }

  /** What a special leaves on the one it hits. */
  private afflict(from: FState, to: FState, what: OnHit, dir: number) {
    switch (what) {
      case 'stun':
        to.mode = 'stun';
        to.t = 0.35;
        this.pop(to, 'Tonto!', '#ffe08a');
        break;
      case 'net':
        to.mode = 'stun';
        to.t = -0.2;
        to.netT = 1.15;
        to.vx = -dir * 110;
        this.pop(to, 'Preso na rede!', '#e8d8b0');
        break;
      case 'poison':
        to.dot = 3.5;
        to.dotDps = 3;
        to.dotKind = 'poison';
        this.pop(to, 'Envenenado', '#8af03a');
        break;
      case 'burn':
        to.dot = Math.max(to.dot, 2.2);
        to.dotDps = 4;
        to.dotKind = 'burn';
        break;
      case 'drain': {
        const took = Math.min(30, to.en);
        to.en -= took;
        from.en = Math.min(100, from.en + 20);
        this.pop(to, 'Energia roubada', '#ff8a8a');
        break;
      }
    }
  }

  private knockOut(win: FState, lose: FState) {
    lose.mode = 'ko';
    lose.t = 0;
    lose.vy = -200;
    lose.vx = (lose.x >= win.x ? 1 : -1) * 120;
    this.shake = 10;
    this.screenFlash = 0.8;
    this.screenColor = '#ffffff';
    this.emit('ko', lose);
    this.endRound(win, lose, 'Nocaute!');
  }

  // ------------------------------------------------------------------ specials

  private startSpecial(s: FState) {
    const full = s.en >= 100;
    const m = movesOf(s.f.id).special;
    s.superMove = full;
    s.en -= full ? 100 : SPECIAL_COST;
    s.mode = 'special';
    s.t = 0;
    s.fired = false;
    s.vx = 0;
    if (m.kind === 'counter') s.counterT = (m.guardT ?? 0.9) * (full ? 1.6 : 1);
    if (m.darken) this.darken = full ? 1.6 : 1.1;
    this.pop(s, full ? `${s.f.special.name}!` : s.f.special.name, full ? '#ffe08a' : s.f.special.glow, full);
    if (full) {
      this.screenFlash = 0.6;
      this.screenColor = s.f.special.glow;
      this.hitstop = 0.18;
    }
    this.emit(full ? 'super' : 'special', s);
  }

  /** How long the special keeps the fighter busy. */
  private specialTime(s: FState) {
    const m = movesOf(s.f.id).special;
    if (m.kind === 'dive') return 0.8;
    if (m.kind === 'dash') return 0.55;
    if (m.kind === 'counter') return 0.15 + (m.guardT ?? 0.9) * (s.superMove ? 1.6 : 1);
    return 0.6;
  }

  private tickSpecial(s: FState, o: FState) {
    const sp = s.f.special;
    const m = movesOf(s.f.id).special;
    const big = s.superMove;
    const pw = (big ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    const dmg = 14 * pw * (m.dmg ?? 1);
    const n = big ? (m.superN ?? m.n ?? 1) : (m.n ?? 1);
    const fx = { onHit: m.onHit, push: m.push, pierce: m.pierce, unblockable: m.unblockable, steal: m.steal };
    if (!s.fired && s.t >= 0.22) {
      s.fired = true;
      const hy = s.y - 46 * s.size;
      switch (m.kind) {
        case 'shot':
          for (let i = 0; i < n; i++) {
            const fan = n > 1 && m.style !== 'sound' ? i - (n - 1) / 2 : 0;
            this.shots.push({
              ...fx,
              kind: 'projectile',
              style: m.style,
              owner: s,
              // Trumpet blasts follow one another; stones and poison fan out.
              x: s.x + s.face * 22 * s.size,
              y: m.style === 'spear' ? hy - 4 : hy,
              vx: s.face * (m.speed ?? 200) * (1 + s.f.velocidade * 0.04) * (m.grav ? 1 + fan * 0.18 : 1),
              vy: (m.vy ?? 0) + (m.grav ? 0 : fan * 55),
              grav: m.grav ?? 0,
              homing: !!m.homing,
              through: !!m.through,
              hit: false,
              dmg: n > 1 ? dmg / (n * 0.7) : dmg,
              color: sp.color,
              glow: sp.glow,
              big,
              life: 3.2,
              // Trumpet blasts leave one after another.
              t: m.style === 'sound' ? -i * 0.14 : 0,
            });
          }
          break;
        case 'wave':
          this.shots.push({ ...fx, kind: 'wave', style: m.style, owner: s, x: s.x + s.face * 20, y: s.y, vx: s.face * (m.speed ?? 150), vy: 0, grav: 0, homing: false, through: !!m.through, hit: false, dmg, color: sp.color, glow: sp.glow, big, life: 3, t: 0 });
          break;
        case 'strike': {
          const g = ++this.groupN;
          const rain = m.style === 'grain' || m.style === 'hail';
          // Only one of a spread group can land, so each keeps the full damage; tracking series split it;
          // in a rain each drop counts (the supreme rain has more drops, not stronger ones).
          const each = rain ? dmg * ((m.n ?? n) / n) : m.track && n > 1 ? dmg / (n * 0.75) : dmg;
          for (let i = 0; i < n; i++) {
            // Rain falls around the foe (every other drop close to them); other spreads are evenly spaced.
            const off = !m.spread || n === 1 ? 0 : rain ? (rand() - 0.5) * 2 * m.spread * (i % 2 ? 1 : 0.3) : (i - (n - 1) / 2) * ((m.spread * 2) / (n - 1));
            this.strikes.push({
              ...fx,
              kind: 'beam',
              style: m.style,
              from: m.from ?? 'sky',
              owner: s,
              x: o.x + off,
              t: -i * (m.gap ?? 0.15),
              warn: m.from === 'ground' ? 0.32 : rain ? 0.22 : big ? 0.25 : 0.4,
              dmg: each,
              color: sp.color,
              glow: sp.glow,
              big,
              done: false,
              track: !!m.track,
              group: rain ? 0 : n > 1 && !m.track ? g : 0,
              heal: m.heal ? m.heal / n : 0,
            });
          }
          break;
        }
        case 'row': {
          const g = ++this.groupN;
          for (let i = 0; i < n; i++)
            this.strikes.push({ ...fx, kind: 'beam', style: m.style, from: 'ground', owner: s, x: s.x + s.face * (30 + i * 27) * s.size, t: -i * (m.gap ?? 0.07), warn: 0.04, dmg, color: sp.color, glow: sp.glow, big, done: false, track: false, group: g, heal: 0 });
          if (m.style === 'rock') this.shake = big ? 9 : 6;
          if (m.style === 'torch') {
            this.screenFlash = big ? 0.7 : 0.45;
            this.screenColor = sp.glow;
          }
          break;
        }
        case 'dive':
          s.vy = -360;
          s.vx = s.face * 80;
          s.inv = 0.3;
          break;
        case 'dash':
          s.vx = s.face * 380;
          if (m.style === 'shield') s.armorT = 0.5;
          else s.inv = 0.2;
          break;
        case 'guard': {
          s.guard = (m.guardT ?? 1.7) * (big ? 1.55 : 1);
          s.hp = Math.min(s.max, s.hp + (m.heal ?? 7) * (big ? 2 : 1));
          this.rings.push({ x: s.x, y: s.y - 40 * s.size, r: 10, grow: 60, life: 0.5, max: 0.5, color: sp.glow });
          if (m.style === 'prayer') for (let k = 0; k < 14; k++) this.sparks.push({ x: s.x + (rand() - 0.5) * 30, y: s.y - rand() * 20, vx: (rand() - 0.5) * 20, vy: -50 - rand() * 60, life: 1, max: 1, color: k % 2 ? sp.color : '#ffffff', size: 2 });
          // Daniel's lions roar: whoever stands close is thrown back.
          if (m.radius && Math.abs(o.x - s.x) < m.radius * (big ? 1.3 : 1)) this.damage(s, o, dmg, m.push ?? 200, { heavy: true, unblockable: true, special: true, color: sp.glow });
          if (m.radius) this.rings.push({ x: s.x, y: s.y - 30 * s.size, r: 12, grow: 260, life: 0.4, max: 0.4, color: sp.color });
          break;
        }
        case 'flash':
          this.screenFlash = big ? 0.9 : 0.6;
          this.screenColor = sp.glow;
          if (m.heal) s.hp = Math.min(s.max, s.hp + m.heal * (big ? 2 : 1));
          if (Math.abs(o.x - s.x) < (m.radius ?? 115) * (big ? 1.45 : 1) && o.inv <= 0 && o.mode !== 'ko') {
            this.damage(s, o, dmg, 40, { unblockable: true, special: true, color: sp.glow, onHit: 'stun' });
            if (big && o.mode === 'stun') o.t = -0.6;
          }
          break;
        case 'counter':
          break;
      }
    }
    // Rushes and dives hit what they touch.
    if ((m.kind === 'dash' && s.fired && s.t < 0.42) || (m.kind === 'dive' && s.t >= 0.4)) {
      if (m.kind === 'dive' && !s.atk && s.t < 0.43) {
        // Top of the flight: turn towards the foe and come down.
        const dx = o.x - s.x;
        s.vx = Math.sign(dx || s.face) * Math.min(430, Math.abs(dx) * 2.6 + 60);
        s.face = (Math.sign(dx) || s.face) as 1 | -1;
        s.vy = 430;
      }
      for (let k = 0; k < 2; k++) this.sparks.push({ x: s.x - s.face * 10, y: s.y - 10 - rand() * 60 * s.size, vx: -s.face * 60, vy: (rand() - 0.5) * 30, life: 0.35, max: 0.35, color: sp.glow, size: 2 });
      if (!s.atk && Math.abs(o.x - s.x) < 28 * s.size && Math.abs(o.y - s.y) < 55) {
        s.atk = { kind: 'heavy', startup: 0, active: 0, recover: 0, reach: 0, dmg: 0, push: 0, hit: true, combo: 0, mod: null, left: 0, next: 0, swung: true };
        this.damage(s, o, dmg, m.push ?? 180, { heavy: true, pierce: m.pierce, special: true, color: sp.glow });
      }
      if (m.kind === 'dive' && s.y >= FLOOR - 0.5 && s.t > 0.45) {
        this.rings.push({ x: s.x, y: FLOOR, r: 8, grow: 220, life: 0.35, max: 0.35, color: sp.glow });
        s.t = Math.max(s.t, 0.72);
        s.vx *= 0.2;
      }
    }
    if (s.t >= this.specialTime(s) && s.mode === 'special') {
      s.mode = 'free';
      s.t = 0;
      s.atk = null;
      s.vx *= 0.3;
      s.counterT = 0;
    }
  }

  /** The counter stance read a blow: answer it at once. */
  private counterHit(s: FState, o: FState) {
    const m = movesOf(s.f.id).special;
    const pw = (s.superMove ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    s.counterT = 0;
    s.t = this.specialTime(s) - 0.25;
    s.face = o.x >= s.x ? 1 : -1;
    // Even an armoured blow is broken by the counter.
    o.armorT = 0;
    this.pop(s, 'Sabedoria!', '#ffe08a', true);
    this.rings.push({ x: s.x, y: s.y - 40 * s.size, r: 8, grow: 200, life: 0.35, max: 0.35, color: s.f.special.glow });
    this.screenFlash = 0.35;
    this.screenColor = s.f.special.glow;
    this.emit('counter', s);
    this.damage(s, o, 14 * pw * (m.dmg ?? 1), 160, { heavy: true, unblockable: true, special: true, color: s.f.special.glow, onHit: 'stun' });
  }

  /** The stance ran out without a blow to answer: a smaller column of light falls on the foe. */
  private counterMiss(s: FState, o: FState) {
    const sp = s.f.special;
    const pw = (s.superMove ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    this.strikes.push({ kind: 'beam', style: 'light', from: 'sky', owner: s, x: o.x, t: 0, warn: 0.3, dmg: 9 * pw, color: sp.color, glow: sp.glow, big: s.superMove, done: false, track: false, group: 0, heal: 0 });
  }

  private tickShots(dt: number) {
    for (const p of this.shots) {
      p.t += dt;
      if (p.t < 0) continue;
      p.life -= dt;
      const o = this.other(p.owner);
      if (p.homing && p.t > 0.15) {
        // The whisper drifts towards the foe's head.
        const ty = o.y - 44 * o.size;
        p.vy += (ty - p.y) * 4 * dt;
        p.vy *= 1 - 1.5 * dt;
        p.vx *= 1 + 0.5 * dt;
      }
      if (p.grav) p.vy += p.grav * dt;
      p.x += p.vx * dt;
      if (p.kind === 'projectile') p.y += p.vy * dt;
      if (p.kind === 'projectile' && p.grav && p.y >= FLOOR - 2) {
        // Poison splashes on the floor.
        p.life = 0;
        this.burst(p.x, FLOOR - 3, p.color, 8, 1.2);
      }
      const tall = p.kind === 'wave' || p.style === 'sound';
      const near = tall ? Math.abs(o.x - p.x) < (p.style === 'water' ? 20 : 14) * o.size && o.y > FLOOR - (p.style === 'sound' ? 70 : p.style === 'water' ? 60 : 30) : Math.abs(o.x - p.x) < 14 * o.size && Math.abs(o.y - 44 * o.size - p.y) < 34 * o.size;
      if (near && !p.hit && o.mode !== 'ko' && o.inv <= 0) {
        if (p.through) p.hit = true;
        else p.life = 0;
        this.damage(p.owner, o, p.dmg, p.push ?? 110, { heavy: p.big || p.style === 'spear' || p.style === 'water', color: p.glow, special: true, onHit: p.onHit, pierce: p.pierce, unblockable: p.unblockable, steal: p.steal });
      }
      if (rand() < 0.7) this.trail(p);
    }
    this.shots = this.shots.filter((p) => p.life > 0 && p.x > -20 && p.x < this.w + 20);
    for (const b of this.strikes) {
      b.t += dt;
      const o = this.other(b.owner);
      if (b.track && b.t < 0) b.x = o.x;
      if (!b.done && b.t >= b.warn) {
        b.done = true;
        const ground = b.from === 'ground';
        const rain = b.style === 'grain' || b.style === 'hail';
        if (!rain) this.shake = Math.max(this.shake, b.big ? 10 : 6);
        for (let k = 0; k < (rain ? 5 : 14); k++) this.sparks.push({ x: b.x + (rand() - 0.5) * 20, y: FLOOR - 4, vx: (rand() - 0.5) * 120, vy: -60 - rand() * (ground ? 220 : 120), life: 0.6, max: 0.6, color: k % 2 ? b.color : b.glow, size: 2 });
        const reach = (rain ? 14 : b.big ? 26 : 18) * o.size;
        const free = !b.group || !this.groups.has(b.group);
        // Bursts from the ground miss a foe in the air.
        if (free && Math.abs(o.x - b.x) < reach && (!ground || o.y > FLOOR - 50)) {
          if (b.group) this.groups.add(b.group);
          if (b.heal) b.owner.hp = Math.min(b.owner.max, b.owner.hp + b.heal);
          this.damage(b.owner, o, b.dmg, b.push ?? (rain ? 30 : 60), { heavy: !rain, color: b.glow, special: true, onHit: b.onHit, pierce: b.pierce, unblockable: b.unblockable, steal: b.steal });
        }
      }
    }
    this.strikes = this.strikes.filter((b) => b.t < b.warn + 0.35);
  }

  /** Little particles behind what flies. */
  private trail(p: Shot) {
    const back = -p.vx * 0.1;
    switch (p.style) {
      case 'water':
      case 'furnace':
      case 'grain':
        this.sparks.push({ x: p.x, y: p.y - rand() * (p.style === 'water' ? 40 : 20), vx: -p.vx * 0.15, vy: -40 - rand() * 60, life: 0.5, max: 0.5, color: rand() < 0.5 ? p.color : p.glow, size: 2 });
        break;
      case 'whisper':
      case 'dark':
        this.sparks.push({ x: p.x, y: p.y + (rand() - 0.5) * 8, vx: back, vy: -10 - rand() * 20, life: 0.6, max: 0.6, color: rand() < 0.5 ? '#2a0a2a' : p.color, size: 2 });
        break;
      case 'poison':
        this.sparks.push({ x: p.x, y: p.y, vx: back, vy: 30 + rand() * 20, life: 0.35, max: 0.35, color: p.color, size: 1.5 });
        break;
      case 'stone':
      case 'spear':
        if (rand() < 0.4) this.sparks.push({ x: p.x - Math.sign(p.vx) * 6, y: p.y, vx: back, vy: 0, life: 0.15, max: 0.15, color: '#ffffff', size: 1 });
        break;
      default:
        this.sparks.push({ x: p.x, y: p.y + (rand() - 0.5) * 4, vx: back, vy: (rand() - 0.5) * 20, life: 0.3, max: 0.3, color: p.glow, size: 1.5 });
    }
  }

  /** Sparks, rings and pop-up texts (also run on the guest's screen online). */
  tickFx(dt: number) {
    for (const p of this.sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
      p.life -= dt;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
    for (const r of this.rings) {
      r.r += r.grow * dt;
      r.life -= dt;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const p of this.pops) {
      p.t += dt;
      p.y -= 18 * dt;
    }
    this.pops = this.pops.filter((p) => p.t < 1.1);
  }

  private burst(x: number, y: number, color: string, n: number, k: number) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const v = (40 + rand() * 90) * k;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.35 + rand() * 0.2, max: 0.55, color: rand() < 0.3 ? '#ffffff' : color, size: k > 2 ? 2 : 1.5 });
    }
  }

  private pop(s: FState, text: string, color: string, big = false) {
    this.pops.push({ text, x: s.x, y: s.y - 96 * s.size, t: 0, color, big });
  }

}

// ------------------------------------------------------------------ AI

/**
 * Plays the evil side. Every reaction step it looks at distance, energy and what the hero is
 * doing: blocks or dodges incoming attacks, closes in, strings combos and uses its special when it
 * pays off. Higher levels react faster and block more.
 */
class Ai {
  private wait = 0;
  private hold: { k: keyof Input; t: number }[] = [];
  private queue: ('light' | 'heavy')[] = [];
  private react: number;
  private blockP: number;
  private aggr: number;
  constructor(
    private me: FState,
    private foe: FState,
    level: number,
  ) {
    this.react = [0.5, 0.4, 0.32, 0.26, 0.2, 0.16][level];
    this.blockP = [0.12, 0.22, 0.32, 0.42, 0.52, 0.62][level];
    this.aggr = [0.45, 0.55, 0.62, 0.7, 0.78, 0.85][level];
  }
  think(dt: number, f: Fight): Input {
    const inp = noInput();
    this.hold = this.hold.filter((h) => (h.t -= dt) > 0);
    for (const h of this.hold) (inp as unknown as Record<string, boolean>)[h.k] = true;
    const me = this.me;
    const foe = this.foe;
    if (me.mode === 'attack' && this.queue.length && me.atk && me.t > me.atk.startup) {
      inp[this.queue.shift()!] = true;
      return inp;
    }
    this.wait -= dt;
    if (this.wait > 0) return inp;
    this.wait = this.react * (0.7 + Math.random() * 0.6);
    const dist = Math.abs(foe.x - me.x);
    const toward: keyof Input = foe.x > me.x ? 'right' : 'left';
    const away: keyof Input = toward === 'right' ? 'left' : 'right';
    const range = 34 * me.size;
    const kind = movesOf(me.f.id).special.kind;
    const ranged = kind === 'shot' || kind === 'wave' || kind === 'strike';
    const threat = (foe.mode === 'attack' || foe.mode === 'special') && dist < 70 * foe.size;
    const incoming = f.shots.some((p) => p.owner === foe && Math.abs(p.x - me.x) < 90 && Math.sign(p.vx) === Math.sign(me.x - p.x));
    if ((threat || incoming) && Math.random() < this.blockP) {
      if (incoming && Math.random() < 0.35) inp.jump = true;
      else this.hold.push({ k: 'block', t: 0.35 + Math.random() * 0.2 });
      return inp;
    }
    if (me.en >= SPECIAL_COST && Math.random() < 0.18 + this.aggr * 0.25) {
      const close =
        kind === 'row' || kind === 'flash' ? dist < 110 : kind === 'dash' || kind === 'dive' ? dist < 170 : kind === 'guard' ? me.hp < me.max * 0.55 || dist < 70 : kind === 'counter' ? threat : dist > 70;
      if (close || (ranged && dist > 60)) {
        inp.special = true;
        return inp;
      }
    }
    if (dist > range + 6) {
      if (Math.random() < this.aggr) this.hold.push({ k: toward, t: this.react });
      if (Math.random() < 0.08) inp.jump = true;
      return inp;
    }
    const r = Math.random();
    if (r < 0.06 && me.dodgeCd <= 0) inp.dodge = true;
    else if (r < 0.12) this.hold.push({ k: away, t: 0.25 });
    else if (r < 0.12 + this.aggr * 0.55) {
      inp.light = true;
      if (Math.random() < this.aggr * 0.6) this.queue = Math.random() < 0.5 ? ['light', 'heavy'] : ['light'];
    } else if (r < 0.92) inp.heavy = true;
    else this.hold.push({ k: 'block', t: 0.3 });
    return inp;
  }
}
