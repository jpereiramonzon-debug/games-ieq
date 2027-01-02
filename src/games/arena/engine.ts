/**
 * Fight engine of the Arena: two fighters on a floor, light and heavy attacks that chain into
 * combos, blocking, dodging, an energy bar that powers the special move (a stronger "supremo" when
 * full), projectiles and effects, and an AI that plays the evil side. Pure simulation: drawing is
 * in draw.ts and the screen in Arena.tsx.
 */
import { assertMatch, type Fighter } from './fighters';
import { movesOf, type FxStyle, type HeavyMod, type OnHit } from './moves';
import { CONTACT } from './contact';
import { CINE, CINE_FREEZE, CINE_WIND, kitOf, skillOf, specOf, tuneOf, type Finisher, type Slot } from './kits';

export const FLOOR = 160;
export const ROUND_TIME = 70;
/** How far apart the two may get: the camera stays close to them, as in the arena games of today. */
export const MAX_GAP = 215;
/** The entrance of the first round: a look at each fighter before the bell. */
export const ENTRANCE = 2.2;
/** Raising the guard this close to the blow turns it into a perfect defence. */
const PARRY = 0.13;
/**
 * Knocked down: the clock waits at DOWN_FLY until the body meets the floor, then the fighter lies
 * until DOWN_LIE and is up at DOWN_UP.
 */
export const DOWN_FLY = 0.3;
export const DOWN_LIE = 0.74;
export const DOWN_UP = 1.18;
/** Weight of a body in the air during its own technique. */
const SKILL_G = 760;
/** Knees bent before a leap leaves the floor, and after it comes down. */
export const SQUAT = 0.065;
export const LANDING = 0.18;
/** Speed a leap leaves the floor with; it rises lighter than it falls. */
export const LEAP = 285;
/** Ground covered by one full cycle of the legs (the feet stay where they step). */
const STRIDE = { walk: 48, run: 78 };
/** Above this speed they run. */
export const RUN = 80;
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

type Mode = 'free' | 'attack' | 'special' | 'hurt' | 'block' | 'dodge' | 'stun' | 'down' | 'ko' | 'win';
type AtkKind = 'light' | 'heavy';
/** How the body answers a blow: which animation plays (see draw.ts). */
export const REACT = { head: 0, body: 1, legs: 2, stagger: 3, air: 4 } as const;
/** How they go down: on the back, feet swept away, or on the face (hit from behind). */
export const FALL = { back: 0, sweep: 1, face: 2 } as const;
/** Answers by strength, from a jab to a crushing blow: seconds reeling, push, pause at the contact, shake. */
const HIT = { len: [0.28, 0.36, 0.5, 0.56], push: [42, 50, 60, 80], stop: [0.06, 0.08, 0.11, 0.14], shake: [2, 3.5, 6, 9] };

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
  /** Alternate arm of a light string, and the hero's own finisher (0 = none). */
  alt: boolean;
  fin: 0 | 1 | 2;
  extra: Finisher['extra'] | null;
  /** The blow that closes a full string: runs in and knocks down. */
  close: boolean;
  /** A flying kick: it ends when the feet touch the floor. */
  air: boolean;
  /** Height of the fist, foot or weapon when it lands, from the attacker's feet. */
  at: number;
  /** Step taken while winding up, so the blow lands at its own distance (speed). */
  slide: number;
  /** Speed at which the foe is pressed off when there is a wall behind. */
  press?: number;
  /** When, inside the wind-up, the step away starts. */
  from?: number;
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
  buffer: { k: 'light' | 'heavy' | 'special' | 'jump' | 'dodge'; t: number; slot?: Slot } | null;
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
  /** Which special is out (kits.ts). */
  skill: Slot;
  /** Sansão: seconds since he got hold of the foe (0 = empty hands). */
  grabT: number;
  /** Sansão: damage soaked by the iron chest, given back at the end. */
  soak: number;
  /** Flying after a throw: hitting the edge of the arena hurts. */
  thrownT: number;
  /** Which way the last blow bent them (REACT). */
  react: number;
  /** How long the present reeling, dizziness or push against the guard lasts. */
  len: number;
  /** Seconds since the last blow taken, its strength (0..3), height (0 head, 1 body, 2 legs) and direction: the body bends by these. */
  hitT: number;
  hitPow: number;
  hitReg: number;
  hitDir: number;
  /** How they are falling (FALL). */
  fall: number;
  /** Knees bent before a leap and after it (seconds left). */
  squat: number;
  landT: number;
  /** Where the legs are in their cycle (0..1). */
  step: number;
  /** Perfect defence: seconds left of the window, and until another one can be tried. */
  parry: number;
  parryCd: number;
}

/** A hero's supreme: wind-up (everyone can still answer it), then the scene, or the recovery if it missed. */
export interface Cine {
  id: string;
  by: 'a' | 'b';
  t: number;
  /** wait: not decided yet; hit, block or miss. */
  res: 'wait' | 'hit' | 'block' | 'miss';
  /** Blows already struck. */
  n: number;
  /** Where the foe was caught. */
  x: number;
  /** Quick taps of whoever called it: each one makes the last blow a little stronger. */
  taps: number;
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
  /** wall: stays where it was raised. */
  kind: 'projectile' | 'wave' | 'wall';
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
  /** Close to the floor: it skips along and is jumped over. */
  low?: boolean;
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
  /** Damage number. */
  num?: boolean;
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
export type FightEvent = 'hit' | 'heavy' | 'block' | 'special' | 'super' | 'ko' | 'round' | 'fight' | 'whiff' | 'dodge' | 'time' | 'swing' | 'hswing' | 'sphit' | 'jump' | 'land' | 'counter' | 'cine' | 'reflect' | 'perfect' | 'down' | 'finish';

const rand = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function fighter(f: Fighter, x: number, face: 1 | -1, bonus: number): FState {
  const max = Math.round((106 + f.resistencia * 13) * (f.size ? 1 + (f.size - 1) * 0.6 : 1) * bonus);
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
    skill: 'n',
    grabT: 0,
    soak: 0,
    thrownT: 0,
    react: 0,
    len: 0.3,
    hitT: 9,
    hitPow: 0,
    hitReg: 1,
    hitDir: 1,
    fall: 0,
    squat: 0,
    landT: 0,
    step: 0,
    parry: 0,
    parryCd: 0,
  };
}

/** Reach and height of a blow as drawn (contact.ts), for this body. Rising blows end with the arm up: they count from the shoulder. */
function touch(s: FState, i: number) {
  const [x, y] = CONTACT[s.f.id]?.[i] ?? [36, 52];
  return x < 30 ? { reach: 32 * s.size, at: 56 * s.size } : { reach: x * s.size, at: (y < 10 ? 45 : y) * s.size };
}
/** From how far a fighter's first light blow lands (the machine keeps this distance). */
const lightReach = (s: FState) => touch(s, 0).reach;
/** How far a blow carries its owner forward: whoever fights with short arms closes in with a longer step. */
const stepIn = (reach: number, chained: boolean) => (chained ? 34 : 16) + clamp(50 - reach, 0, 22);

/** What each kind of thing thrown does to the body besides the damage: where it lands and how hard. */
function blowOf(style: FxStyle): { reg?: number; pow?: number } {
  switch (style) {
    case 'stone':
    case 'jar':
    case 'spear':
      return { pow: 2 };
    case 'water':
    case 'sand':
    case 'wind':
    case 'sound':
    case 'word':
      return { reg: 1, pow: 2 };
    case 'serpent':
      return { reg: 2, pow: 1 };
    case 'whisper':
    case 'wisdom':
    case 'feather':
      return { reg: 0, pow: 1 };
    case 'fire':
    case 'furnace':
    case 'pillar':
    case 'torch':
      return { reg: 1, pow: 1 };
    default:
      return {};
  }
}

/** Slows a speed down the same at any frame rate; `k` is what is left after 1/60 s. */
const drag = (k: number, dt: number) => Math.pow(k, dt * 60);

