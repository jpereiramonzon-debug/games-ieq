/**
 * Moves of every fighter: how the light and heavy blows look and behave, the sounds they make,
 * and the special move in detail (what it throws or calls down, how it hits, what it leaves on the
 * opponent). The engine reads the gameplay parts, the animation builder the styles, and the sound
 * player the sound names. Everything about a fighter's personality in combat lives here.
 */
import type { Sfx } from './sfx';
import { ONLINE_MOVES } from './roster';

export type LightStyle = 'jab' | 'thrust' | 'slash' | 'palm' | 'claw';
export type HeavyStyle = 'kick' | 'overhead' | 'uppercut' | 'spin' | 'lunge' | 'sweep' | 'shove';
/**
 * What the heavy blow does besides damage: launch (throws the foe up), lunge (covers ground while
 * winding up), sweep (trips: the foe falls and stays down a moment), armor (cannot be interrupted
 * while winding up), double (two hits), reach (longer), push (sends far), burn (sets on fire).
 */
export type HeavyMod = 'launch' | 'lunge' | 'sweep' | 'armor' | 'double' | 'reach' | 'push' | 'burn';
export type OnHit = 'stun' | 'poison' | 'burn' | 'net' | 'drain' | 'trip';
export type FxStyle =
  | 'light'
  | 'stone'
  | 'rock'
  | 'water'
  | 'fire'
  | 'lion'
  | 'sound'
  | 'torch'
  | 'net'
  | 'grain'
  | 'prayer'
  | 'wisdom'
  | 'whisper'
  | 'shield'
  | 'poison'
  | 'hands'
  | 'seal'
  | 'hail'
  | 'furnace'
  | 'claw'
  | 'spear'
  | 'dark'
  // Heroes' kits (kits.ts).
  | 'serpent'
  | 'pillar'
  | 'surf'
  | 'veil'
  | 'sheaf'
  | 'dream'
  // Everyone's kits (kits-all.ts).
  | 'feather'
  | 'jar'
  | 'word'
  | 'sand'
  | 'gold'
  | 'wind'
  | 'blade'
  | 'spears';

export interface SpecialSpec {
  /**
   * shot: something thrown; wave: a wall that runs along the floor; strike: falls from the sky or
   * bursts from the ground; row: bursts in a row along the floor towards the foe; dive: flies up
   * and dives; dash: a rush; guard: protection and healing; flash: a blinding light around;
   * counter: a stance that answers the next blow. The heroes' kits add: backshot (leaps back and
   * shoots), grab (throws, blocking or not), bulwark (soaks blows and gives them back), pillar (a
   * column that stays in the way), blink (reappears behind the foe), sceptre (returns shots).
   */
  kind: 'shot' | 'wave' | 'strike' | 'row' | 'dive' | 'dash' | 'guard' | 'flash' | 'counter' | 'backshot' | 'grab' | 'bulwark' | 'pillar' | 'blink' | 'sceptre';
  style: FxStyle;
  /** Damage multiplier of each hit (1 = the usual special). */
  dmg?: number;
  /** How many (shots, strikes, bursts); the supreme move uses `superN`. */
  n?: number;
  superN?: number;
  /** Seconds between strikes/bursts. */
  gap?: number;
  /** Shots: speed, initial vertical speed and gravity (arcs), homing, passing through. */
  speed?: number;
  vy?: number;
  grav?: number;
  homing?: boolean;
  through?: boolean;
  /** Runs along the floor: jumping clears it. */
  low?: boolean;
  /** Strikes: from the sky or out of the ground; random spread around the foe; follow the foe until they land. */
  from?: 'sky' | 'ground';
  spread?: number;
  track?: boolean;
  onHit?: OnHit;
  /** Gets through the block (part of the damage). */
  pierce?: boolean;
  unblockable?: boolean;
  push?: number;
  heal?: number;
  /** Guard: seconds of protection; flash/guard: radius of the push or blinding light. */
  guardT?: number;
  radius?: number;
  /** Heals this fraction of the damage done. */
  steal?: number;
  /** Darkens the screen while it lasts. */
  darken?: boolean;
  /** Sounds when it starts and when it hits. */
  cast: Sfx[];
  impact: Sfx[];
}

export interface Moves {
  light: LightStyle;
  heavy: HeavyStyle;
  mod: HeavyMod;
  /** Sound of the blows: fists, blades, staffs or claws. */
  hit: 'punch' | 'blade' | 'staff' | 'claw';
  /** Colour of the motion arc. */
  trail: string;
  special: SpecialSpec;
}

