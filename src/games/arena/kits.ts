/**
 * How each fighter fights: two techniques besides the special
 * (towards the foe + Especial, away or Defesa + Especial), two combo finishers (the third blow of a
 * string, light or heavy), a trait that rewards their style, and a supreme with its own scene.
 * The first six heroes are here, everyone else in kits-all.ts. The engine reads the numbers, the drawing the styles.
 */
import type { Sfx } from './sfx';
import { movesOf, type HeavyMod, type SpecialSpec } from './moves';
import { fin, skill } from './kit-parts';
import { MORE_CINE, MORE_KITS } from './kits-all';

/** n: neutral special; f: towards; d: defensive; u: supreme. */
export type Slot = 'n' | 'f' | 'd' | 'u';

export interface Skill extends SpecialSpec {
  name: string;
  /** What it does and how the other side answers it (shown before the fight and in the pause). */
  hint: string;
  cost: number;
  /** Seconds the fighter stays busy, and when the move comes out. */
  time: number;
  at: number;
  color: string;
  glow: string;
  /** Text over the head when a counter stance reads a blow. */
  word?: string;
}

export interface Finisher {
  reach: number;
  dmg: number;
  push: number;
  startup: number;
  active: number;
  recover: number;
  mod: HeavyMod | null;
  hits: number;
  /** quake: shakes the floor around; splash: a geyser under the foe; wall: extra damage against the edge; reflect: sends shots back. */
  extra?: 'quake' | 'splash' | 'wall' | 'reflect';
}

export interface Kit {
  /** One line about how to fight with this hero. */
  style: string;
  f: Skill;
  d: Skill;
  /** The scene plays `cast` when it starts, `tick` on each blow and `end` on the last. */
  u: { name: string; hint: string; color: string; glow: string; cast: Sfx[]; tick: Sfx[]; end: Sfx[] };
  /** Third blow of a string: light and heavy. */
  fin1: Finisher;
  fin2: Finisher;
  /** head: stones hurt more a foe who is attacking or in the air; fury: stronger with little life; tide: the staff reaches further and pushes; flow: quick light blows; back: hits from behind; foresee: blocking fills the bar.
   * mercy: finishers give a little life back; ember / venom: finishers burn or poison; iron: feels blows less; breaker: finishers break the guard; thirst: finishers steal life; swift: quicker on the feet. */
  trait: 'head' | 'fury' | 'tide' | 'flow' | 'back' | 'foresee' | 'mercy' | 'ember' | 'venom' | 'iron' | 'breaker' | 'thirst' | 'swift';
}

