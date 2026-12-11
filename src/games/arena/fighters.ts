/**
 * Roster of the Arena do Bem contra o Mal. Every fighter belongs to exactly one side: the good
 * (biblical heroes) only ever fight the evil (biblical antagonists and original creatures of
 * darkness), never their own side. The tournament is built from this list and every match is
 * validated before it starts.
 */
import type { CastId } from '../platform/rig';

export type Side = 'bem' | 'mal';
/** What the special move does: a thrown projectile, a ground shock, fire from above, a rush, a shield or a stunning flash. */
export type SpecialKind = 'projectile' | 'quake' | 'beam' | 'dash' | 'guard' | 'flash' | 'wave';
export type StageId = 'ela' | 'egito' | 'carmelo' | 'jerusalem' | 'babilonia' | 'dagom' | 'sombras' | 'abismo' | 'deserto';

export interface Fighter {
  id: string;
  name: string;
  /** Short epithet under the name. */
  title: string;
  side: Side;
  cast: CastId;
  /** 1..5 each. */
  forca: number;
  velocidade: number;
  resistencia: number;
  special: { name: string; kind: SpecialKind; color: string; glow: string };
  /** One line about the fighter's unique ability. */
  ability: string;
  /** Who they are (Bible reference for the biblical ones; a short story for the original villains). */
  bio: string;
  /** Size multiplier of the sprite (Goliath and the final boss are bigger). */
  size?: number;
  /** Uses its attack pose for the special (creatures without a special pose). */
  attackPoseSpecial?: boolean;
  wings?: boolean;
  aura?: string;
  /** Final boss of the tournament. */
  boss?: boolean;
  stage?: StageId;
  /** Painted spritesheet (public/media/arena/sheets/<id>.webp, see sheets.ts); without one the rig is used. */
  sheet?: string;
}

