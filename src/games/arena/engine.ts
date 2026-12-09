/**
 * Fight engine of the Arena: two fighters on a floor, light and heavy attacks that chain into
 * combos, blocking, dodging, an energy bar that powers the special move (a stronger "supremo" when
 * full), projectiles and effects, and an AI that plays the evil side. Pure simulation: drawing is
 * in draw.ts and the screen in Arena.tsx.
 */
import { ANIMS, specialAnim, type Anim } from '../platform/rig';
import { assertMatch, type Fighter } from './fighters';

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
}

export interface Shot {
  kind: 'projectile' | 'wave';
  owner: FState;
  x: number;
  y: number;
  vx: number;
  dmg: number;
  color: string;
  glow: string;
  big: boolean;
  life: number;
}
export interface Strike {
  kind: 'beam';
  owner: FState;
  x: number;
  t: number;
  warn: number;
  dmg: number;
  color: string;
  glow: string;
  big: boolean;
  done: boolean;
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
export type FightEvent = 'hit' | 'heavy' | 'block' | 'special' | 'super' | 'ko' | 'round' | 'fight' | 'whiff' | 'dodge' | 'time';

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
  };
}

/** Attack timings: quicker fighters recover faster, stronger ones hit harder. */
function makeAtk(s: FState, kind: AtkKind, combo: number): Atk {
  const quick = 1.15 - s.f.velocidade * 0.06;
  const str = s.f.forca;
  if (kind === 'light') return { kind, startup: 0.07 * quick, active: 0.08, recover: 0.13 * quick, reach: 30 * s.size, dmg: 4 + str * 0.6, push: 24, hit: false, combo };
  return { kind, startup: 0.19 * quick, active: 0.1, recover: 0.27 * quick, reach: 37 * s.size, dmg: 8 + str * 1.2, push: s.f.id === 'sansao' ? 130 : 80, hit: false, combo };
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
  private ai: Ai;
  constructor(
    hero: Fighter,
    foe: Fighter,
    w: number,
    level: number,
    diff: number,
    private emit: (e: FightEvent, s?: FState) => void = () => undefined,
  ) {
    // The rule of the arena, checked again right before the fight.
    assertMatch(hero, foe);
    this.w = w;
    const foeBonus = [0.85, 1, 1.12][diff] * (1 + level * 0.04);
    this.a = fighter(hero, w * 0.3, 1, [1.15, 1, 0.95][diff]);
    this.b = fighter(foe, w * 0.7, -1, foeBonus);
    this.ai = new Ai(this.b, this.a, clamp(level + diff - 1, 0, 5));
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

  update(dtRaw: number, input: Input) {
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
      this.step(this.b, this.ai.think(dt, this), dt);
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
      this.banner = { text: this.result === 'win' ? 'O bem venceu!' : 'Não desista!', sub: this.result === 'win' ? `${w.f.name} vence` : `${w.f.name} venceu desta vez`, t: 0 };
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
          }
        }
        break;
      }
      case 'attack': {
        const a = s.atk!;
        const total = a.startup + a.active + a.recover;
        if (s.t >= a.startup && s.t < a.startup + a.active && !a.hit) this.tryHit(s, o, a);
        if (s.t >= total) {
          if (!a.hit) this.emit('whiff', s);
          s.mode = 'free';
          s.t = 0;
          s.atk = null;
        }
        if (s.y >= FLOOR) s.vx *= 0.7;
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
    const landed = this.damage(s, o, a.dmg * mult, a.push * (third ? 1.8 : 1), { heavy: heavy || third });
    if (landed) {
      s.combo = a.combo + 1;
      s.comboT = 0.6;
      if (s.combo >= 2) this.pop(o, `Combo ${s.combo}`, '#ffe08a', s.combo >= 3);
    }
  }

  /** Apply a hit; returns true when it got through (not blocked or dodged). */
  private damage(from: FState, to: FState, dmg: number, push: number, opt: { heavy?: boolean; unblockable?: boolean; pierce?: boolean; color?: string } = {}): boolean {
    if (this.phase !== 'fight') return false;
    if (to.inv > 0 || to.mode === 'ko' || to.guard > 0) {
      if (to.guard > 0) this.burst(to.x, to.y - 40 * to.size, '#fff2a0', 8, 2);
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
      this.pop(to, 'Defesa', '#9ad8ff');
      this.hitstop = 0.04;
      this.emit('block', to);
      return false;
    }
    const k = 1.15 - to.f.resistencia * 0.06;
    to.hp = Math.max(0, to.hp - dmg * k);
    to.mode = to.hp <= 0 ? 'ko' : 'hurt';
    to.t = 0;
    to.atk = null;
    to.vx = dir * push;
    if (opt.heavy) to.vy = Math.min(to.vy, -110);
    to.flash = 0.12;
    from.en = Math.min(100, from.en + (opt.heavy ? 10 : 7));
    to.en = Math.min(100, to.en + 5);
    this.burst(to.x - dir * 6, y, opt.color ?? (opt.heavy ? '#ffd23a' : '#ffffff'), opt.heavy ? 16 : 9, opt.heavy ? 2.5 : 1.6);
    this.rings.push({ x: to.x - dir * 6, y, r: 4, grow: opt.heavy ? 160 : 100, life: 0.2, max: 0.2, color: opt.heavy ? '#ffd23a' : '#ffffff' });
    this.hitstop = opt.heavy ? 0.09 : 0.05;
    this.shake = opt.heavy ? 6 : 3;
    this.emit(opt.heavy ? 'heavy' : 'hit', to);
    if (to.hp <= 0) this.knockOut(from, to);
    return true;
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
    s.superMove = full;
    s.en -= full ? 100 : SPECIAL_COST;
    s.mode = 'special';
    s.t = 0;
    s.fired = false;
    s.vx = 0;
    this.pop(s, full ? `${s.f.special.name}!` : s.f.special.name, full ? '#ffe08a' : s.f.special.glow, full);
    if (full) {
      this.screenFlash = 0.6;
      this.screenColor = s.f.special.glow;
      this.hitstop = 0.18;
    }
    this.emit(full ? 'super' : 'special', s);
  }

  private tickSpecial(s: FState, o: FState) {
    const sp = s.f.special;
    const big = s.superMove;
    const pw = (big ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    const dur = sp.kind === 'dash' ? 0.55 : 0.6;
    if (!s.fired && s.t >= 0.22) {
      s.fired = true;
      const hy = s.y - 46 * s.size;
      switch (sp.kind) {
        case 'projectile':
          this.shots.push({ kind: 'projectile', owner: s, x: s.x + s.face * 22 * s.size, y: hy, vx: s.face * (170 + s.f.velocidade * 26), dmg: 13 * pw, color: sp.color, glow: sp.glow, big, life: 3 });
          break;
        case 'wave':
          this.shots.push({ kind: 'wave', owner: s, x: s.x + s.face * 20, y: s.y, vx: s.face * 150, dmg: 14 * pw, color: sp.color, glow: sp.glow, big, life: 3 });
          break;
        case 'beam':
          this.strikes.push({ kind: 'beam', owner: s, x: o.x, t: 0, warn: big ? 0.25 : 0.4, dmg: 15 * pw, color: sp.color, glow: sp.glow, big, done: false });
          break;
        case 'quake':
          this.shake = big ? 12 : 8;
          this.rings.push({ x: s.x, y: s.y, r: 8, grow: 320, life: 0.45, max: 0.45, color: sp.glow });
          for (let k = 0; k < 18; k++) this.sparks.push({ x: s.x + (rand() - 0.5) * 140, y: s.y, vx: (rand() - 0.5) * 60, vy: -80 - rand() * 160, life: 0.7, max: 0.7, color: k % 2 ? sp.color : '#8a6a3a', size: 2 });
          if (o.y >= FLOOR - 4 && Math.abs(o.x - s.x) < (big ? 150 : 100)) this.damage(s, o, 13 * pw, 150, { heavy: true, unblockable: true, color: sp.glow });
          break;
        case 'dash':
          s.vx = s.face * 380;
          s.inv = 0.2;
          break;
        case 'guard':
          s.guard = big ? 2.6 : 1.7;
          s.hp = Math.min(s.max, s.hp + (big ? 16 : 7));
          this.rings.push({ x: s.x, y: s.y - 40 * s.size, r: 10, grow: 60, life: 0.5, max: 0.5, color: sp.glow });
          break;
        case 'flash':
          this.screenFlash = big ? 0.9 : 0.6;
          this.screenColor = sp.glow;
          if (Math.abs(o.x - s.x) < (big ? 170 : 115) && o.inv <= 0 && o.mode !== 'ko') {
            this.damage(s, o, 6 * pw, 40, { unblockable: true, color: sp.glow });
            if (o.hp > 0) {
              o.mode = 'stun';
              o.t = big ? -0.6 : 0;
              this.pop(o, 'Tonto!', sp.glow);
            }
          }
          break;
      }
    }
    if (sp.kind === 'dash' && s.fired && s.t < 0.42) {
      for (let k = 0; k < 2; k++) this.sparks.push({ x: s.x - s.face * 10, y: s.y - 10 - rand() * 60 * s.size, vx: -s.face * 60, vy: (rand() - 0.5) * 30, life: 0.35, max: 0.35, color: sp.glow, size: 2 });
      if (!s.atk && Math.abs(o.x - s.x) < 26 * s.size && Math.abs(o.y - s.y) < 50) {
        s.atk = { kind: 'heavy', startup: 0, active: 0, recover: 0, reach: 0, dmg: 0, push: 0, hit: true, combo: 0 };
        this.damage(s, o, 14 * pw, 180, { heavy: true, pierce: true, color: sp.glow });
      }
    }
    if (s.t >= dur) {
      s.mode = 'free';
      s.t = 0;
      s.atk = null;
      s.vx *= 0.3;
    }
  }

  private tickShots(dt: number) {
    for (const p of this.shots) {
      p.x += p.vx * dt;
      p.life -= dt;
      const o = this.other(p.owner);
      const near = p.kind === 'wave' ? Math.abs(o.x - p.x) < 14 * o.size && o.y > FLOOR - 30 : Math.abs(o.x - p.x) < 14 * o.size && Math.abs(o.y - 44 * o.size - p.y) < 34 * o.size;
      if (near && o.mode !== 'ko' && o.inv <= 0) {
        p.life = 0;
        this.damage(p.owner, o, p.dmg, 110, { heavy: p.big, color: p.glow });
      }
      if (p.kind === 'projectile' && rand() < 0.7) this.sparks.push({ x: p.x, y: p.y + (rand() - 0.5) * 4, vx: -p.vx * 0.1, vy: (rand() - 0.5) * 20, life: 0.3, max: 0.3, color: p.glow, size: 1.5 });
      if (p.kind === 'wave' && rand() < 0.9) this.sparks.push({ x: p.x, y: p.y - rand() * 20, vx: -p.vx * 0.15, vy: -40 - rand() * 60, life: 0.5, max: 0.5, color: rand() < 0.5 ? p.color : p.glow, size: 2 });
    }
    this.shots = this.shots.filter((p) => p.life > 0 && p.x > -20 && p.x < this.w + 20);
    for (const b of this.strikes) {
      b.t += dt;
      const o = this.other(b.owner);
      if (!b.done && b.t >= b.warn) {
        b.done = true;
        this.shake = b.big ? 10 : 6;
        for (let k = 0; k < 14; k++) this.sparks.push({ x: b.x + (rand() - 0.5) * 20, y: FLOOR - 4, vx: (rand() - 0.5) * 120, vy: -60 - rand() * 120, life: 0.6, max: 0.6, color: k % 2 ? b.color : b.glow, size: 2 });
        if (Math.abs(o.x - b.x) < (b.big ? 26 : 18) * o.size) this.damage(b.owner, o, b.dmg, 60, { heavy: true, color: b.glow });
      }
    }
    this.strikes = this.strikes.filter((b) => b.t < b.warn + 0.35);
  }

  private tickFx(dt: number) {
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

  // ------------------------------------------------------------------ for the renderer

  /** Animation and frame of the rig for a fighter right now. */
  pose(s: FState): { anim: Anim; i: number } {
    const loop = (a: Anim) => ({ anim: a, i: Math.floor(s.anim * ANIMS[a].fps) });
    switch (s.mode) {
      case 'attack': {
        const a = s.atk!;
        const i = s.t < a.startup ? 0 : s.t < a.startup + a.active ? 1 : s.t < a.startup + a.active + a.recover * 0.5 ? 2 : 3;
        return { anim: a.kind === 'heavy' ? 'fHeavy' : 'fJab', i };
      }
      case 'special': {
        const anim = s.f.attackPoseSpecial ? 'fHeavy' : specialAnim(s.f.cast);
        if (anim === 'fCharge') return { anim, i: s.t < 0.12 ? 0 : s.t < 0.22 ? 1 : 2 + (Math.floor((s.t - 0.22) * 12) % 4) };
        if (anim === 'fHeavy') return { anim, i: Math.min(3, Math.floor(s.t * 8)) };
        return { anim, i: Math.floor(s.t * 10) % ANIMS.special.frames };
      }
      case 'block':
        return { anim: 'fGuard', i: s.flash > 0 ? 1 : 0 };
      case 'dodge':
        return { anim: 'run', i: 2 };
      case 'hurt':
        return { anim: 'fHit', i: Math.min(2, Math.floor(s.t * 10)) };
      case 'stun':
        return loop('sad');
      case 'ko':
        return { anim: 'defeat', i: Math.min(3, Math.floor(s.t * 6)) };
      case 'win':
        return loop('victory');
      default:
        if (s.y < FLOOR - 1) return s.vy < 60 ? { anim: 'fJump', i: s.vy < -200 ? 0 : 1 } : { anim: 'fall', i: 0 };
        if (Math.abs(s.vx) > 80) return loop('run');
        if (Math.abs(s.vx) > 8) return loop('fWalk');
        return loop('fIdle');
    }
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
    const kind = me.f.special.kind;
    const ranged = kind === 'projectile' || kind === 'wave' || kind === 'beam';
    const threat = (foe.mode === 'attack' || foe.mode === 'special') && dist < 70 * foe.size;
    const incoming = f.shots.some((p) => p.owner === foe && Math.abs(p.x - me.x) < 90 && Math.sign(p.vx) === Math.sign(me.x - p.x));
    if ((threat || incoming) && Math.random() < this.blockP) {
      if (incoming && Math.random() < 0.35) inp.jump = true;
      else this.hold.push({ k: 'block', t: 0.35 + Math.random() * 0.2 });
      return inp;
    }
    if (me.en >= SPECIAL_COST && Math.random() < 0.18 + this.aggr * 0.25) {
      const close = kind === 'quake' || kind === 'flash' ? dist < 90 : kind === 'dash' ? dist < 160 : kind === 'guard' ? me.hp < me.max * 0.5 : dist > 70;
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