/** Attack timings: quicker fighters recover faster, stronger ones hit harder. */
function makeAtk(s: FState, kind: AtkKind, combo: number): Atk {
  // Giants telegraph every blow: slow to start and slow to come back, and it hurts.
  const quick = (1.15 - s.f.velocidade * 0.06) * (1 + Math.max(0, s.size - 1) * 1.7);
  const str = s.f.forca;
  const base = { hit: false, combo, mod: null, left: 1, next: 0, swung: false, alt: combo % 2 === 1, fin: 0 as const, extra: null, close: false, air: false, slide: 0 };
  if (s.y < FLOOR - 2) return { ...base, combo: 0, alt: false, air: true, kind, startup: 0.07, active: 0.22, recover: 0.12, reach: 33 * s.size, at: 20 * s.size, dmg: (4 + str * 0.6) * (kind === 'heavy' ? 1.7 : 1.15), push: kind === 'heavy' ? 90 : 40 };
  // The third blow of a string is a finisher of their own; heavy (or the fourth blow) closes it and knocks down.
  const kit = kitOf(s.f.id);
  if (kit && combo >= 2) {
    const close = kind === 'heavy' || combo >= 3;
    const n = close ? kit.fin2 : kit.fin1;
    return { ...base, kind: 'heavy', mod: n.mod, startup: n.startup * quick, active: n.active, recover: n.recover * quick, ...touch(s, close ? 4 : 3), dmg: (n.dmg * (0.8 + str * 0.07)) / 1.5, push: n.push / 1.8, left: n.hits, fin: close ? 2 : 1, extra: n.extra ?? null, close };
  }
  if (kind === 'light') {
    const c = touch(s, combo % 2);
    // A long weapon takes longer to come around, and to come back when it misses.
    return { ...base, kind, startup: (0.07 + Math.max(0, c.reach - 46) * 0.0024) * quick, active: 0.08, recover: (0.13 + Math.max(0, c.reach - 46) * 0.0056) * quick * (kit?.trait === 'flow' ? 0.7 : 1), ...c, dmg: 4 + str * 0.6, push: kit?.trait === 'tide' ? 40 : 24 };
  }
  // Each fighter's heavy blow has its own trait (see moves.ts).
  const mod = movesOf(s.f.id).mod;
  const a: Atk = { ...base, kind, mod, startup: 0.19 * quick, active: 0.1, recover: 0.27 * quick, ...touch(s, 2), dmg: 8 + str * 1.2, push: s.f.id === 'sansao' ? 130 : 80 };
  a.startup += Math.max(0, a.reach - 46) * 0.0018;
  a.recover += Math.max(0, a.reach - 46) * 0.0062;
  // Who walks through the blows of others pays for it when missing.
  if (mod === 'armor') a.recover += 0.09;
  if (mod === 'reach') a.startup *= 1.1;
  else if (mod === 'double') {
    a.left = 2;
    a.active = 0.2;
    a.dmg *= 0.62;
  } else if (mod === 'push') a.push *= 1.8;
  else if (mod === 'launch') a.dmg *= 0.92;
  else if (mod === 'lunge') a.startup *= 1.12;
  return a;
}