export const GOOD: Fighter[] = [
  {
    id: 'jesus',
    name: 'Jesus',
    title: 'A luz do mundo',
    side: 'bem',
    cast: 'jesus',
    forca: 4,
    velocidade: 4,
    resistencia: 4,
    special: { name: 'Luz do Mundo', kind: 'flash', color: '#fff0a0', glow: '#ffffff' },
    ability: 'O clarão da luz deixa as trevas tontas.',
    bio: '“Eu sou a luz do mundo” (João 8:12). Venceu o tentador no deserto com a Palavra (Mateus 4:1-11).',
    sheet: 'jesus',
  },
  {
    id: 'davi',
    name: 'Davi',
    title: 'O pastor de Belém',
    side: 'bem',
    cast: 'davi',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Funda do Pastor', kind: 'projectile', color: '#c8c0b0', glow: '#ffffff' },
    ability: 'A pedra da funda é a mais rápida da arena.',
    bio: 'Venceu o leão, o urso e o gigante confiando no Senhor (1 Samuel 17).',
    sheet: 'davi',
  },
  {
    id: 'sansao',
    name: 'Sansão',
    title: 'O nazireu de Deus',
    side: 'bem',
    cast: 'sansao',
    forca: 5,
    velocidade: 2,
    resistencia: 5,
    special: { name: 'Força do Alto', kind: 'quake', color: '#e8b830', glow: '#fff2a0' },
    ability: 'Os golpes fortes dele empurram o inimigo para longe.',
    bio: 'O Espírito do Senhor lhe dava força para enfrentar os opressores de Israel (Juízes 14-16).',
  },
  {
    id: 'moises',
    name: 'Moisés',
    title: 'O libertador',
    side: 'bem',
    cast: 'moises',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Cajado do Mar Vermelho', kind: 'wave', color: '#3a8ad8', glow: '#bfe6ff' },
    ability: 'A onda do cajado atravessa a arena inteira.',
    bio: 'Estendeu o cajado e o Senhor abriu o mar para o povo passar (Êxodo 14).',
    sheet: 'moises',
  },
  {
    id: 'elias',
    name: 'Elias',
    title: 'O profeta do Carmelo',
    side: 'bem',
    cast: 'elias',
    forca: 4,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Fogo do Céu', kind: 'beam', color: '#ff8a2a', glow: '#fff0a0' },
    ability: 'O fogo cai do céu bem em cima do adversário.',
    bio: 'Orou no monte Carmelo e o fogo do Senhor desceu (1 Reis 18).',
    sheet: 'elias',
  },
  {
    id: 'daniel',
    name: 'Daniel',
    title: 'Fiel na Babilônia',
    side: 'bem',
    cast: 'daniel',
    forca: 2,
    velocidade: 4,
    resistencia: 4,
    special: { name: 'Boca dos Leões Fechada', kind: 'guard', color: '#f0d060', glow: '#fff8c0' },
    ability: 'Fica intocável por um tempo e recupera um pouco de vida.',
    bio: 'Deus enviou o seu anjo e fechou a boca dos leões (Daniel 6:22).',
    sheet: 'daniel',
  },
  {
    id: 'josue',
    name: 'Josué',
    title: 'O comandante',
    side: 'bem',
    cast: 'josue',
    forca: 4,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Muralhas de Jericó', kind: 'quake', color: '#c89a40', glow: '#ffe8a0' },
    ability: 'O grito do povo faz o chão tremer dos dois lados.',
    bio: 'Ao som das trombetas e do grito do povo, os muros caíram (Josué 6).',
    sheet: 'josue',
  },
  {
    id: 'gideao',
    name: 'Gideão',
    title: 'O valente de Deus',
    side: 'bem',
    cast: 'gideao',
    forca: 3,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Trombetas e Tochas', kind: 'flash', color: '#ffb040', glow: '#fff4c0' },
    ability: 'O clarão das tochas deixa o inimigo tonto.',
    bio: 'Com trezentos homens, trombetas e tochas, venceu um exército enorme (Juízes 7).',
    sheet: 'gideao',
  },
  {
    id: 'gabriel',
    name: 'Gabriel',
    title: 'O mensageiro de Deus',
    side: 'bem',
    cast: 'gabriel',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Mensageiro de Luz', kind: 'dash', color: '#fff0a0', glow: '#ffffff' },
    ability: 'Avança como um raio de luz e atravessa a defesa.',
    bio: 'O anjo que está diante de Deus e levou as boas notícias a Daniel, Zacarias e Maria (Lucas 1:19).',
    wings: true,
    sheet: 'gabriel',
  },
  {
    id: 'pedro',
    name: 'Pedro',
    title: 'O pescador de homens',
    side: 'bem',
    cast: 'pedro',
    forca: 4,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Rede do Pescador', kind: 'projectile', color: '#c8a868', glow: '#fff0c0' },
    ability: 'Lança a rede de longe e puxa a luta para perto.',
    bio: 'Deixou as redes no mar da Galileia para seguir Jesus (Mateus 4:18-20).',
    sheet: 'pedro',
  },
  {
    id: 'jose',
    name: 'José',
    title: 'O sonhador',
    side: 'bem',
    cast: 'jose',
    forca: 3,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Sete Anos de Fartura', kind: 'wave', color: '#e8b830', glow: '#fff4b0' },
    ability: 'Uma onda de trigo dourado corre pelo chão.',
    bio: 'Vendido pelos irmãos, Deus o fez governador do Egito para salvar muitas vidas (Gênesis 50:20).',
    sheet: 'jose',
  },
  {
    id: 'ester',
    name: 'Ester',
    title: 'A rainha corajosa',
    side: 'bem',
    cast: 'esterRainha',
    forca: 2,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Jejum e Oração', kind: 'guard', color: '#c8a0ff', glow: '#f4e8ff' },
    ability: 'Fica protegida por um tempo e recupera um pouco de vida.',
    bio: 'Arriscou a vida diante do rei para salvar o seu povo: “se perecer, pereci” (Ester 4:16).',
    sheet: 'ester',
  },
  {
    id: 'salomao',
    name: 'Salomão',
    title: 'O rei sábio',
    side: 'bem',
    cast: 'salomao',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Sabedoria do Alto', kind: 'beam', color: '#ffe08a', glow: '#ffffff' },
    ability: 'Uma coluna de luz cai sobre o adversário.',
    bio: 'Pediu a Deus um coração sábio para governar o povo (1 Reis 3:9).',
    sheet: 'salomao',
  },
];