export const MOVES: Record<string, Moves> = {
  // ------------------------------------------------------------------ the good
  jesus: {
    light: 'palm',
    heavy: 'shove',
    mod: 'push',
    hit: 'punch',
    trail: '#fff0a0',
    special: { kind: 'flash', style: 'light', radius: 120, heal: 6, onHit: 'stun', unblockable: true, dmg: 0.5, cast: ['holy'], impact: ['sparkle'] },
  },
  davi: {
    light: 'jab',
    heavy: 'uppercut',
    mod: 'launch',
    hit: 'punch',
    trail: '#ffffff',
    special: { kind: 'shot', style: 'stone', n: 1, superN: 3, speed: 330, vy: -40, grav: 80, dmg: 1, cast: ['sling', 'swing1'], impact: ['thud', 'punch2'] },
  },
  sansao: {
    light: 'jab',
    heavy: 'overhead',
    mod: 'armor',
    hit: 'punch',
    trail: '#ffd23a',
    special: { kind: 'row', style: 'rock', n: 5, superN: 8, gap: 0.07, push: 150, dmg: 0.6, unblockable: true, cast: ['quake'], impact: ['rock', 'heavy1'] },
  },
  moises: {
    light: 'thrust',
    heavy: 'overhead',
    mod: 'reach',
    hit: 'staff',
    trail: '#bfe6ff',
    special: { kind: 'wave', style: 'water', speed: 150, through: true, push: 230, dmg: 1.15, cast: ['water', 'whoosh'], impact: ['water'] },
  },
  elias: {
    light: 'thrust',
    heavy: 'spin',
    mod: 'double',
    hit: 'staff',
    trail: '#ff8a2a',
    special: { kind: 'strike', style: 'fire', from: 'sky', n: 1, superN: 3, gap: 0.18, spread: 36, onHit: 'burn', dmg: 0.9, cast: ['fire'], impact: ['flame', 'boom'] },
  },
  daniel: {
    light: 'palm',
    heavy: 'sweep',
    mod: 'sweep',
    hit: 'punch',
    trail: '#f0d060',
    special: { kind: 'guard', style: 'lion', guardT: 1.6, heal: 5, radius: 88, push: 180, dmg: 0.3, cast: ['lion'], impact: ['heavy1'] },
  },
  josue: {
    light: 'thrust',
    heavy: 'lunge',
    mod: 'lunge',
    hit: 'blade',
    trail: '#ffe8a0',
    special: { kind: 'shot', style: 'sound', n: 3, superN: 5, speed: 200, through: true, pierce: true, push: 120, dmg: 0.62, cast: ['trumpet'], impact: ['thud'] },
  },
  gideao: {
    light: 'slash',
    heavy: 'overhead',
    mod: 'burn',
    hit: 'staff',
    trail: '#ffb040',
    special: { kind: 'row', style: 'torch', n: 3, superN: 5, gap: 0.09, onHit: 'stun', dmg: 0.9, cast: ['rock', 'trumpet'], impact: ['flame'] },
  },
  gabriel: {
    light: 'thrust',
    heavy: 'spin',
    mod: 'double',
    hit: 'blade',
    trail: '#ffffff',
    special: { kind: 'dive', style: 'light', pierce: true, push: 180, dmg: 1.05, cast: ['dash', 'holy'], impact: ['heavy2', 'sparkle'] },
  },
  pedro: {
    light: 'slash',
    heavy: 'overhead',
    mod: 'launch',
    hit: 'staff',
    trail: '#c8e8ff',
    special: { kind: 'shot', style: 'net', n: 1, superN: 1, speed: 175, onHit: 'net', dmg: 0.75, cast: ['swing2', 'whoosh'], impact: ['splat'] },
  },
  jose: {
    light: 'thrust',
    heavy: 'sweep',
    mod: 'sweep',
    hit: 'staff',
    trail: '#ffe08a',
    special: { kind: 'strike', style: 'grain', from: 'sky', n: 7, superN: 12, gap: 0.06, spread: 55, heal: 8, dmg: 0.26, cast: ['sparkle', 'magic'], impact: ['thud'] },
  },
  ester: {
    light: 'palm',
    heavy: 'kick',
    mod: 'launch',
    hit: 'punch',
    trail: '#e8d0ff',
    special: { kind: 'guard', style: 'prayer', guardT: 1.9, heal: 13, cast: ['heal'], impact: [] },
  },
  salomao: {
    light: 'slash',
    heavy: 'uppercut',
    mod: 'launch',
    hit: 'staff',
    trail: '#ffe08a',
    special: { kind: 'counter', style: 'wisdom', guardT: 0.9, dmg: 1.25, onHit: 'stun', cast: ['shield'], impact: ['holy', 'heavy1'] },
  },

  // ------------------------------------------------------------------ the evil
  tentador: {
    light: 'claw',
    heavy: 'lunge',
    mod: 'lunge',
    hit: 'claw',
    trail: '#ff6a6a',
    special: { kind: 'shot', style: 'whisper', n: 1, superN: 2, speed: 125, homing: true, onHit: 'drain', dmg: 0.8, cast: ['dark'], impact: ['shout'] },
  },
  filisteu: {
    light: 'thrust',
    heavy: 'shove',
    mod: 'armor',
    hit: 'blade',
    trail: '#ffb0a0',
    special: { kind: 'dash', style: 'shield', push: 200, dmg: 1, pierce: true, cast: ['whoosh'], impact: ['block1', 'heavy1'] },
  },
  serpentina: {
    light: 'claw',
    heavy: 'sweep',
    mod: 'sweep',
    hit: 'claw',
    trail: '#b8ff6a',
    special: { kind: 'shot', style: 'poison', n: 1, superN: 3, speed: 165, vy: -140, grav: 300, onHit: 'poison', dmg: 0.6, cast: ['splat'], impact: ['splat'] },
  },
  jezabel: {
    light: 'slash',
    heavy: 'spin',
    mod: 'double',
    hit: 'staff',
    trail: '#d080ff',
    special: { kind: 'strike', style: 'hands', from: 'ground', n: 1, superN: 3, gap: 0.3, track: true, onHit: 'stun', dmg: 0.9, cast: ['dark2'], impact: ['dark'] },
  },
  herodes: {
    light: 'slash',
    heavy: 'overhead',
    mod: 'armor',
    hit: 'staff',
    trail: '#ff8080',
    special: { kind: 'strike', style: 'seal', from: 'sky', n: 3, superN: 5, gap: 0.28, track: true, dmg: 0.5, cast: ['boom'], impact: ['heavy3'] },
  },
  farao: {
    light: 'slash',
    heavy: 'shove',
    mod: 'push',
    hit: 'staff',
    trail: '#c8e8ff',
    special: { kind: 'strike', style: 'hail', from: 'sky', n: 9, superN: 14, gap: 0.05, spread: 70, dmg: 0.28, cast: ['ice', 'freeze'], impact: ['thud'] },
  },
  nabuco: {
    light: 'slash',
    heavy: 'overhead',
    mod: 'burn',
    hit: 'staff',
    trail: '#ff8a2a',
    special: { kind: 'wave', style: 'furnace', speed: 140, onHit: 'burn', dmg: 0.85, cast: ['flame'], impact: ['fire'] },
  },
  vorag: {
    light: 'claw',
    heavy: 'overhead',
    mod: 'armor',
    hit: 'claw',
    trail: '#9af05a',
    special: { kind: 'strike', style: 'claw', from: 'ground', n: 1, superN: 2, gap: 0.3, track: true, push: 160, dmg: 1.15, cast: ['roar'], impact: ['rock', 'heavy1'] },
  },
  golias: {
    light: 'thrust',
    heavy: 'overhead',
    mod: 'reach',
    hit: 'blade',
    trail: '#e0e0e8',
    special: { kind: 'shot', style: 'spear', n: 1, superN: 1, speed: 260, pierce: true, push: 140, dmg: 1.2, cast: ['whoosh'], impact: ['heavy3', 'clash'] },
  },
  malakor: {
    light: 'claw',
    heavy: 'spin',
    mod: 'double',
    hit: 'claw',
    trail: '#c070ff',
    special: { kind: 'strike', style: 'dark', from: 'sky', n: 3, superN: 5, gap: 0.12, spread: 50, steal: 0.5, darken: true, dmg: 0.8, cast: ['shout', 'super'], impact: ['dark', 'boom'] },
  },
};

// The online fighters keep their moves in roster.ts.
Object.assign(MOVES, ONLINE_MOVES);

const FALLBACK: Moves = MOVES.davi;
export const movesOf = (id: string) => MOVES[id] ?? FALLBACK;
