/**
 * Fighters of the online mode only: generic people of Bible times with plain names (no biblical
 * characters), six women and ten men, each with powers of their own. Online anyone fights anyone,
 * so they belong to no side. Their looks, blows and special move live here too, next to each other.
 */
import type { Fighter } from './fighters';
import type { FighterArt } from './px/specs';
import type { Moves } from './moves';

const GOLD = '#e8b830';
const LEATHER = '#6a4424';
const SANDAL = '#8a5a30';

interface Entry {
  f: Omit<Fighter, 'side'>;
  art: FighterArt;
  moves: Moves;
}

const E: Entry[] = [
  // ------------------------------------------------------------------ women
  {
    f: {
      id: 'rainha',
      name: 'Rainha',
      title: 'A coroa de ouro',
      forca: 3,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Decreto Real', kind: 'beam', color: '#ffe08a', glow: '#ffffff' },
      ability: 'Ordena e colunas de luz caem, uma atrás da outra, sobre o adversário.',
      bio: 'Governa do alto da cidade e luta com o cetro na mão.',
      stage: 'jerusalem',
    },
    art: {
      power: 'raise',
      fig: { fem: true, build: 'slim', skin: '#d8a070', hair: '#2a1a10', hairStyle: 'flow', top: '#f2e8d0', sleeve: 'long', skirt: 'robe', skirtColor: '#2a4a9a', legs: '#d8a070', feet: GOLD, belt: GOLD, cape: '#8a1e3a', trim: GOLD, head: { kind: 'crown', color: GOLD, accent: '#3a8ad8' }, weapon: { kind: 'scepter', color: GOLD, accent: '#ffffff' } },
    },
    moves: {
      light: 'slash',
      heavy: 'spin',
      mod: 'double',
      hit: 'staff',
      trail: '#ffe08a',
      special: { kind: 'strike', style: 'light', from: 'sky', n: 2, superN: 4, gap: 0.22, track: true, dmg: 0.9, cast: ['holy'], impact: ['heavy2', 'sparkle'] },
    },
  },
  {
    f: {
      id: 'princesa',
      name: 'Princesa',
      title: 'Luz do palácio',
      forca: 2,
      velocidade: 4,
      resistencia: 3,
      special: { name: 'Clarão', kind: 'flash', color: '#fff0a0', glow: '#ffffff' },
      ability: 'Um clarão deixa quem está perto tonto e devolve um pouco da vida dela.',
      bio: 'Aprendeu a lutar com os guardas do palácio.',
      stage: 'egito',
    },
    art: {
      power: 'flash',
      fig: { fem: true, build: 'slim', skin: '#e2a272', hair: '#5a3418', hairStyle: 'long', top: '#e8dcc0', sleeve: 'long', skirt: 'robe', skirtColor: '#c84a7a', legs: '#e2a272', feet: GOLD, belt: GOLD, sash: '#c84a7a', mantle: '#f4e8ff', head: { kind: 'tiara', color: GOLD, accent: '#e03a5a' } },
    },
    moves: {
      light: 'palm',
      heavy: 'kick',
      mod: 'launch',
      hit: 'punch',
      trail: '#fff0a0',
      special: { kind: 'flash', style: 'light', radius: 125, heal: 8, onHit: 'stun', unblockable: true, dmg: 0.55, cast: ['holy'], impact: ['sparkle'] },
    },
  },
  {
    f: {
      id: 'guerreira',
      name: 'Guerreira',
      title: 'Espada e escudo',
      forca: 4,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Muralha de Bronze', kind: 'dash', color: '#e8b830', glow: '#fff2a0' },
      ability: 'Avança com o escudo de bronze e não para, mesmo apanhando.',
      bio: 'Treinada para guardar os portões da cidade.',
      stage: 'ela',
    },
    art: {
      power: 'dash',
      fig: { fem: true, skin: '#c88a5a', hair: '#3a2214', hairStyle: 'long', top: '#a83a2a', sleeve: 'short', skirt: 'tunic', armor: '#b08a40', legs: '#c88a5a', feet: LEATHER, belt: LEATHER, bracers: '#b08a40', head: { kind: 'helmet', color: '#c89a40', accent: '#a83a2a' }, weapon: { kind: 'sword', color: '#d8d8e0', accent: GOLD }, shield: { color: '#b08a40', accent: '#a83a2a' } },
    },
    moves: {
      light: 'slash',
      heavy: 'shove',
      mod: 'armor',
      hit: 'blade',
      trail: '#fff2a0',
      special: { kind: 'dash', style: 'shield', push: 210, dmg: 1, pierce: true, cast: ['whoosh'], impact: ['block1', 'heavy1'] },
    },
  },
  {
    f: {
      id: 'lutadora',
      name: 'Lutadora',
      title: 'Punhos ligeiros',
      forca: 3,
      velocidade: 5,
      resistencia: 2,
      special: { name: 'Salto da Águia', kind: 'dash', color: '#ff9a3a', glow: '#ffe0a0' },
      ability: 'Salta alto e cai sobre o adversário como uma águia.',
      bio: 'Ninguém na cidade é mais rápida do que ela.',
      stage: 'deserto',
    },
    art: {
      power: 'dash',
      fig: { fem: true, build: 'slim', skin: '#e2a272', hair: '#8a3a1a', hairStyle: 'long', top: '#2a8a7a', sleeve: 'none', skirt: 'tunic', skirtColor: '#1e5a50', legs: '#c8885a', feet: LEATHER, belt: '#e8b830', bracers: '#8a5a30', head: { kind: 'band', color: '#ff9a3a' } },
    },
    moves: {
      light: 'jab',
      heavy: 'kick',
      mod: 'double',
      hit: 'punch',
      trail: '#ffe0a0',
      special: { kind: 'dive', style: 'light', pierce: true, push: 180, dmg: 1.0, cast: ['dash', 'whoosh'], impact: ['heavy2', 'punch1'] },
    },
  },
  {
    f: {
      id: 'pastora',
      name: 'Pastora',
      title: 'Tempo de colheita',
      forca: 3,
      velocidade: 4,
      resistencia: 3,
      special: { name: 'Feixes Dourados', kind: 'beam', color: '#e8b830', glow: '#fff4b0' },
      ability: 'Feixes de trigo caem sobre o adversário; cada um que acerta devolve vida a ela.',
      bio: 'Cuida do rebanho e trabalha no campo do nascer ao pôr do sol.',
      stage: 'ela',
    },
    art: {
      power: 'pray',
      fig: { fem: true, skin: '#e2a272', hair: '#a84a1c', hairStyle: 'wavy', top: '#e8d8a0', sleeve: 'short', skirt: 'robe', skirtColor: '#8a6a3a', legs: '#e2a272', feet: SANDAL, belt: '#6a8a3a', sash: '#6a8a3a', head: { kind: 'band', color: '#e8b830' }, weapon: { kind: 'crook', color: '#8a6a30' } },
    },
    moves: {
      light: 'slash',
      heavy: 'sweep',
      mod: 'sweep',
      hit: 'staff',
      trail: '#ffe08a',
      special: { kind: 'strike', style: 'grain', from: 'sky', n: 7, superN: 12, gap: 0.06, spread: 55, heal: 9, dmg: 0.27, cast: ['sparkle', 'magic'], impact: ['thud'] },
    },
  },
  {
    f: {
      id: 'atiradora',
      name: 'Atiradora',
      title: 'Não erra nem por um fio',
      forca: 3,
      velocidade: 5,
      resistencia: 2,
      special: { name: 'Chuva de Pedras', kind: 'projectile', color: '#c8c0b0', glow: '#ffffff' },
      ability: 'Atira duas pedras de uma vez; no golpe supremo, quatro.',
      bio: 'Com a funda na mão esquerda acerta qualquer alvo.',
      stage: 'deserto',
    },
    art: {
      power: 'sling',
      fig: { fem: true, build: 'slim', skin: '#c88a5a', hair: '#1e140c', hairStyle: 'curly', top: '#5a7a3a', sleeve: 'short', skirt: 'tunic', legs: '#c88a5a', feet: LEATHER, belt: LEATHER, bracers: '#7a5030', head: { kind: 'band', color: '#d8382a' }, weapon: { kind: 'sling', color: '#5a3a1e', accent: '#8a6a3a' } },
    },
    moves: {
      light: 'jab',
      heavy: 'uppercut',
      mod: 'launch',
      hit: 'punch',
      trail: '#ffffff',
      special: { kind: 'shot', style: 'stone', n: 2, superN: 4, speed: 320, vy: -30, grav: 70, dmg: 0.95, cast: ['sling', 'swing1'], impact: ['thud', 'punch2'] },
    },
  },

  // ------------------------------------------------------------------ men
  {
    f: {
      id: 'rei',
      name: 'Rei',
      title: 'Selo do trono',
      forca: 4,
      velocidade: 2,
      resistencia: 5,
      special: { name: 'Ordem do Rei', kind: 'beam', color: '#d8303a', glow: '#ffc0c0' },
      ability: 'Os selos do rei caem um atrás do outro em cima do adversário.',
      bio: 'Senta no trono, mas não foge de uma luta.',
      stage: 'jerusalem',
    },
    art: {
      power: 'raise',
      fig: { build: 'strong', skin: '#d8a070', hair: '#5a3418', hairStyle: 'wavy', beard: 'long', top: '#5a2a6a', sleeve: 'long', skirt: 'robe', legs: '#d8a070', feet: GOLD, belt: GOLD, cape: '#a8321f', trim: GOLD, head: { kind: 'crown', color: GOLD, accent: '#d83a4a' }, weapon: { kind: 'scepter', color: GOLD, accent: '#d83a4a' } },
    },
    moves: {
      light: 'slash',
      heavy: 'overhead',
      mod: 'armor',
      hit: 'staff',
      trail: '#ff9090',
      special: { kind: 'strike', style: 'seal', from: 'sky', n: 3, superN: 5, gap: 0.28, track: true, dmg: 0.6, cast: ['boom'], impact: ['heavy3'] },
    },
  },
  {
    f: {
      id: 'principe',
      name: 'Príncipe',
      title: 'Olhar atento',
      forca: 3,
      velocidade: 4,
      resistencia: 3,
      special: { name: 'Contragolpe', kind: 'beam', color: '#ffe08a', glow: '#ffffff' },
      ability: 'Fica em guarda: se for atacado, responde na hora com um contragolpe.',
      bio: 'Estuda cada golpe do adversário antes de agir.',
      stage: 'babilonia',
    },
    art: {
      power: 'raise',
      fig: { skin: '#c8885a', hair: '#3a2214', hairStyle: 'wavy', top: '#f2eee2', sleeve: 'long', skirt: 'tunic', skirtColor: '#1e7a5a', legs: '#c8885a', feet: GOLD, belt: GOLD, sash: '#1e7a5a', cape: '#1e7a5a', trim: GOLD, head: { kind: 'band', color: GOLD }, weapon: { kind: 'sword', color: '#d8d8e0', accent: GOLD } },
    },
    moves: {
      light: 'slash',
      heavy: 'uppercut',
      mod: 'launch',
      hit: 'blade',
      trail: '#ffe08a',
      special: { kind: 'counter', style: 'wisdom', guardT: 0.9, dmg: 1.25, onHit: 'stun', cast: ['shield'], impact: ['holy', 'heavy1'] },
    },
  },
  {
    f: {
      id: 'guerreiro',
      name: 'Guerreiro',
      title: 'Lâmina de fogo',
      forca: 4,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Lâmina Ardente', kind: 'wave', color: '#ff6a1a', glow: '#ffe080' },
      ability: 'Crava a espada no chão e uma onda de fogo corre até o adversário.',
      bio: 'Veterano de muitas batalhas, nunca larga a espada.',
      stage: 'ela',
    },
    art: {
      power: 'slam',
      fig: { build: 'strong', skin: '#c88a5a', hair: '#3a2214', hairStyle: 'short', beard: 'short', top: '#7a2a1a', sleeve: 'short', skirt: 'tunic', armor: '#9a7a3a', legs: '#c88a5a', feet: LEATHER, belt: LEATHER, bracers: '#9a7a3a', head: { kind: 'helmet', color: '#b88a3a', accent: '#ff6a1a' }, weapon: { kind: 'sword', color: '#d8d8e0', accent: GOLD } },
    },
    moves: {
      light: 'slash',
      heavy: 'overhead',
      mod: 'burn',
      hit: 'blade',
      trail: '#ff8a2a',
      special: { kind: 'wave', style: 'furnace', speed: 150, onHit: 'burn', dmg: 0.9, cast: ['flame', 'blade1'], impact: ['fire'] },
    },
  },
  {
    f: {
      id: 'lutador',
      name: 'Lutador',
      title: 'Punhos de pedra',
      forca: 5,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Investida', kind: 'dash', color: '#ffd23a', glow: '#fff2a0' },
      ability: 'Avança como um touro e atravessa a defesa do adversário.',
      bio: 'Luta sem armas e nunca recua.',
      stage: 'deserto',
    },
    art: {
      power: 'dash',
      fig: { build: 'strong', skin: '#b87a4a', hair: '#1a120a', hairStyle: 'bald', beard: 'short', top: '#b87a4a', sleeve: 'none', skirt: 'tunic', skirtColor: '#8a3a2a', legs: '#b87a4a', feet: LEATHER, belt: '#e8b830', bracers: '#6a4424' },
    },
    moves: {
      light: 'jab',
      heavy: 'shove',
      mod: 'push',
      hit: 'punch',
      trail: '#ffd23a',
      special: { kind: 'dash', style: 'light', push: 220, dmg: 1.05, pierce: true, cast: ['whoosh', 'growl'], impact: ['heavy1', 'thud'] },
    },
  },
  {
    f: {
      id: 'capitao',
      name: 'Capitão',
      title: 'Cem soldados',
      forca: 4,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Lança Certeira', kind: 'projectile', color: '#a8a8b8', glow: '#ffffff' },
      ability: 'Arremessa a lança, que atravessa até a defesa.',
      bio: 'Comanda a guarnição da fortaleza.',
      stage: 'jerusalem',
    },
    art: {
      power: 'throw',
      fig: { skin: '#e2a272', hair: '#3a2214', hairStyle: 'short', top: '#a8321f', sleeve: 'short', skirt: 'tunic', armor: '#b8b8c8', legs: '#e2a272', feet: LEATHER, belt: LEATHER, bracers: '#b8b8c8', cape: '#a8321f', head: { kind: 'plumes', color: '#b8b8c8', accent: '#d83a3a' }, weapon: { kind: 'sword', color: '#d8d8e0', accent: GOLD }, shield: { color: '#a8321f', accent: GOLD } },
    },
    moves: {
      light: 'thrust',
      heavy: 'lunge',
      mod: 'lunge',
      hit: 'blade',
      trail: '#e0e0e8',
      special: { kind: 'shot', style: 'spear', n: 1, superN: 2, speed: 280, pierce: true, push: 140, dmg: 1.05, cast: ['whoosh'], impact: ['heavy3', 'clash'] },
    },
  },
  {
    f: {
      id: 'lanceiro',
      name: 'Lanceiro',
      title: 'A ponta da tropa',
      forca: 4,
      velocidade: 4,
      resistencia: 3,
      special: { name: 'Lanças de Fogo', kind: 'beam', color: '#ff8a2a', glow: '#fff0a0' },
      ability: 'Chama as lanças de fogo da tropa, que caem sobre o adversário e o deixam em chamas.',
      bio: 'Vai sempre na frente quando o exército avança.',
      stage: 'carmelo',
    },
    art: {
      power: 'throw',
      fig: { skin: '#d49a68', hair: '#2a1a10', hairStyle: 'short', beard: 'short', top: '#3a5a7a', sleeve: 'short', skirt: 'tunic', skirtColor: '#2e4a64', armor: '#8a6a4a', legs: '#d49a68', feet: LEATHER, belt: '#c8a040', head: { kind: 'helmet', color: '#8a8a98', accent: '#3a5a7a' }, weapon: { kind: 'spear', color: LEATHER, accent: '#c8c8d0' }, shield: { color: '#3a5a7a', accent: '#c8a040' } },
    },
    moves: {
      light: 'thrust',
      heavy: 'lunge',
      mod: 'reach',
      hit: 'blade',
      trail: '#ffb060',
      special: { kind: 'strike', style: 'fire', from: 'sky', n: 1, superN: 3, gap: 0.18, spread: 36, onHit: 'burn', dmg: 0.9, cast: ['whoosh', 'fire'], impact: ['flame', 'boom'] },
    },
  },
  {
    f: {
      id: 'gigante',
      name: 'Gigante',
      title: 'Passos de trovão',
      forca: 5,
      velocidade: 1,
      resistencia: 5,
      special: { name: 'Pisada de Pedra', kind: 'quake', color: '#c89a40', glow: '#ffe8a0' },
      ability: 'Pisa forte e as pedras saltam do chão em fila até o adversário.',
      bio: 'Desce das montanhas quando a terra treme.',
      size: 1.18,
      stage: 'ela',
    },
    art: {
      power: 'stomp',
      fig: { build: 'huge', scale: 1.18, skin: '#b87a4a', hair: '#1a120a', hairStyle: 'long', beard: 'long', top: '#6a4a24', sleeve: 'none', skirt: 'tunic', skirtColor: '#5a3a1e', legs: '#b87a4a', feet: '#3a2a14', belt: '#3a2a14', bracers: '#7a5a3a', weapon: { kind: 'staff', color: '#5a3a1e', accent: '#7a5a3a' } },
    },
    moves: {
      light: 'jab',
      heavy: 'overhead',
      mod: 'armor',
      hit: 'staff',
      trail: '#ffd23a',
      special: { kind: 'row', style: 'rock', n: 6, superN: 9, gap: 0.07, push: 160, dmg: 1, unblockable: true, cast: ['quake'], impact: ['rock', 'heavy1'] },
    },
  },
  {
    f: {
      id: 'pescador',
      name: 'Pescador',
      title: 'Mãos de rede',
      forca: 4,
      velocidade: 3,
      resistencia: 4,
      special: { name: 'Onda do Mar', kind: 'wave', color: '#3a8ad8', glow: '#bfe6ff' },
      ability: 'Levanta uma onda do mar que atravessa a arena e empurra o adversário.',
      bio: 'Conhece cada vento e cada onda do lago.',
      stage: 'carmelo',
    },
    art: {
      power: 'slam',
      fig: { build: 'strong', skin: '#e2a272', hair: '#5a3418', hairStyle: 'wavy', beard: 'short', top: '#2e5aa0', sleeve: 'short', skirt: 'tunic', skirtColor: '#c8a878', legs: '#e2a272', feet: LEATHER, belt: '#8a6234', weapon: { kind: 'oar', color: '#8a5a30' } },
    },
    moves: {
      light: 'slash',
      heavy: 'overhead',
      mod: 'launch',
      hit: 'staff',
      trail: '#bfe6ff',
      special: { kind: 'wave', style: 'water', speed: 155, through: true, push: 230, dmg: 0.9, cast: ['water', 'whoosh'], impact: ['water'] },
    },
  },
  {
    f: {
      id: 'sacerdote',
      name: 'Sacerdote',
      title: 'Incenso e oração',
      forca: 2,
      velocidade: 3,
      resistencia: 5,
      special: { name: 'Altar do Incenso', kind: 'guard', color: '#c8a0ff', glow: '#f4e8ff' },
      ability: 'Fica protegido pela oração e recupera bastante vida.',
      bio: 'Serve no templo de manhã à noite.',
      stage: 'jerusalem',
    },
    art: {
      power: 'pray',
      fig: { skin: '#d8a070', hair: '#ece8e0', hairStyle: 'short', beard: 'long', top: '#f6f2e8', sleeve: 'long', skirt: 'robe', legs: '#d8a070', feet: SANDAL, belt: '#2a4a9a', sash: '#a8321f', mantle: '#2a4a9a', trim: GOLD, head: { kind: 'turban', color: '#f6f2e8', accent: GOLD }, weapon: { kind: 'scroll', color: '#ece0b8', accent: '#8a6a3a' } },
    },
    moves: {
      light: 'palm',
      heavy: 'shove',
      mod: 'push',
      hit: 'punch',
      trail: '#e8d0ff',
      special: { kind: 'guard', style: 'prayer', guardT: 1.9, heal: 14, cast: ['heal'], impact: [] },
    },
  },
  {
    f: {
      id: 'trombeteiro',
      name: 'Trombeteiro',
      title: 'O som da vitória',
      forca: 3,
      velocidade: 4,
      resistencia: 3,
      special: { name: 'Toque de Batalha', kind: 'projectile', color: '#c89a40', glow: '#ffe8a0' },
      ability: 'A trombeta solta ondas de som que atravessam até a defesa.',
      bio: 'Anuncia o rei e chama o exército para a batalha.',
      stage: 'babilonia',
    },
    art: {
      power: 'raise',
      fig: { skin: '#d49a68', hair: '#2a1a10', hairStyle: 'curly', beard: 'short', top: '#2a6ad8', sleeve: 'short', skirt: 'tunic', skirtColor: '#e8dcc0', legs: '#d49a68', feet: LEATHER, belt: GOLD, sash: GOLD, head: { kind: 'band', color: GOLD }, weapon: { kind: 'trumpet', color: GOLD, accent: '#fff0a0' } },
    },
    moves: {
      light: 'jab',
      heavy: 'uppercut',
      mod: 'launch',
      hit: 'punch',
      trail: '#ffe8a0',
      special: { kind: 'shot', style: 'sound', n: 3, superN: 5, speed: 205, through: true, pierce: true, push: 120, dmg: 0.42, cast: ['trumpet'], impact: ['thud'] },
    },
  },
];

/** The online roster, in the order of the selection grid (the women first, then the men). */
export const ONLINE: Fighter[] = E.map((e) => ({ ...e.f, side: 'livre' }));
export const ONLINE_ART: Record<string, FighterArt> = Object.fromEntries(E.map((e) => [e.f.id, e.art]));
export const ONLINE_MOVES: Record<string, Moves> = Object.fromEntries(E.map((e) => [e.f.id, e.moves]));