export const EVIL: Fighter[] = [
  {
    id: 'tentador',
    name: 'Tentador',
    title: 'O enganador',
    side: 'mal',
    cast: 'tentador',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Sussurro Enganoso', kind: 'projectile', color: '#ff3a3a', glow: '#ffb0a0' },
    ability: 'Rápido: ataca e some nas sombras.',
    bio: 'Tentou Jesus no deserto e foi vencido pela Palavra: “Está escrito” (Mateus 4:1-11).',
    aura: '#8a1a2a',
    stage: 'deserto',
  },
  {
    id: 'filisteu',
    name: 'Capitão Filisteu',
    title: 'Opressor de Israel',
    side: 'mal',
    cast: 'filisteu',
    forca: 3,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Investida Filisteia', kind: 'dash', color: '#d84a3a', glow: '#ffb0a0' },
    ability: 'Avança de lança em riste.',
    bio: 'Os filisteus dominaram Israel por muitos anos (Juízes 13:1).',
    stage: 'dagom',
  },
  {
    id: 'serpentina',
    name: 'Serpentina',
    title: 'A voz da tentação',
    side: 'mal',
    cast: 'serpentina',
    forca: 2,
    velocidade: 5,
    resistencia: 2,
    special: { name: 'Veneno da Mentira', kind: 'projectile', color: '#8af03a', glow: '#e8ffb0' },
    ability: 'Rápida e traiçoeira: ataca e foge.',
    bio: 'Criatura inventada para este jogo. Sussurra mentiras para desviar os fiéis do caminho, como a serpente do Éden. Perde a força diante da verdade.',
    aura: '#6ad03a',
    stage: 'sombras',
  },
  {
    id: 'jezabel',
    name: 'Jezabel',
    title: 'A rainha de Baal',
    side: 'mal',
    cast: 'jezabel',
    forca: 3,
    velocidade: 4,
    resistencia: 2,
    special: { name: 'Sombra de Baal', kind: 'projectile', color: '#a83ad8', glow: '#f0c0ff' },
    ability: 'Lança esferas de sombra de longe.',
    bio: 'Perseguiu os profetas do Senhor e ameaçou Elias (1 Reis 19:2).',
    stage: 'carmelo',
  },
  {
    id: 'herodes',
    name: 'Herodes',
    title: 'O rei cruel',
    side: 'mal',
    cast: 'herodes',
    forca: 3,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Decreto Cruel', kind: 'beam', color: '#d8303a', glow: '#ffc0c0' },
    ability: 'Faz cair um selo de fogo sobre o adversário.',
    bio: 'Tentou destruir o menino Jesus por medo de perder o trono (Mateus 2:16).',
    stage: 'jerusalem',
  },
  {
    id: 'farao',
    name: 'Faraó',
    title: 'O coração endurecido',
    side: 'mal',
    cast: 'farao',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Granizo do Egito', kind: 'beam', color: '#a8d8f0', glow: '#ffffff' },
    ability: 'Resistente: aguenta muitos golpes.',
    bio: 'Endureceu o coração e não quis deixar o povo de Deus partir (Êxodo 7-12).',
    stage: 'egito',
  },
  {
    id: 'nabuco',
    name: 'Nabucodonosor',
    title: 'O rei da Babilônia',
    side: 'mal',
    cast: 'nabuco',
    forca: 4,
    velocidade: 2,
    resistencia: 4,
    special: { name: 'Fornalha Ardente', kind: 'wave', color: '#ff6a1a', glow: '#ffe080' },
    ability: 'A onda de fogo da fornalha corre pelo chão.',
    bio: 'Mandou jogar na fornalha quem não adorasse a sua estátua (Daniel 3). Mais tarde reconheceu o Deus do céu (Daniel 4:37).',
    stage: 'babilonia',
  },
  {
    id: 'vorag',
    name: 'Vorag',
    title: 'O devorador de promessas',
    side: 'mal',
    cast: 'vorag',
    forca: 5,
    velocidade: 2,
    resistencia: 4,
    special: { name: 'Garras do Abismo', kind: 'quake', color: '#7ad83a', glow: '#d8ffb0' },
    ability: 'Lento, mas cada golpe pesa como pedra.',
    bio: 'Criatura inventada para este jogo. Vive nas sombras e tenta fazer as pessoas desistirem das promessas de Deus. Foge da luz.',
    attackPoseSpecial: true,
    aura: '#3a8a2a',
    stage: 'sombras',
  },
  {
    id: 'golias',
    name: 'Golias',
    title: 'O gigante de Gate',
    side: 'mal',
    cast: 'golias',
    forca: 5,
    velocidade: 1,
    resistencia: 5,
    special: { name: 'Lança de Tecelão', kind: 'projectile', color: '#a8a8b8', glow: '#ffffff' },
    ability: 'Gigante: muita vida e alcance maior.',
    bio: 'Desafiou os exércitos de Israel por quarenta dias (1 Samuel 17).',
    size: 1.25,
    stage: 'ela',
  },
];