const heldOnly = (i: Input): Input => ({ ...noInput(), left: i.left, right: i.right, block: i.block });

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
  /** The supreme being played. */
  cine: Cine | null = null;
  /** A moment of slow motion after the great blows. */
  private slowT = 0;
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
      [this.a, this.w / 2 - 56, 1],
      [this.b, this.w / 2 + 56, -1],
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
      s.grabT = 0;
      s.counterT = 0;
      s.armorT = 0;
      s.thrownT = 0;
      s.parry = s.parryCd = 0;
      s.squat = s.landT = 0;
      s.hitT = 9;
      s.en = Math.min(s.en, 30);
    }
    this.shots = [];
    this.strikes = [];
    this.cine = null;
    this.clock = ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundWinner = null;
    this.slowT = 0;
    this.banner = this.round === 1 ? null : this.roundBanner();
    this.emit('round');
  }

  private roundBanner() {
    return { text: this.a.rounds === ROUNDS_TO_WIN - 1 && this.b.rounds === ROUNDS_TO_WIN - 1 ? 'Round final' : `Round ${this.round}`, t: 0 };
  }

  /** Seconds of entrance before the bell of this round. */
  get entrance() {
    return this.round === 1 ? ENTRANCE : 0;
  }

  resize(w: number) {
    const k = w / this.w;
    this.a.x *= k;
    this.b.x *= k;
    this.w = w;
  }

  /** `inputB` drives side b when two people play; otherwise the AI does. */
  update(dtRaw: number, input: Input, inputB?: Input) {
    // Long frames are cut in steps, so a slow phone plays the same fight; a press counts once.
    const n = Math.max(1, Math.ceil(dtRaw * 60 - 0.01));
    for (let i = 0; i < n; i++) this.tick(dtRaw / n, i ? heldOnly(input) : input, i && inputB ? heldOnly(inputB) : inputB);
  }

  private tick(dtRaw: number, input: Input, inputB?: Input) {
    if (this.hitstop > 0) {
      this.hitstop -= dtRaw;
      this.tickFx(dtRaw * 0.3);
      // What is pressed during the pause of a blow comes out right after it.
      if (this.phase === 'fight') {
        this.remember(this.a, input);
        if (inputB) this.remember(this.b, inputB);
      }
      return;
    }
    const dt = dtRaw * this.slow;
    this.phaseT += dtRaw;
    if (this.banner) this.banner.t += dtRaw;
    this.shake = Math.max(0, this.shake - dtRaw * 30);
    this.screenFlash = Math.max(0, this.screenFlash - dtRaw * 2.5);
    this.darken = Math.max(0, this.darken - dtRaw * 0.8);

    if (this.phase === 'fight') {
      this.slowT = Math.max(0, this.slowT - dtRaw);
      this.slow = this.slowT > 0 ? 0.35 : 1;
    }

    if (this.phase === 'intro') {
      const e = this.entrance;
      // Any button skips the entrance.
      if (this.phaseT < e && [input, inputB].some((i) => i && (i.light || i.heavy || i.special || i.jump))) this.phaseT = e;
      if (e && this.phaseT >= e && !this.banner) this.banner = this.roundBanner();
      if (this.phaseT > e + 1 && this.banner?.text !== 'Lute!') {
        this.banner = { text: 'Lute!', t: 0 };
        this.emit('fight');
      }
      if (this.phaseT > e + 1.6) {
        this.phase = 'fight';
        this.banner = null;
      }
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
    } else if (this.phase === 'fight') {
      if (this.cine) {
        const c = this.cine;
        c.t += dt;
        if (c.t < CINE_FREEZE) {
          // The world holds its breath while the hero calls the supreme.
          const s = this[c.by];
          s.t += dt;
          s.anim += dt;
          this.tickFx(dt);
          return;
        }
        if (c.res === 'hit') {
          const i = c.by === 'a' ? input : inputB;
          if (i ? i.light || i.heavy || i.special : rand() < dt * 5) c.taps++;
        }
        this.tickCine(c);
      } else this.clock -= dtRaw;
      this.step(this.a, input, dt);
      this.step(this.b, inputB ?? this.ai?.think(dt, this) ?? noInput(), dt);
      if (this.clock <= 0) this.timeUp();
    } else if (this.phase === 'ko') {
      this.slow = this.phaseT < 0.25 ? 0.12 : this.phaseT < 1.5 ? 0.35 : 1;
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
      if (this.phaseT > 3.2) this.afterRound();
    } else {
      this.step(this.a, noInput(), dt);
      this.step(this.b, noInput(), dt);
    }
    this.separate(dt);
    this.keepClose();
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
      lose.mode = 'stun';
      lose.t = 0;
      lose.len = 9;
      lose.react = REACT.body;
      lose.atk = null;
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
      if (this.pvp) this.banner = { text: `${w.f.name} vence!`, sub: 'Boa luta!', t: 0 };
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

  /** Buttons pressed during an action are remembered for a moment. */
  private remember(s: FState, inp: Input) {
    if (inp.dodge) s.buffer = { k: 'dodge', t: 0.18 };
    if (inp.jump) s.buffer = { k: 'jump', t: 0.18 };
    if (inp.light) s.buffer = { k: 'light', t: 0.34 };
    if (inp.heavy) s.buffer = { k: 'heavy', t: 0.28 };
    // Direction with the button picks the technique of a hero with a kit.
    if (inp.special) {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      s.buffer = { k: 'special', t: 0.28, slot: !kitOf(s.f.id) ? 'n' : inp.block || dir === -s.face ? 'd' : dir === s.face ? 'f' : 'n' };
    }
  }

  /** The step into (or out of) a blow, so fist, foot or weapon lands on the body and not through it. */
  private aim(s: FState, o: FState, a: Atk) {
    // Where the foe will be when the blow lands, still sliding from the last one.
    const gap = (o.x - s.x) * s.face + clamp(o.vx * s.face, 0, 200) * 0.09;
    const far = a.reach + 3 * o.size;
    if (gap < 0 || o.mode === 'down') return;
    // Too far to matter: only the weight goes forward.
    // Inside a string the feet follow the foe the last blow pushed.
    const step = stepIn(a.reach, a.combo > 0);
    const move = gap > far + step ? 5 : clamp(gap - clamp(gap, Math.max(a.reach * 0.72, a.reach - 6), far), -60, step);
    // Legs, not a slide: a longer step takes the blow a moment more.
    a.startup = Math.max(a.startup, Math.abs(move) / (move < 0 ? 260 : 320));
    // Stepping away is part of the swing, not a free dodge: first the weapon is drawn, and a quick fist gets in before the feet move.
    a.from = move < -12 ? a.startup * 0.4 : 0;
    a.slide = (s.face * move) / Math.max(0.05, a.startup - a.from);
    // Room made by stepping away is paid with the time the feet take to come back.
    a.recover += Math.max(0, -move - 12) / 260;
    // Back to the wall there is no room to step away: the foe is pressed off instead.
    const room = s.face > 0 ? s.x - 18 : this.w - 18 - s.x;
    a.press = (Math.max(0, -move - room) * s.face) / Math.max(0.05, a.startup - a.from);
  }

  private step(s: FState, inp: Input, dt: number) {
    const o = this.other(s);
    s.hitT += dt;
    s.landT = Math.max(0, s.landT - dt);
    s.t += dt;
    s.anim += dt;
    s.inv = Math.max(0, s.inv - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.dodgeCd = Math.max(0, s.dodgeCd - dt);
    s.guard = Math.max(0, s.guard - dt);
    s.netT = Math.max(0, s.netT - dt);
    s.armorT = Math.max(0, s.armorT - dt);
    s.thrownT = Math.max(0, s.thrownT - dt);
    s.parry = Math.max(0, s.parry - dt);
    s.parryCd = Math.max(0, s.parryCd - dt);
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
    // Slower in the middle of a blow: a press for the next one lasts until this one comes back.
    if (s.buffer && (s.buffer.t -= s.mode === 'attack' ? dt * 0.6 : dt) <= 0) s.buffer = null;
    const ground = s.y >= FLOOR - 0.5;
    const live = this.phase === 'fight';
    if (live) this.remember(s, inp);

    switch (s.mode) {
      case 'free': {
        const swift = kitOf(s.f.id)?.trait === 'swift';
        if (ground) s.face = o.x >= s.x ? 1 : -1;
        if (!live) {
          s.vx *= drag(0.8, dt);
          s.squat = 0;
          break;
        }
        const sp = (40 + s.f.velocidade * 12) * (swift ? 1.12 : 1);
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (s.squat > 0) {
          // The knees bend first, then the whole body leaves the floor.
          s.vx *= drag(0.86, dt);
          if ((s.squat -= dt) <= 0) {
            s.squat = 0;
            s.vy = -LEAP * (0.97 + s.f.velocidade * 0.01);
            s.vx = dir * sp * 1.1;
            this.emit('jump', s);
          }
          break;
        }
        const b = s.buffer;
        if (b && (b.k === 'jump' || b.k === 'dodge')) {
          if (ground && b.k === 'jump') {
            s.buffer = null;
            s.squat = SQUAT;
            s.landT = 0;
            break;
          }
          if (ground && s.dodgeCd <= 0) {
            s.buffer = null;
            s.mode = 'dodge';
            s.t = 0;
            s.inv = 0.3;
            s.dodgeCd = swift ? 0.5 : 0.75;
            s.vx = -s.face * 240;
            this.emit('dodge', s);
            break;
          }
        } else if (b && b.k === 'special' && !ground) {
          // Techniques are planted on the floor: called in the air, they come out on landing.
          b.t = Math.max(b.t, 0.1);
        } else if (b) {
          s.buffer = null;
          if (b.k === 'special') {
            if (this.startSpecial(s, b.slot ?? 'n')) break;
            this.pop(s, 'Sem energia', '#c8c8d8');
          } else {
            const chain = s.combo > 0 && s.comboT > 0 ? s.combo : 0;
            s.atk = makeAtk(s, b.k as AtkKind, chain);
            s.mode = 'attack';
            s.t = 0;
            if (ground) {
              s.vx = 0;
              this.aim(s, o, s.atk);
            }
            if (s.atk.mod === 'armor') s.armorT = s.atk.startup + s.atk.active;
            break;
          }
        }
        if (ground && inp.block) {
          s.mode = 'block';
          s.t = 0;
          s.len = 0;
          // Only a guard raised in time is perfect: hammering the button does not work.
          if (s.parryCd <= 0) s.parry = PARRY;
          s.parryCd = 0.55;
          s.vx = 0;
          break;
        }
        // Weight: speed is gained and lost in a few steps, and a little can be corrected in the air.
        if (ground) {
          const want = dir * sp * (dir === -s.face ? 0.8 : 1) * (s.landT > LANDING * 0.45 ? 0.35 : 1);
          s.vx += clamp(want - s.vx, -1300 * dt, 1300 * dt);
        } else if (dir) s.vx += clamp(dir * sp - s.vx, -380 * dt, 380 * dt);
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
        if (a.air && ground) {
          // The feet are down: the kick is over.
          s.mode = 'free';
          s.t = 0;
          s.atk = null;
          break;
        }
        if (!a.swung && s.t >= a.startup * 0.6) {
          a.swung = true;
          this.emit(a.kind === 'heavy' ? 'hswing' : 'swing', s);
        }
        if (a.press && s.t >= (a.from ?? 0) && s.t < a.startup && o.y >= FLOOR - 0.5 && o.mode !== 'down' && o.mode !== 'ko') o.x = clamp(o.x + a.press * dt, 18, this.w - 18);
        // Lunging blows cover ground while winding up.
        if (a.mod === 'lunge' && s.t < a.startup + a.active * 0.5) {
          // Too close for the length of the weapon: the feet make room first, then it thrusts.
          const gap = (o.x - s.x) * s.face;
          const near = Math.max(a.reach * 0.66, a.reach - 8);
          s.vx = gap > near || gap < 0 ? s.face * 250 : s.t >= (a.from ?? 0) && s.t < a.startup && a.slide * s.face < 0 && gap < near - 2 ? a.slide : 0;
        }
        else if (ground && !a.close && s.t < a.startup) s.vx = s.t >= (a.from ?? 0) ? a.slide : 0;
        // The closing blow runs after a foe the string pushed away.
        if (a.close && !a.hit && s.t < a.startup) {
          const gap = Math.abs(o.x - s.x) - a.reach * 0.75;
          if (gap > 0) s.vx = Math.max(-340, Math.min(340, (s.face * gap) / Math.max(0.05, a.startup - s.t)));
        }
        if (a.extra === 'reflect' && s.t >= a.startup * 0.5 && s.t < a.startup + a.active) this.reflect(s, 40 * s.size);
        if (s.t >= a.startup && s.t < a.startup + a.active && !a.hit && s.t >= a.next) this.tryHit(s, o, a);
        // Read, countered or thrown back: the blow is over and its own clock no longer counts.
        if ((s.mode as Mode) !== 'attack') break;
        // A blow that landed runs into the next one.
        if (s.buffer && s.buffer.k !== 'jump' && s.combo === a.combo + 1 && a.hit && !a.close && !a.air && a.left <= 1 && s.t >= a.startup + 0.07) {
          s.mode = 'free';
          s.t = 0;
          s.atk = null;
          break;
        }
        if (s.t >= total) {
          if (!a.hit) this.emit('whiff', s);
          s.mode = 'free';
          s.t = 0;
          s.atk = null;
        }
        if (ground && s.t >= a.startup + (a.mod === 'lunge' ? a.active : 0)) s.vx *= drag(0.7, dt);
        break;
      }
      case 'special':
        this.tickSpecial(s, o);
        break;
      case 'block':
        s.vx *= drag(0.8, dt);
        if (live && s.buffer?.k === 'special' && s.buffer.slot === 'd' && this.startSpecial(s, 'd')) {
          s.buffer = null;
          break;
        }
        // Still shaken by the blow on the guard.
        if (live && s.hitT < s.len) break;
        // Any other button leaves the guard at once.
        if (!inp.block || !live || (s.buffer && s.buffer.k !== 'special')) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'dodge':
        s.vx *= drag(0.9, dt);
        if (s.t > 0.3) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'hurt':
        s.vx *= drag(ground ? 0.88 : 0.99, dt);
        // In the air they only recover once the feet are down.
        if (s.t > s.len && ground && s.hp > 0) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'stun':
        s.vx *= drag(0.87, dt);
        if (s.t > s.len) {
          s.mode = 'free';
          s.t = 0;
        }
        break;
      case 'down':
        s.vx *= drag(ground ? 0.84 : 0.985, dt);
        if (!ground) s.t = Math.min(s.t, DOWN_FLY);
        // On the floor nobody can touch them; dodge or jump gets up at once.
        s.inv = 0.12;
        if (live && ground && s.t > 0.44 && s.t < DOWN_LIE && s.buffer && (s.buffer.k === 'dodge' || s.buffer.k === 'jump')) {
          s.t = DOWN_LIE;
          s.buffer = null;
        }
        if (s.t > DOWN_UP) {
          s.mode = 'free';
          s.t = 0;
          s.inv = 0.25;
        }
        break;
      case 'ko':
        s.vx *= drag(ground ? 0.84 : 0.985, dt);
        if (!ground) s.t = Math.min(s.t, DOWN_FLY);
        break;
      case 'win':
        s.vx = 0;
        break;
    }
    // Gravity (a body falls faster than it rises) and the floor.
    const falls = s.mode === 'hurt' || s.mode === 'down' || s.mode === 'ko';
    const g = falls ? 980 : s.mode === 'free' || s.mode === 'attack' ? (s.vy < 0 ? 880 : 1120) : SKILL_G;
    s.y += s.vy * dt + 0.5 * g * dt * dt;
    s.vy += g * dt;
    if (s.y > FLOOR) {
      const v = s.vy;
      s.y = FLOOR;
      s.vy = 0;
      if (s.mode === 'down' || s.mode === 'ko') {
        // The body hits the floor, bounces once and settles.
        if (v > 150) {
          s.vy = -v * 0.3;
          s.vx *= 0.7;
          this.shake = Math.max(this.shake, 4 * s.size);
          for (let k = 0; k < 10; k++) this.sparks.push({ x: s.x - s.face * (rand() * 34 - 4), y: FLOOR - 2, vx: (rand() - 0.5) * 90, vy: -20 - rand() * 60, life: 0.45, max: 0.45, color: k % 2 ? '#d8c8a8' : '#a89878', size: 2 });
          this.emit('land', s);
        }
      } else if (v > 120) {
        if (s.mode === 'hurt') {
          // Knocked into the air and down on their feet: the knees take the weight.
          s.react = REACT.legs;
          s.t = 0;
          s.len = 0.22;
          s.vx *= 0.5;
        } else if (s.mode === 'free' || s.mode === 'attack') s.landT = LANDING;
        this.emit('land', s);
      }
    }
    const x0 = s.x;
    s.x = clamp(s.x + s.vx * dt, 18, this.w - 18);
    s.step = (((s.step + ((s.x - x0) * s.face) / ((Math.abs(s.vx) > RUN ? STRIDE.run : STRIDE.walk) * s.size)) % 1) + 1) % 1;
    if (s.thrownT > 0 && (s.x <= 18.5 || s.x >= this.w - 18.5)) {
      // Thrown against the edge of the arena.
      s.thrownT = 0;
      s.vx *= -0.3;
      this.pop(s, 'Contra a parede!', '#ffd23a', true);
      this.burst(s.x, s.y - 40 * s.size, '#d8c8a8', 18, 2.2);
      this.rings.push({ x: s.x, y: s.y - 40 * s.size, r: 6, grow: 200, life: 0.3, max: 0.3, color: '#ffe0a0' });
      this.shake = 9;
      this.emit('heavy', s);
      s.inv = 0;
      if (s.hp > 0) this.damage(o, s, 6, 0, { heavy: true, unblockable: true, knock: s.mode === 'down' });
    }
  }

  /** Nobody walks out of the picture: whoever is moving away stops at the longest distance. */
  private keepClose() {
    const over = Math.abs(this.b.x - this.a.x) - Math.min(MAX_GAP, this.w < 300 ? this.w * 0.58 : MAX_GAP);
    if (over <= 0) return;
    const d = this.b.x >= this.a.x ? 1 : -1;
    const va = -this.a.vx * d;
    const vb = this.b.vx * d;
    if (va >= vb) this.a.x += d * over;
    else this.b.x -= d * over;
  }

  /** Bodies do not overlap: push them apart. */
  private separate(dt: number) {
    const { a, b } = this;
    // Who is thrown by a blow flies clear of who gave it, and not through them.
    const flying = (s: FState) => s.y < FLOOR - 2 && (s.mode === 'hurt' || s.mode === 'down' || s.mode === 'ko');
    const thrown = flying(a) !== flying(b);
    if (Math.abs(a.y - b.y) >= (thrown ? 62 : 30)) return;
    const min = (thrown ? 17 : 12.5) * (a.size + b.size);
    const dx = b.x - a.x;
    const over = min - Math.abs(dx);
    if (over <= 0) return;
    const d = dx > 0 || (dx === 0 && a.face > 0) ? 1 : -1;
    // Never in one jump: whoever ends up on top of the other is moved aside in a few frames. Who lies on the floor stays there.
    const lying = (s: FState) => s.mode === 'down' || s.mode === 'ko';
    if (thrown) {
      const s = flying(a) ? a : b;
      const x = s.x + (s === a ? -d : d) * Math.min(over, 200 * dt);
      s.x = clamp(x, 18, this.w - 18);
      if (s.x === x) return;
    }
    const push = Math.min(over, 260 * dt) / (lying(a) || lying(b) ? 1 : 2);
    if (!lying(a) || lying(b)) a.x = clamp(a.x - d * push, 18, this.w - 18);
    if (!lying(b) || lying(a)) b.x = clamp(b.x + d * push, 18, this.w - 18);
  }

  private tryHit(s: FState, o: FState, a: Atk) {
    const dx = (o.x - s.x) * s.face;
    if (dx < -6 || dx > a.reach + 8 * o.size) return;
    if (Math.abs(o.y - s.y) > 46 * Math.max(s.size, o.size)) return;
    // Height of the contact from the floor: a blow that passes under the feet of a leap hits nothing.
    const at = a.at + FLOOR - s.y;
    if (at < FLOOR - o.y - 3) return;
    a.hit = true;
    // The rush ends on the body it meets.
    if (a.close || a.mod === 'lunge') s.vx *= 0.3;
    const third = a.combo >= 2;
    const heavy = a.kind === 'heavy';
    const mult = a.close && a.combo >= 3 ? 1.2 : third ? 1.5 : 1;
    const trait = kitOf(s.f.id)?.trait;
    const fin = a.fin > 0;
    const wasBlock = o.mode === 'block';
    const back = kitOf(s.f.id)?.trait === 'back' && o.face === s.face;
    if (back && o.inv <= 0 && o.mode !== 'ko') this.pop(o, 'Por trás!', '#e8c8ff');
    const landed = this.damage(s, o, a.dmg * mult * (back ? 1.25 : 1), a.push * (third ? 1.8 : 1), {
      heavy: heavy || third,
      onHit: a.mod === 'burn' || (fin && trait === 'ember') ? 'burn' : fin && trait === 'venom' ? 'poison' : undefined,
      steal: fin && trait === 'thirst' ? 0.35 : undefined,
      knock: a.close && a.left <= 1,
      // Inside a string the sweep only buckles the legs, so the closing blow still comes.
      fall: a.mod === 'sweep' && a.fin !== 1 && a.left <= 1 ? FALL.sweep : undefined,
      reg: a.mod === 'sweep' ? 2 : undefined,
      launch: a.mod === 'launch' && !a.close,
      pow: a.close ? 3 : heavy || third ? 2 : a.air ? 1 : 0,
      at,
      melee: true,
      chip: fin && trait === 'breaker' ? 0.45 : undefined,
    });
    if (!landed && wasBlock && fin && trait === 'breaker' && o.mode === 'block') {
      o.mode = 'stun';
      o.t = 0;
      o.len = 0.5;
      o.react = REACT.stagger;
      this.pop(o, 'Guarda quebrada!', '#ffb060', true);
    }
    // A perfect defence ends the string.
    if (s.mode !== 'attack') return;
    if (a.left > 1) {
      // Two-hit blows: the second one comes a moment later.
      a.left--;
      a.hit = false;
      a.next = s.t + 0.09;
    }
    if (landed) {
      s.combo = a.combo + 1;
      s.comboT = 0.6;
      if (fin && trait === 'mercy') s.hp = Math.min(s.max, s.hp + 2.5);
      if (a.close && o.mode === 'down') {
        s.combo = 0;
        this.pop(o, 'Arremate!', '#ffe08a', true);
        this.emit('finish', s);
        this.slowT = 0.22;
        this.hitstop = 0.13;
        this.shake = 11;
      } else if (a.combo === 2 && !a.close && o.mode === 'hurt') {
        // The finisher leaves them reeling long enough for the closing blow.
        o.len += 0.12;
        s.comboT = 0.75;
      } else if (a.combo === 1 && o.mode === 'hurt') o.len += 0.1;
      if (o.mode === 'down') s.combo = 0;
      if (a.extra === 'wall' && o.hp > 0) o.thrownT = 0.6;
      if (a.extra === 'splash') for (let i = 0; i < 26; i++) this.sparks.push({ x: o.x + (rand() - 0.5) * 16, y: FLOOR - 2, vx: (rand() - 0.5) * 60, vy: -120 - rand() * 190, life: 0.7, max: 0.7, color: i % 3 ? '#7ac8f0' : '#ffffff', size: 2 });
    }
    if (a.extra === 'quake') {
      this.shake = 9;
      this.rings.push({ x: s.x + s.face * 26, y: FLOOR, r: 8, grow: 240, life: 0.35, max: 0.35, color: '#e8c890' });
      for (let i = 0; i < 16; i++) this.sparks.push({ x: s.x + s.face * (14 + rand() * 30), y: FLOOR - 2, vx: (rand() - 0.5) * 120, vy: -60 - rand() * 150, life: 0.6, max: 0.6, color: i % 2 ? '#8a6a4a' : '#c8a878', size: 2 });
    }
  }

  /** Shots of the foe that come close bounce back (Ester's sceptre, José's coat). */
  private reflect(s: FState, reach: number) {
    for (const p of this.shots) {
      if (p.owner === s || p.kind !== 'projectile' || p.life <= 0 || Math.abs(p.x - s.x) > reach || Math.sign(p.vx) === Math.sign(p.x - s.x)) continue;
      p.owner = s;
      p.vx *= -1.15;
      p.vy = p.grav ? -40 : 0;
      p.homing = false;
      p.hit = false;
      p.life = Math.max(p.life, 1.5);
      this.pop(s, 'Devolvido!', '#ffe9a0');
      this.rings.push({ x: p.x, y: p.y, r: 4, grow: 140, life: 0.3, max: 0.3, color: '#fff4c8' });
      this.emit('reflect', s);
    }
  }

  /** Apply a hit; returns true when it got through (not blocked or dodged). */
  private damage(
    from: FState,
    to: FState,
    dmg: number,
    push: number,
    opt: { heavy?: boolean; unblockable?: boolean; pierce?: boolean; color?: string; special?: boolean; onHit?: OnHit; steal?: number; knock?: boolean; melee?: boolean; chip?: number; pow?: number; at?: number; reg?: number; launch?: boolean; fall?: number } = {},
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
    // Sansão's iron chest: the blow lands softer and its strength is kept.
    const soaking = to.mode === 'special' && specOf(to).kind === 'bulwark' && to.t < (skillOf(to)?.at ?? 0);
    if (soaking) {
      dmg *= 0.4;
      to.soak += dmg;
      to.en = Math.min(100, to.en + 5);
    }
    if (kitOf(to.f.id)?.trait === 'iron') dmg *= 0.93;
    dmg *= tuneOf(from.f.id) / tuneOf(to.f.id);
    // Sansão with little life left: "fortalece-me só esta vez" (Judges 16:28).
    if (kitOf(from.f.id)?.trait === 'fury' && from.hp < from.max * 0.3) dmg *= 1.18;
    const dir = to.x >= from.x ? 1 : -1;
    const facing = to.face === -dir;
    // Where on the body: the height of the contact says head, trunk or legs.
    const on = opt.at === undefined ? 44 : clamp((opt.at - FLOOR + to.y) / to.size, 6, 70);
    const reg = opt.reg ?? (on >= 50 ? 0 : on >= 27 ? 1 : 2);
    const y = to.y - on * to.size;
    const pow = opt.pow ?? (opt.heavy ? 2 : 1);
    /** Every blow moves the body, even through a guard or an armour. */
    const felt = (p: number) => {
      to.hitT = 0;
      to.hitPow = p;
      to.hitReg = reg;
      to.hitDir = dir;
    };
    if (to.mode === 'block' && facing && !opt.unblockable) {
      if (to.parry > 0) {
        // Raised right on time: nothing gets through and the attacker is left open.
        to.en = Math.min(100, to.en + 14);
        to.parryCd = 0;
        this.burst(to.x - dir * 10, y, '#fff2a0', 16, 2.2);
        this.rings.push({ x: to.x - dir * 10, y, r: 6, grow: 190, life: 0.3, max: 0.3, color: '#fff4c8' });
        this.pop(to, 'Defesa perfeita!', '#fff2a0', true);
        this.hitstop = 0.12;
        this.slowT = 0.15;
        this.emit('perfect', to);
        if (opt.melee) {
          from.mode = 'stun';
          from.t = 0;
          from.len = 0.6;
          from.react = REACT.stagger;
          from.hitT = 0;
          from.hitPow = 2;
          from.hitReg = 0;
          from.hitDir = -dir;
          from.atk = null;
          from.combo = 0;
          from.vx = -dir * 150;
        }
        return false;
      }
      const chip = dmg * (opt.chip ?? (opt.pierce ? 0.6 : 0.18));
      to.hp = Math.max(1, to.hp - chip);
      felt(pow >= 2 ? 1 : 0);
      to.len = pow >= 2 ? 0.24 : 0.14;
      to.vx = dir * (push * 0.6 + 40);
      to.en = Math.min(100, to.en + (kitOf(to.f.id)?.trait === 'foresee' ? 10 : 5));
      from.en = Math.min(100, from.en + 2);
      this.burst(to.x - dir * 10, y, '#9ad8ff', 8, 1.5);
      this.rings.push({ x: to.x - dir * 8, y, r: 6, grow: 90, life: 0.25, max: 0.25, color: '#9ad8ff' });
      this.pop(to, opt.pierce ? 'Atravessou!' : 'Defesa', '#9ad8ff');
      this.hitstop = pow >= 2 ? 0.07 : 0.045;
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
      const air = to.y < FLOOR - 2;
      const last = to.hitT < 0.9 ? to.react : -1;
      const away = to.face === dir;
      to.mode = to.hp <= 0 ? 'ko' : 'hurt';
      to.t = 0;
      to.len = HIT.len[pow];
      to.atk = null;
      to.grabT = 0;
      to.squat = 0;
      to.landT = 0;
      to.vx = (dir * (push * 0.85 + HIT.push[pow])) / Math.sqrt(to.size);
      to.react = air || opt.launch ? REACT.air : pow >= 2 ? (reg === 2 ? REACT.legs : REACT.stagger) : reg;
      // Two blows in a row bend them one way, then the other.
      if (to.react === last && last < 2) to.react = 1 - last;
      else if (to.react === last && last === REACT.stagger) to.react = REACT.body;
      to.fall = opt.fall ?? (away ? FALL.face : FALL.back);
      if (opt.launch) {
        to.vy = -285;
        to.vx *= 0.5;
      }
      else if (air) to.vy = Math.min(to.vy, -100);
      // Against the edge of the arena the push goes back to who strikes.
      if (opt.melee && (to.x <= 19 || to.x >= this.w - 19)) from.vx = -dir * 90;
      // Swept, closed by a full string, or caught in the air by a strong blow: they go down.
      if ((opt.knock || opt.fall !== undefined || (air && pow >= 2 && !opt.launch)) && to.hp > 0) {
        const swept = to.fall === FALL.sweep && !air;
        to.mode = 'down';
        to.vy = swept ? -120 : -235;
        to.vx = swept ? dir * 70 : dir * clamp(push, 120, 230);
        to.inv = 0.12;
        if (swept) this.pop(to, 'Rasteira!', '#ffe08a');
        this.emit('down', to);
      }
    } else this.pop(to, 'Firme!', '#ffd23a');
    felt(armored ? Math.min(1, pow) : pow);
    this.pops.push({ text: String(Math.max(1, Math.round(done))), x: to.x + (rand() - 0.5) * 18, y: to.y - (62 + rand() * 16) * to.size, t: 0, color: opt.special ? '#ffd84a' : '#ffffff', big: !!opt.heavy, num: true });
    to.flash = 0.12;
    from.en = Math.min(100, from.en + (opt.heavy ? 10 : 7));
    to.en = Math.min(100, to.en + 5);
    this.burst(to.x - dir * 6, y, opt.color ?? (opt.heavy ? '#ffd23a' : '#ffffff'), opt.heavy ? 16 : 9, opt.heavy ? 2.5 : 1.6);
    this.rings.push({ x: to.x - dir * 6, y, r: 4, grow: opt.heavy ? 160 : 100, life: 0.2, max: 0.2, color: opt.heavy ? '#ffd23a' : '#ffffff' });
    this.hitstop = HIT.stop[pow];
    this.shake = HIT.shake[pow];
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
    if (to.mode === 'down' && what !== 'poison' && what !== 'burn' && what !== 'drain') return;
    switch (what) {
      case 'trip':
        if (to.y < FLOOR - 4) break;
        to.mode = 'down';
        to.t = 0;
        to.fall = FALL.sweep;
        to.vy = -120;
        to.vx = dir * 70;
        to.inv = 0.12;
        this.pop(to, 'Rasteira!', '#ffe08a');
        this.emit('down', to);
        break;
      case 'stun':
        to.mode = 'stun';
        to.t = 0;
        to.len = 0.65;
        if (to.react === REACT.air) to.react = REACT.stagger;
        this.pop(to, 'Tonto!', '#ffe08a');
        break;
      case 'net':
        to.mode = 'stun';
        to.t = 0;
        to.len = 1.15;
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
    lose.vy = lose.fall === FALL.sweep ? -140 : -215;
    lose.vx = (lose.x >= win.x ? 1 : -1) * 130;
    this.shake = 10;
    this.screenFlash = 0.8;
    this.screenColor = '#ffffff';
    this.emit('ko', lose);
    this.endRound(win, lose, 'Nocaute!');
  }

  // ------------------------------------------------------------------ specials

  /** Starts the special of a slot; false when there is not enough energy. */
  private startSpecial(s: FState, slot: Slot): boolean {
    const kit = kitOf(s.f.id);
    const full = s.en >= 100 && slot === 'n';
    const own = kit && (slot === 'f' || slot === 'd') ? kit[slot] : null;
    const cost = full ? 100 : (own?.cost ?? SPECIAL_COST);
    if (s.en < cost) {
      this.pop(s, 'Sem energia', '#c8c8d8');
      return false;
    }
    s.skill = full && kit ? 'u' : own ? slot : 'n';
    const m = specOf(s);
    s.superMove = full;
    s.en -= cost;
    s.mode = 'special';
    s.t = 0;
    s.fired = false;
    s.vx = 0;
    s.grabT = 0;
    s.soak = 0;
    if (s.skill === 'u' && kit) {
      // A supreme with its own scene.
      this.cine = { id: s.f.id, by: s === this.a ? 'a' : 'b', t: 0, res: 'wait', n: 0, x: this.other(s).x, taps: 0 };
      this.screenFlash = 0.6;
      this.screenColor = kit.u.glow;
      this.emit('super', s);
      return true;
    }
    if (m.kind === 'counter') s.counterT = (m.guardT ?? 0.9) * (full ? 1.6 : 1);
    if (m.kind === 'bulwark') s.armorT = own?.at ?? 0.8;
    if (m.kind === 'backshot') {
      s.vx = -s.face * 190;
      s.vy = -235;
      s.inv = 0.22;
    }
    if (m.darken) this.darken = full ? 1.6 : 1.1;
    const name = own?.name ?? s.f.special.name;
    this.pop(s, full ? `${name}!` : name, full ? '#ffe08a' : (own?.glow ?? s.f.special.glow), full);
    if (full) {
      this.screenFlash = 0.6;
      this.screenColor = s.f.special.glow;
      this.hitstop = 0.18;
    }
    this.emit(full ? 'super' : 'special', s);
    return true;
  }

  /**
   * The scene of a supreme. Until CINE_WIND the foe can block (a third of the damage) or be away
   * from it (dodging or high in the air: nothing); a foe already reeling from a combo cannot.
   */
  private tickCine(c: Cine) {
    const s = this[c.by];
    const o = this.other(s);
    if (s.mode !== 'special') {
      // Only a knock-out by poison or time ends it early.
      this.cine = null;
      return;
    }
    const sc = CINE[c.id];
    const total = 36 * (0.85 + s.f.forca * 0.05);
    s.inv = 0.1;
    if (c.t < CINE_WIND) return;
    if (c.res === 'wait') {
      c.x = o.x;
      const facing = o.face === (o.x >= s.x ? -1 : 1);
      if (o.inv > 0 || o.y < FLOOR - 24) c.res = 'miss';
      else if (o.mode === 'block' && facing) c.res = 'block';
      else c.res = 'hit';
      if (c.res === 'hit') {
        s.vx = 0;
        this.shots = [];
        this.strikes = [];
      } else {
        this.pop(o, c.res === 'block' ? 'Defendeu o supremo!' : 'Escapou!', '#9ad8ff', true);
        if (c.res === 'block') this.damage(s, o, total, 120, { special: true, pierce: false });
        if (c.res === 'block' && o.hp > 1) o.hp = Math.max(1, o.hp - total * 0.14);
        s.t = 0;
        this.cine = null;
        s.skill = 'n';
        s.superMove = false;
        s.fired = true;
        // Long recovery: the time to punish a wasted supreme.
        s.mode = 'stun';
        s.t = 0;
        s.len = 0.7;
        s.react = REACT.body;
        s.inv = 0;
        return;
      }
    }
    const e = c.t - CINE_WIND;
    // The foe is held inside the scene.
    if (o.mode !== 'ko' && c.n < sc.ticks.length) {
      if (o.mode !== 'stun' || o.len < 9) {
        o.mode = 'stun';
        o.t = 0;
        o.len = 9;
        o.react = REACT.stagger;
      }
      o.squat = 0;
      o.vx = 0;
      o.atk = null;
      o.armorT = 0;
      o.guard = 0;
      o.counterT = 0;
      o.grabT = 0;
    }
    while (c.n < sc.ticks.length && e >= sc.ticks[c.n]) {
      const last = c.n === sc.ticks.length - 1;
      c.n++;
      if (!last) {
        const d = (total * 0.5) / (sc.ticks.length - 1);
        o.hp = Math.max(1, o.hp - d);
        o.flash = 0.12;
        // Each blow of the scene bends them a different way.
        o.t = 0;
        o.hitT = 0;
        o.hitPow = 2;
        o.hitReg = [1, 0, 2][c.n % 3];
        o.hitDir = o.x >= s.x ? 1 : -1;
        o.react = [REACT.body, REACT.head, REACT.stagger, REACT.legs][c.n % 4];
        this.shake = Math.max(this.shake, 5);
        this.burst(o.x, o.y - 44 * o.size, s.f.special.glow, 8, 1.8);
        this.emit('cine', s);
      } else {
        o.inv = 0;
        this.shake = 14;
        this.screenFlash = 0.7;
        this.screenColor = kitOf(c.id)?.u.glow ?? '#ffffff';
        this.damage(s, o, total * (0.5 + Math.min(12, c.taps) * 0.02), 190, { heavy: true, unblockable: true, special: true, knock: true, pow: 3, color: s.f.special.glow });
        this.slowT = 0.3;
        this.hitstop = 0.16;
        this.shake = 14;
      }
    }
    if (e >= sc.dur) {
      this.cine = null;
      s.mode = 'free';
      s.buffer = null;
      s.skill = 'n';
      s.t = 0;
      s.superMove = false;
    }
  }

  /** How long the special keeps the fighter busy. */
  private specialTime(s: FState) {
    if (s.skill === 'u') return 99;
    const own = skillOf(s);
    if (own && own.kind !== 'counter') return s.grabT > 0 ? 99 : own.time;
    const m = specOf(s);
    if (m.kind === 'dive') return 0.8;
    if (m.kind === 'dash') return 0.55;
    if (m.kind === 'counter') return 0.15 + (m.guardT ?? 0.9) * (s.superMove ? 1.6 : 1);
    return 0.6;
  }

  private tickSpecial(s: FState, o: FState) {
    if (s.skill === 'u') return;
    const own = skillOf(s);
    const sp = own ?? s.f.special;
    const m = specOf(s);
    const big = s.superMove;
    const pw = (big ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    const dmg = 14 * pw * (m.dmg ?? 1);
    const n = big ? (m.superN ?? m.n ?? 1) : (m.n ?? 1);
    const fx = { onHit: m.onHit, push: m.push, pierce: m.pierce, unblockable: m.unblockable, steal: m.steal };
    if (own) this.tickOwn(s, o, dmg);
    if (!s.fired && s.t >= (own?.at ?? 0.22)) {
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
              y: m.low ? FLOOR - 12 : m.style === 'spear' ? hy - 4 : hy,
              low: !!m.low,
              vx: s.face * (m.speed ?? 200) * (1 + s.f.velocidade * 0.04) * (m.grav ? 1 + fan * 0.18 : 1),
              vy: m.low ? 40 : (m.vy ?? 0) + (m.grav ? 0 : fan * 55),
              grav: m.low ? 520 : (m.grav ?? 0),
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
          this.shots.push({ ...fx, kind: 'wave', style: m.style, owner: s, x: s.x + s.face * 20, y: s.y, vx: s.face * (m.speed ?? 150), vy: 0, grav: 0, homing: false, through: !!m.through, hit: false, low: !!m.low, dmg, color: sp.color, glow: sp.glow, big, life: 3, t: 0 });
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
          s.vx = s.face * (m.speed ?? 380);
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
        case 'backshot': {
          // From the top of the leap, straight at the foe.
          const dx = o.x - s.x;
          const dy = o.y - 44 * o.size - hy;
          const l = Math.max(30, Math.hypot(dx, dy));
          const v = m.speed ?? 300;
          this.shots.push({ ...fx, kind: 'projectile', style: m.style, owner: s, x: s.x + s.face * 16, y: hy, vx: (dx / l) * v || s.face * v, vy: (dy / l) * v, grav: 0, homing: false, through: false, hit: false, dmg, color: sp.color, glow: sp.glow, big, life: 2, t: 0 });
          break;
        }
        case 'pillar':
          this.shots = this.shots.filter((p) => p.kind !== 'wall' || p.owner !== s);
          this.shots.push({ ...fx, kind: 'wall', style: m.style, owner: s, x: clamp(s.x + s.face * 36, 14, this.w - 14), y: FLOOR, vx: 0, vy: 0, grav: 0, homing: false, through: true, hit: false, dmg, color: sp.color, glow: sp.glow, big, life: 2.6, t: 0 });
          this.shake = 4;
          break;
        case 'blink': {
          const veil = (x: number) => {
            for (let k = 0; k < 18; k++) this.sparks.push({ x: x + (rand() - 0.5) * 18, y: s.y - rand() * 70 * s.size, vx: (rand() - 0.5) * 60, vy: -20 - rand() * 50, life: 0.6, max: 0.6, color: k % 3 ? sp.color : sp.glow, size: 1.5 });
          };
          veil(s.x);
          const to = clamp(o.x - o.face * 24 * o.size, 18, this.w - 18);
          s.x += clamp(to - s.x, -210, 210);
          s.y = Math.min(FLOOR, o.y);
          s.face = o.x >= s.x ? 1 : -1;
          s.inv = 0.1;
          veil(s.x);
          break;
        }
        case 'sceptre':
          s.hp = Math.min(s.max, s.hp + (m.heal ?? 0));
          this.rings.push({ x: s.x + s.face * 16, y: hy, r: 8, grow: 190, life: 0.4, max: 0.4, color: sp.glow });
          break;
        case 'bulwark': {
          this.shake = 7;
          this.rings.push({ x: s.x, y: s.y - 34 * s.size, r: 10, grow: 300, life: 0.35, max: 0.35, color: sp.glow });
          this.rings.push({ x: s.x, y: FLOOR, r: 10, grow: 260, life: 0.4, max: 0.4, color: sp.color });
          // Whoever struck from the tip of a long weapon is reached too.
          if (Math.abs(o.x - s.x) < Math.max((m.radius ?? 60) * s.size, s.soak > 0 ? lightReach(o) + 20 : 0)) this.damage(s, o, dmg + s.soak * 0.9, m.push ?? 200, { heavy: true, special: true, color: sp.glow });
          break;
        }
        case 'counter':
        case 'grab':
          break;
      }
    }
    // Rushes and dives hit what they touch.
    if ((m.kind === 'dash' && s.fired && (s.t < 0.42 || s.vx * s.face > 45)) || (m.kind === 'dive' && s.t >= 0.4)) {
      if (m.kind === 'dive' && !s.atk && s.t < 0.43) {
        // Top of the flight: turn towards the foe and come down.
        const dx = o.x - s.x;
        // Fast enough to be on the foe when the feet reach the floor, not a step short.
        const fall = (Math.sqrt(430 * 430 + 2 * SKILL_G * Math.max(0, FLOOR - s.y)) - 430) / SKILL_G;
        s.vx = Math.sign(dx || s.face) * clamp((Math.abs(dx) - 14) / Math.max(0.12, fall), 40, 520);
        s.face = (Math.sign(dx) || s.face) as 1 | -1;
        s.vy = 430;
      }
      for (let k = 0; k < 2; k++) this.sparks.push({ x: s.x - s.face * 10, y: s.y - 10 - rand() * 60 * s.size, vx: -s.face * 60, vy: (rand() - 0.5) * 30, life: 0.35, max: 0.35, color: sp.glow, size: 2 });
      if (!s.atk && Math.abs(o.x - s.x) < 12.5 * (s.size + o.size) + 7 && Math.abs(o.y - s.y) < 55) {
        s.atk = { kind: 'heavy', startup: 0, active: 0, recover: 0, reach: 0, dmg: 0, push: 0, hit: true, combo: 0, mod: null, left: 0, next: 0, swung: true, alt: false, fin: 0, extra: null, close: false, air: false, at: 0, slide: 0 };
        this.damage(s, o, dmg, m.push ?? 180, { heavy: true, pierce: m.pierce, special: true, at: FLOOR - s.y + 48 * s.size, color: sp.glow });
        // The body that rushes stops against the other: the strength goes into them.
        if (m.kind === 'dash') s.vx *= 0.25;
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

  /** Parts of the kits' techniques that last: the grab, the step behind the foe, the open palm. */
  private tickOwn(s: FState, o: FState, dmg: number) {
    const m = specOf(s);
    if (m.kind === 'sceptre' && s.t < 0.62) {
      this.reflect(s, 46 * s.size);
      // The open palm holds while it is up: once, whoever is near or striking from the tip of a long weapon.
      if (s.fired && !s.atk && Math.abs(o.x - s.x) < Math.max((m.radius ?? 48) * s.size, o.mode === 'attack' ? lightReach(o) + 20 : 0)) {
        if (this.damage(s, o, dmg, m.push ?? 240, { heavy: true, special: true, color: (kitOf(s.f.id)?.d ?? s.f.special).glow })) s.atk = { kind: 'heavy', startup: 0, active: 0, recover: 0, reach: 0, dmg: 0, push: 0, hit: true, combo: 0, mod: null, left: 0, next: 0, swung: true, alt: false, fin: 0, extra: null, close: false, air: false, at: 0, slide: 0 };
      }
    }
    if (m.kind === 'blink' && s.t >= 0.28 && !s.atk && s.fired) {
      s.atk = { kind: 'heavy', startup: 0, active: 0, recover: 0, reach: 0, dmg: 0, push: 0, hit: true, combo: 0, mod: null, left: 0, next: 0, swung: true, alt: false, fin: 0, extra: null, close: false, air: false, at: 0, slide: 0 };
      s.face = o.x >= s.x ? 1 : -1;
      if (Math.abs(o.x - s.x) < 40 * o.size && Math.abs(o.y - s.y) < 46) {
        const back = o.face === s.face;
        if (this.damage(s, o, dmg * (back ? 1.25 : 1), m.push ?? 90, { heavy: true, special: true, color: '#ffe9ff' }) && back) this.pop(o, 'Por trás!', '#e8c8ff');
      }
    }
    if (m.kind !== 'grab') return;
    if (s.grabT <= 0) {
      if (s.t > 0.08 && s.t < 0.3) s.vx = s.face * 210;
      else s.vx = 0;
      // Hands close on whoever is on the floor within reach, blocking or not.
      const dx = (o.x - s.x) * s.face;
      if (s.t >= 0.18 && s.t < 0.34 && dx > -4 && dx < 32 * s.size + 6 && o.y > FLOOR - 16 && o.inv <= 0 && o.guard <= 0 && o.mode !== 'ko' && this.phase === 'fight') {
        s.grabT = 0.001;
        s.vx = 0;
        o.atk = null;
        o.armorT = 0;
        o.counterT = 0;
        o.grabT = 0;
        this.pop(o, 'Agarrado!', '#ffd23a');
        this.emit('block', s);
      }
      return;
    }
    const dt = Math.max(0, s.t - 0.2 - s.grabT);
    s.grabT += Math.min(0.05, dt || 0.016);
    s.vx = 0;
    if (s.grabT < 0.6) {
      // Lifted over his head.
      const k = Math.min(1, s.grabT / 0.32);
      o.mode = 'stun';
      o.t = 0;
      o.len = 9;
      o.react = REACT.air;
      o.squat = 0;
      o.vx = o.vy = 0;
      o.x = clamp(s.x + s.face * (24 - 22 * k) * s.size, 18, this.w - 18);
      o.y = FLOOR - 62 * s.size * k * k;
      return;
    }
    // Hurled across the arena.
    s.grabT = 0;
    s.t = (skillOf(s)?.time ?? 0.6) - 0.16;
    o.inv = 0;
    o.x = clamp(s.x + s.face * 20 * s.size, 18, this.w - 18);
    this.damage(s, o, dmg, m.push ?? 300, { heavy: true, pow: 3, unblockable: true, special: true, knock: true, color: '#ffd890' });
    if (o.hp > 0) {
      o.vx = s.face * (m.push ?? 300);
      o.vy = -120;
      o.thrownT = 0.5;
    }
    this.shake = 9;
  }

  /** The counter stance read a blow: answer it at once. */
  private counterHit(s: FState, o: FState) {
    const m = specOf(s);
    const own = skillOf(s);
    const glow = own?.glow ?? s.f.special.glow;
    if (own?.style === 'dream') {
      // José was there before the blow: he appears at the foe's back.
      for (let k = 0; k < 18; k++) this.sparks.push({ x: s.x + (rand() - 0.5) * 18, y: s.y - rand() * 70, vx: (rand() - 0.5) * 40, vy: -30 - rand() * 40, life: 0.7, max: 0.7, color: k % 2 ? '#8a9aff' : '#fff4b0', size: 1.5 });
      s.x = clamp(o.x - o.face * 26 * o.size, 18, this.w - 18);
    }
    const pw = (s.superMove ? 1.8 : 1) * (0.85 + s.f.forca * 0.06);
    s.counterT = 0;
    s.t = this.specialTime(s) - 0.25;
    s.face = o.x >= s.x ? 1 : -1;
    // Even an armoured blow is broken by the counter.
    o.armorT = 0;
    this.pop(s, own?.word ?? 'Sabedoria!', '#ffe08a', true);
    this.rings.push({ x: s.x, y: s.y - 40 * s.size, r: 8, grow: 200, life: 0.35, max: 0.35, color: glow });
    this.screenFlash = 0.35;
    this.screenColor = glow;
    this.emit('counter', s);
    this.damage(s, o, 14 * pw * (m.dmg ?? 1), 160, { heavy: true, unblockable: true, special: true, color: glow, onHit: 'stun' });
  }

  /** The stance ran out without a blow to answer: a smaller column of light falls on the foe. */
  private counterMiss(s: FState, o: FState) {
    const own = skillOf(s);
    if (own) {
      // A dream with nothing in it still rests him; the rock just stood there.
      if (own.style === 'dream') {
        s.en = Math.min(100, s.en + 18);
        this.pop(s, 'Energia do sonho', '#c8d0ff');
      }
      return;
    }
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
      if (p.low && p.kind === 'projectile' && p.y >= FLOOR - 4) {
        // Skips along the floor.
        p.y = FLOOR - 4;
        p.vy = -95;
        this.burst(p.x, FLOOR - 3, '#d8c8a8', 5, 0.8);
      }
      if (p.kind === 'wall') {
        // The column puts out what the foe throws and burns again after a moment.
        for (const q of this.shots) if (q.owner !== p.owner && q.life > 0 && q.kind !== 'wall' && Math.abs(q.x - p.x) < 12) {
          q.life = 0;
          this.burst(p.x, q.y, p.glow, 10, 1.4);
          this.pop(p.owner, 'Apagou!', '#ffe0a0');
        }
        if (p.hit && Math.abs(o.x - p.x) > 26 * o.size) p.hit = false;
      }
      if (p.kind === 'projectile' && !p.low && p.grav && p.y >= FLOOR - 2) {
        // Poison splashes on the floor.
        p.life = 0;
        this.burst(p.x, FLOOR - 3, p.color, 8, 1.2);
      }
      const tall = p.kind !== 'projectile' || p.style === 'sound';
      const near = p.low ? Math.abs(o.x - p.x) < 15 * o.size && o.y > FLOOR - 22 : p.kind === 'wall' ? Math.abs(o.x - p.x) < 15 * o.size && o.y > FLOOR - 30 : tall ? Math.abs(o.x - p.x) < (p.style === 'water' ? 20 : 14) * o.size && o.y > FLOOR - (p.style === 'sound' ? 70 : 30) : Math.abs(o.x - p.x) < 14 * o.size && Math.abs(o.y - 44 * o.size - p.y) < 34 * o.size;
      if (near && !p.hit && o.mode !== 'ko' && o.inv <= 0) {
        if (p.through) p.hit = true;
        else p.life = 0;
        // David's stones find the forehead of whoever is busy attacking or in the air.
        const head = p.style === 'stone' && kitOf(p.owner.f.id)?.trait === 'head' && !p.low && (o.mode === 'attack' || o.mode === 'special' || o.y < FLOOR - 12);
        if (head) this.pop(o, 'Na testa!', '#ffffff', true);
        this.damage(p.owner, o, p.dmg * (head ? 1.3 : 1), p.push ?? 110, { ...blowOf(p.style), at: p.kind === 'projectile' ? FLOOR - p.y : undefined, heavy: p.big || p.style === 'spear' || p.style === 'water', color: p.glow, special: true, onHit: head ? 'stun' : p.onHit, pierce: p.pierce, unblockable: p.unblockable, steal: p.steal });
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
        if (free && Math.abs(o.x - b.x) < reach && (!ground || o.y > FLOOR - 20)) {
          if (b.group) this.groups.add(b.group);
          if (b.heal) b.owner.hp = Math.min(b.owner.max, b.owner.hp + b.heal);
          this.damage(b.owner, o, b.dmg, b.push ?? (rain ? 30 : 60), { ...(rain ? { pow: 0, reg: 0 } : ground ? { pow: 2, launch: b.onHit !== 'trip' } : { pow: 2, reg: 2 }), heavy: !rain, color: b.glow, special: true, onHit: b.onHit, pierce: b.pierce, unblockable: b.unblockable, steal: b.steal });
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
  private hold: { k: 'left' | 'right' | 'block'; t: number }[] = [];
  private queue: ('light' | 'heavy')[] = [];
  private react: number;
  private blockP: number;
  private aggr: number;
  private sawCine: unknown = null;
  /** Keeping the energy for the supreme (decided again after each one and now and then). */
  private save = Math.random() < 0.4;
  private readonly parryP: number;
  constructor(
    private me: FState,
    private foe: FState,
    level: number,
  ) {
    this.react = [0.5, 0.4, 0.32, 0.26, 0.2, 0.16][level];
    this.blockP = [0.12, 0.22, 0.32, 0.42, 0.52, 0.62][level];
    this.parryP = [0, 0.04, 0.08, 0.14, 0.2, 0.28][level];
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
    // A supreme is coming: raise the guard in time (or not, depending on the level).
    if (f.cine && f[f.cine.by] === foe && f.cine.res === 'wait') {
      if (this.sawCine !== f.cine) {
        this.sawCine = f.cine;
        if (Math.random() < this.blockP * 0.75) this.hold = [{ k: 'block', t: 0.6 }];
      }
      return inp;
    }
    this.wait -= dt;
    if (this.wait > 0) return inp;
    this.wait = this.react * (0.7 + Math.random() * 0.6);
    if (Math.random() < 0.02) this.save = Math.random() < 0.45;
    const dist = Math.abs(foe.x - me.x);
    const toward: 'left' | 'right' = foe.x > me.x ? 'right' : 'left';
    const away: 'left' | 'right' = toward === 'right' ? 'left' : 'right';
    const range = lightReach(me) * 0.92 + stepIn(lightReach(me), false) * 0.75;
    const threat = (foe.mode === 'attack' || foe.mode === 'special') && dist < Math.max(70 * foe.size, lightReach(foe) + 30);
    // Coming down from a leap over the foe: the foot goes first.
    if (me.y < FLOOR - 8 && me.vy > 0 && dist < 48 && me.mode === 'free' && Math.random() < this.aggr) {
      inp.light = true;
      return inp;
    }
    const incoming = f.shots.some((p) => p.owner === foe && Math.abs(p.x - me.x) < 90 && Math.sign(p.vx) === Math.sign(me.x - p.x));
    // Against what blocking does not stop: jump over the grab and over what runs along the floor.
    const fk = foe.mode === 'special' ? specOf(foe) : null;
    if ((fk?.kind === 'grab' && dist < 60) || f.shots.some((p) => p.owner === foe && p.low && Math.abs(p.x - me.x) < 46)) {
      if (Math.random() < this.blockP) {
        inp.jump = true;
        return inp;
      }
    }
    // Do not feed a counter stance or the iron chest.
    if ((fk?.kind === 'counter' || fk?.kind === 'bulwark') && Math.random() < this.blockP) {
      this.hold.push({ k: away, t: 0.25 });
      return inp;
    }
    if ((threat || incoming) && Math.random() < this.blockP) {
      if (incoming && Math.random() < 0.35) inp.jump = true;
      else {
        // Only now and then on the very instant: a machine that always does it is no fun.
        if (Math.random() > this.parryP) me.parryCd = Math.max(me.parryCd, 0.2);
        this.hold.push({ k: 'block', t: 0.35 + Math.random() * 0.2 });
      }
      return inp;
    }
    // Lying down: nothing to hit; step back or get close for the next exchange.
    if (foe.mode === 'down') {
      if (Math.random() < 0.5) this.hold.push({ k: Math.random() < 0.5 && dist < 60 ? away : toward, t: 0.2 });
      return inp;
    }
    if (me.en >= 20 && (me.en >= 100 || Math.random() < (this.save ? 0.03 : 0.12 + this.aggr * 0.18))) {
      const fits = (k: string) => {
        switch (k) {
          case 'row':
          case 'flash':
            return dist < 115;
          case 'dash':
          case 'dive':
            return dist > 36 && dist < 180;
          case 'grab':
            return dist < 46;
          case 'blink':
            return foe.mode !== 'block' && dist > 50;
          case 'guard':
            return me.hp < me.max * 0.6;
          case 'counter':
          case 'bulwark':
            return threat || (dist < 44 && Math.random() < 0.3);
          case 'sceptre':
            return incoming || dist < 46;
          case 'backshot':
            return dist < 80;
          case 'pillar':
            return dist > 44 && dist < 150;
          default:
            return dist > 58;
        }
      };
      const kit = kitOf(me.f.id);
      const can: Slot[] = [];
      if (me.en >= 100 && kit) {
        // The supreme goes out when the foe is busy, or after a while anyway.
        if (foe.mode === 'attack' || foe.mode === 'hurt' || foe.mode === 'stun' || Math.random() < 0.15) can.push('n');
      }
      else if (me.en >= SPECIAL_COST && fits(movesOf(me.f.id).special.kind)) can.push('n');
      if (kit && me.en >= kit.f.cost && fits(kit.f.kind)) can.push('f');
      if (kit && me.en >= kit.d.cost && fits(kit.d.kind)) can.push('d');
      const slot = can[Math.floor(Math.random() * can.length)];
      if (slot) {
        this.hold = [];
        inp.left = inp.right = inp.block = false;
        inp.special = true;
        if (slot === 'f') inp[toward] = true;
        if (slot === 'd') inp.block = true;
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
      if (Math.random() < this.aggr * 0.6) this.queue = Math.random() < this.aggr * 0.5 ? ['light', 'light', 'heavy'] : Math.random() < 0.5 ? ['light', 'heavy'] : ['light'];
    } else if (r < 0.92) {
      // The strong blow may be shorter than the quick one (staffs, crooks): only when it gets there.
      const strong = touch(me, 2).reach;
      if (dist < strong + stepIn(strong, false)) inp.heavy = true;
      else inp.light = true;
    }
    else this.hold.push({ k: 'block', t: 0.3 });
    return inp;
  }
}