export const KITS: Record<string, Kit> = {
  davi: {
    style: 'Fique longe, castigue com a funda e entre só quando ele errar.',
    f: skill({ name: 'Pedra do Ribeiro', hint: 'Pedra rasteira que quica no chão e derruba. O rival precisa pular.', kind: 'shot', style: 'stone', low: true, speed: 250, dmg: 0.75, onHit: 'trip', push: 40, color: '#c8c0b0', glow: '#ffffff', cast: ['sling', 'swing2'], impact: ['thud'] }),
    d: skill({ name: 'Salto do Pastor', hint: 'Pula para trás e atira do alto. Quem corre atrás leva a pedra.', cost: 25, kind: 'backshot', style: 'stone', speed: 300, dmg: 0.75, time: 0.62, at: 0.26, color: '#c8c0b0', glow: '#ffffff', cast: ['dodge', 'sling'], impact: ['thud', 'punch2'] }),
    u: { name: 'A Queda do Gigante', hint: 'A funda gira, o gigante se levanta e cai com uma só pedra.', color: '#ffe9b0', glow: '#ffffff', cast: ['sling', 'super'], tick: ['sling', 'thud'], end: ['boom', 'heavy2'] },
    fin1: fin({ reach: 52, dmg: 10, push: 150 }),
    fin2: fin({ reach: 40, dmg: 13, mod: 'launch', recover: 0.3 }),
    trait: 'head',
  },
  sansao: {
    style: 'Aguente a pancada, chegue perto e agarre quem só se defende.',
    f: skill({ name: 'Agarrão do Leão', hint: 'Agarra até quem está defendendo e arremessa. Escape pulando ou com esquiva.', kind: 'grab', style: 'rock', dmg: 0.95, time: 0.62, at: 0.2, push: 300, unblockable: true, color: '#d8a060', glow: '#ffd23a', cast: ['shout'], impact: ['heavy1', 'quake'] }),
    d: skill({ name: 'Peito de Ferro', hint: 'Recebe os golpes sem cair, guarda a força e devolve num rugido. Espere ele terminar.', cost: 25, kind: 'bulwark', style: 'rock', dmg: 0.4, time: 1.15, at: 0.85, radius: 62, push: 230, color: '#ffb040', glow: '#ffe08a', cast: ['growl'], impact: ['roar', 'quake'] }),
    u: { name: 'As Colunas do Templo', hint: 'Empurra as duas colunas e o templo inteiro vem abaixo.', color: '#e8c890', glow: '#ffd890', cast: ['shout', 'super'], tick: ['rock', 'quake'], end: ['boom', 'quake'] },
    fin1: fin({ reach: 40, dmg: 12, startup: 0.23, recover: 0.32, mod: 'sweep', extra: 'quake' }),
    fin2: fin({ reach: 38, dmg: 12, push: 330, startup: 0.2, recover: 0.32, mod: 'lunge', extra: 'wall' }),
    trait: 'fury',
  },
  moises: {
    style: 'Mande no espaço: a coluna fecha o caminho, a serpente e o mar empurram.',
    f: skill({ name: 'A Vara e a Serpente', hint: 'A vara vira serpente e corre pelo chão com veneno. Pule por cima.', kind: 'wave', style: 'serpent', low: true, speed: 125, dmg: 0.65, onHit: 'poison', push: 40, color: '#8a9a4a', glow: '#d8f08a', cast: ['spell', 'whoosh'], impact: ['splat'] }),
    d: skill({ name: 'Coluna de Fogo', hint: 'Uma coluna de fogo fica no caminho, apaga tiros e queima quem encosta. Dá para pular.', kind: 'pillar', style: 'pillar', dmg: 0.65, onHit: 'burn', push: 190, time: 0.55, color: '#ff8a2a', glow: '#ffe0a0', cast: ['fire', 'holy'], impact: ['flame'] }),
    u: { name: 'A Abertura do Mar', hint: 'O mar se abre em duas muralhas e se fecha sobre o inimigo.', color: '#3a8ae0', glow: '#d8f4ff', cast: ['holy', 'super'], tick: ['water', 'whoosh'], end: ['water', 'boom'] },
    fin1: fin({ reach: 56, dmg: 14, startup: 0.17, push: 170 }),
    fin2: fin({ reach: 52, dmg: 13, startup: 0.17, mod: 'launch', extra: 'splash' }),
    trait: 'tide',
  },
  pedro: {
    style: 'Não pare de bater. Provoque um golpe e responda firme na rocha.',
    f: skill({ name: 'Sobre as Águas', hint: 'Corre sobre a onda com o ombro na frente. Se ele defender, fica aberto.', kind: 'dash', style: 'surf', speed: 340, dmg: 1, push: 210, time: 0.6, color: '#4a9ae0', glow: '#d8f4ff', cast: ['water', 'dash'], impact: ['heavy2', 'water'] }),
    d: skill({ name: 'Firme na Rocha', hint: 'Finca os pés: o próximo golpe volta em dobro. Agarrões e magias de longe passam.', cost: 20, kind: 'counter', style: 'rock', guardT: 0.55, dmg: 1.05, time: 0.8, color: '#a89a8a', glow: '#ffe0b0', word: 'Firme na rocha!', cast: ['rock'], impact: ['heavy1', 'rock'] }),
    u: { name: 'A Pesca Maravilhosa', hint: 'A rede cai do alto, enche até quase rasgar e volta cheia com o inimigo dentro.', color: '#4a9ae0', glow: '#ffffff', cast: ['water', 'super'], tick: ['splat', 'water'], end: ['water', 'heavy3'] },
    fin1: fin({ reach: 46, dmg: 12, mod: 'launch', startup: 0.15 }),
    fin2: fin({ reach: 44, dmg: 5.5, hits: 3, active: 0.28, push: 60, mod: 'lunge', startup: 0.15 }),
    trait: 'flow',
  },
  ester: {
    style: 'Posição é tudo: apareça nas costas dele e devolva o que ele atirar.',
    f: skill({ name: 'Passo da Rainha', hint: 'Some e reaparece atrás do rival com um golpe preciso. Vire-se e defenda a tempo.', kind: 'blink', style: 'veil', dmg: 0.7, time: 0.56, at: 0.18, push: 90, color: '#c8a0ff', glow: '#fff0c0', cast: ['dash', 'sparkle'], impact: ['punch1', 'sparkle'] }),
    d: skill({ name: 'Cetro Estendido', hint: 'A palma aberta devolve tiros e afasta quem está perto. Espere e ataque depois.', cost: 25, kind: 'sceptre', style: 'veil', dmg: 0.4, time: 0.8, at: 0.16, radius: 48, push: 240, heal: 4, color: '#ffd86a', glow: '#fff4c8', cast: ['shield'], impact: ['holy'] }),
    u: { name: 'Para Este Tempo', hint: 'O tempo para. A rainha se levanta e o decreto do rei cai de uma vez.', color: '#b070ff', glow: '#ffe9a0', cast: ['sparkle', 'super'], tick: ['blade1', 'sparkle'], end: ['holy', 'boom'] },
    fin1: fin({ reach: 38, dmg: 6.5, hits: 2, active: 0.22, push: 110, startup: 0.13 }),
    fin2: fin({ reach: 42, dmg: 12, mod: 'launch', startup: 0.15 }),
    trait: 'back',
  },
  jose: {
    style: 'Leia o rival: defenda, espere o golpe que já viu no sonho e responda.',
    f: skill({ name: 'Feixes que se Curvam', hint: 'Feixes brotam em fila e derrubam quem está no chão. Pule na hora certa.', kind: 'row', style: 'sheaf', n: 5, superN: 5, gap: 0.09, dmg: 0.7, onHit: 'trip', push: 60, color: '#e8b830', glow: '#fff4b0', cast: ['magic', 'whoosh'], impact: ['thud', 'sparkle'] }),
    d: skill({ name: 'Sonho Revelado', hint: 'De olhos fechados, ele prevê o golpe e aparece nas costas. Sem golpe, recupera energia.', cost: 25, kind: 'counter', style: 'dream', guardT: 0.75, dmg: 0.95, time: 0.95, color: '#8a9aff', glow: '#fff4b0', word: 'Já sonhei com isso!', cast: ['magic'], impact: ['spell', 'heavy2'] }),
    u: { name: 'Sol, Lua e Onze Estrelas', hint: 'A noite do sonho desce: onze estrelas, a lua e o sol se curvam sobre o inimigo.', color: '#6a7aff', glow: '#fff4b0', cast: ['magic', 'super'], tick: ['sparkle', 'spell'], end: ['holy', 'boom'] },
    fin1: fin({ reach: 50, dmg: 13, startup: 0.18 }),
    fin2: fin({ reach: 40, dmg: 12, active: 0.16, push: 240, extra: 'reflect' }),
    trait: 'foresee',
  },
};