/** Final boss: always on the evil side. */
export const BOSS: Fighter = {
  id: 'malakor',
  name: 'Malakor',
  title: 'O rei das trevas',
  side: 'mal',
  cast: 'malakor',
  forca: 5,
  velocidade: 4,
  resistencia: 5,
  special: { name: 'Trevas Eternas', kind: 'beam', color: '#8a2ad8', glow: '#ffb0ff' },
  ability: 'O chefe final: usa as trevas de longe e de perto.',
  bio: 'Criatura inventada para este jogo. Reúne os inimigos do bem e quer apagar toda luz da terra. Mas as trevas não prevalecem contra a luz (João 1:5).',
  size: 1.2,
  attackPoseSpecial: true,
  aura: '#7a1ad8',
  boss: true,
  stage: 'abismo',
};

export const ALL: Fighter[] = [...GOOD, ...EVIL, BOSS];

/** The rule of the arena: one fighter of the good, one of the evil. */
export function validMatch(a: Fighter, b: Fighter): boolean {
  return a.side !== b.side;
}

/** Throws when a match would break the rule (never happens with the tournament below). */
export function assertMatch(a: Fighter, b: Fighter) {
  if (!validMatch(a, b)) throw new Error(`Combate inválido: ${a.name} e ${b.name} são do mesmo lado.`);
}

/** Number of opponents before the final boss. */
export const LADDER = 4;

/**
 * Opponents for a hero: LADDER villains (weakest first) and the boss last. Only fighters of the
 * other side are ever picked, and each match is checked again.
 */
export function buildTournament(hero: Fighter, rnd = Math.random): Fighter[] {
  if (hero.side !== 'bem') throw new Error('No torneio o jogador escolhe um personagem do bem.');
  const pool = EVIL.filter((f) => validMatch(hero, f));
  // Enough antagonists are guaranteed by the roster; shuffle, keep LADDER and sort by strength.
  const picked = [...pool]
    .map((f) => [rnd(), f] as const)
    .sort((x, y) => x[0] - y[0])
    .slice(0, LADDER)
    .map((x) => x[1])
    .sort((x, y) => power(x) - power(y));
  const list = [...picked, BOSS];
  list.forEach((f) => assertMatch(hero, f));
  return list;
}

const power = (f: Fighter) => f.forca + f.velocidade + f.resistencia + (f.size ? 2 : 0);

export const STAGE_NAMES: Record<StageId, string> = {
  ela: 'Vale de Elá',
  egito: 'Palácio do Egito',
  carmelo: 'Monte Carmelo',
  jerusalem: 'Palácio de Herodes',
  babilonia: 'Babilônia',
  dagom: 'Templo de Dagom',
  sombras: 'Vale das Sombras',
  abismo: 'Abismo das Trevas',
  deserto: 'Deserto da Judeia',
};