Object.assign(KITS, MORE_KITS);

export const kitOf = (id: string): Kit | null => KITS[id] ?? null;

/** The details of the move a fighter is doing (or did last). */
export function specOf(s: { f: { id: string }; skill: Slot }): SpecialSpec {
  const k = kitOf(s.f.id);
  return (s.skill === 'f' && k?.f) || (s.skill === 'd' && k?.d) || movesOf(s.f.id).special;
}
export const skillOf = (s: { f: { id: string }; skill: Slot }): Skill | null => {
  const k = kitOf(s.f.id);
  return (s.skill === 'f' && k?.f) || (s.skill === 'd' && k?.d) || null;
};

// ------------------------------------------------------------------ supremes

/** Seconds of a supreme: the world holds its breath, then the foe can still block or dodge until `WIND`. */
export const CINE_FREEZE = 0.55;
export const CINE_WIND = 0.95;
/** When each scene strikes (seconds after WIND; the last one is the final blow) and how long it lasts. */
export const CINE: Record<string, { ticks: number[]; dur: number }> = {
  davi: { ticks: [0.55, 1.35], dur: 1.75 },
  sansao: { ticks: [0.45, 0.8, 1.15, 1.5], dur: 1.95 },
  moises: { ticks: [0.9, 1.2, 1.55], dur: 2.0 },
  pedro: { ticks: [0.35, 0.75, 1.0, 1.55], dur: 1.95 },
  ester: { ticks: [0.35, 0.5, 0.65, 0.8, 0.95, 1.5], dur: 1.9 },
  jose: { ticks: [0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 1.55], dur: 1.95 },
};
Object.assign(CINE, MORE_CINE);

/**
 * Fine balance, measured by playing thousands of fights between equal machines: above 1 hits a
 * little harder and feels blows a little less. Bosses stay above everyone on purpose.
 */
const TUNE: Record<string, number> = {
  lutador: 1.218,
  pastora: 1.160,
  gabriel: 0.661,
  nabuco: 0.868,
  atiradora: 1.649,
  capitao: 0.906,
  daniel: 1.327,
  davi: 1.396,
  elias: 0.726,
  ester: 1.712,
  farao: 0.958,
  filisteu: 0.549,
  gideao: 0.996,
  gigante: 0.582,
  golias: 0.605,
  guerreira: 0.688,
  guerreiro: 0.640,
  herodes: 1.005,
  jesus: 1.612,
  jezabel: 1.302,
  jose: 1.097,
  josue: 0.688,
  lanceiro: 0.674,
  lutadora: 1.690,
  malakor: 1.387,
  moises: 0.718,
  pedro: 0.903,
  pescador: 0.992,
  princesa: 1.692,
  principe: 0.949,
  rainha: 1.076,
  rei: 0.849,
  sacerdote: 1.198,
  salomao: 1.016,
  sansao: 1.162,
  serpentina: 1.837,
  tentador: 1.342,
  trombeteiro: 1.551,
  vorag: 1.343,
};
export const tuneOf = (id: string) => TUNE[id] ?? 1;
