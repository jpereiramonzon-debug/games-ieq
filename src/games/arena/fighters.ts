/**
 * Roster of the Arena do Bem contra o Mal. Every fighter belongs to exactly one side: the good
 * (biblical heroes) only ever fight the evil (biblical antagonists and original creatures of
 * darkness), never their own side. The tournament is built from this list and every match is
 * validated before it starts.
 */

/** 'livre': the generic fighters of the online mode, where anyone fights anyone. */
export type Side = 'bem' | 'mal' | 'livre';
/** What the special move does: a thrown projectile, a ground shock, fire from above, a rush, a shield or a stunning flash. */
export type SpecialKind = 'projectile' | 'quake' | 'beam' | 'dash' | 'guard' | 'flash' | 'wave';
export type StageId = 'ela' | 'egito' | 'carmelo' | 'jerusalem' | 'babilonia' | 'dagom' | 'sombras' | 'abismo' | 'deserto';

export interface Fighter {
  id: string;
  name: string;
  /** Short epithet under the name. */
  title: string;
  side: Side;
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
  aura?: string;
  /** Final boss of the tournament. */
  boss?: boolean;
  stage?: StageId;
}

export const GOOD: Fighter[] = [
  {
    id: 'jesus',
    name: 'Jesus',
    title: 'A luz do mundo',
    side: 'bem',
    forca: 4,
    velocidade: 4,
    resistencia: 4,
    special: { name: 'Luz do Mundo', kind: 'flash', color: '#fff0a0', glow: '#ffffff' },
    ability: 'O clarão da luz deixa as trevas tontas e renova as forças dele.',
    bio: '“Eu sou a luz do mundo” (João 8:12). Venceu o tentador no deserto com a Palavra (Mateus 4:1-11).',
  },
  {
    id: 'davi',
    name: 'Davi',
    title: 'O pastor de Belém',
    side: 'bem',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Funda do Pastor', kind: 'projectile', color: '#c8c0b0', glow: '#ffffff' },
    ability: 'A pedra da funda é a mais rápida da arena. No golpe supremo, três pedras de uma vez.',
    bio: 'Venceu o leão, o urso e o gigante confiando no Senhor (1 Samuel 17).',
  },
  {
    id: 'sansao',
    name: 'Sansão',
    title: 'O nazireu de Deus',
    side: 'bem',
    forca: 5,
    velocidade: 2,
    resistencia: 5,
    special: { name: 'Força do Alto', kind: 'quake', color: '#e8b830', glow: '#fff2a0' },
    ability: 'Bate no chão e faz as pedras saltarem em fila até o inimigo. O golpe forte não para nem apanhando.',
    bio: 'O Espírito do Senhor lhe dava força para enfrentar os opressores de Israel (Juízes 14-16).',
  },
  {
    id: 'moises',
    name: 'Moisés',
    title: 'O libertador',
    side: 'bem',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Cajado do Mar Vermelho', kind: 'wave', color: '#3a8ad8', glow: '#bfe6ff' },
    ability: 'Ergue uma muralha de água que atravessa a arena e empurra o inimigo para longe.',
    bio: 'Estendeu o cajado e o Senhor abriu o mar para o povo passar (Êxodo 14).',
  },
  {
    id: 'elias',
    name: 'Elias',
    title: 'O profeta do Carmelo',
    side: 'bem',
    forca: 4,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Fogo do Céu', kind: 'beam', color: '#ff8a2a', glow: '#fff0a0' },
    ability: 'O fogo cai do céu e deixa o inimigo em chamas por um tempo.',
    bio: 'Orou no monte Carmelo e o fogo do Senhor desceu (1 Reis 18).',
  },
  {
    id: 'daniel',
    name: 'Daniel',
    title: 'Fiel na Babilônia',
    side: 'bem',
    forca: 2,
    velocidade: 4,
    resistencia: 4,
    special: { name: 'Boca dos Leões Fechada', kind: 'guard', color: '#f0d060', glow: '#fff8c0' },
    ability: 'Os leões rugem por ele: fica protegido e quem estiver perto é jogado para longe.',
    bio: 'Deus enviou o seu anjo e fechou a boca dos leões (Daniel 6:22).',
  },
  {
    id: 'josue',
    name: 'Josué',
    title: 'O comandante',
    side: 'bem',
    forca: 4,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Muralhas de Jericó', kind: 'quake', color: '#c89a40', glow: '#ffe8a0' },
    ability: 'As trombetas soam em ondas que atravessam até a defesa.',
    bio: 'Ao som das trombetas e do grito do povo, os muros caíram (Josué 6).',
  },
  {
    id: 'gideao',
    name: 'Gideão',
    title: 'O valente de Deus',
    side: 'bem',
    forca: 3,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Trombetas e Tochas', kind: 'flash', color: '#ffb040', glow: '#fff4c0' },
    ability: 'Quebra os jarros: as tochas acendem em fila e deixam o inimigo tonto.',
    bio: 'Com trezentos homens, trombetas e tochas, venceu um exército enorme (Juízes 7).',
  },
  {
    id: 'gabriel',
    name: 'Gabriel',
    title: 'O mensageiro de Deus',
    side: 'bem',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Mensageiro de Luz', kind: 'dash', color: '#fff0a0', glow: '#ffffff' },
    ability: 'Voa alto e mergulha como um raio de luz sobre o inimigo.',
    bio: 'O anjo que está diante de Deus e levou as boas notícias a Daniel, Zacarias e Maria (Lucas 1:19).',
  },
  {
    id: 'pedro',
    name: 'Pedro',
    title: 'O pescador de homens',
    side: 'bem',
    forca: 4,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Rede do Pescador', kind: 'projectile', color: '#c8a868', glow: '#fff0c0' },
    ability: 'Lança a rede de pescador: o inimigo fica preso e é puxado para perto.',
    bio: 'Deixou as redes no mar da Galileia para seguir Jesus (Mateus 4:18-20).',
  },
  {
    id: 'jose',
    name: 'José',
    title: 'O sonhador',
    side: 'bem',
    forca: 3,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Sete Anos de Fartura', kind: 'wave', color: '#e8b830', glow: '#fff4b0' },
    ability: 'Uma chuva de feixes de trigo cai sobre o inimigo, e cada um que acerta recupera a vida dele.',
    bio: 'Vendido pelos irmãos, Deus o fez governador do Egito para salvar muitas vidas (Gênesis 50:20).',
  },
  {
    id: 'ester',
    name: 'Ester',
    title: 'A rainha corajosa',
    side: 'bem',
    forca: 2,
    velocidade: 4,
    resistencia: 3,
    special: { name: 'Jejum e Oração', kind: 'guard', color: '#c8a0ff', glow: '#f4e8ff' },
    ability: 'Fica protegida pela oração e recupera bastante vida.',
    bio: 'Arriscou a vida diante do rei para salvar o seu povo: “se perecer, pereci” (Ester 4:16).',
  },
  {
    id: 'salomao',
    name: 'Salomão',
    title: 'O rei sábio',
    side: 'bem',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Sabedoria do Alto', kind: 'beam', color: '#ffe08a', glow: '#ffffff' },
    ability: 'Fica em posição de sabedoria: se for atacado, responde na hora com um contragolpe de luz.',
    bio: 'Pediu a Deus um coração sábio para governar o povo (1 Reis 3:9).',
  },
];

export const EVIL: Fighter[] = [
  {
    id: 'tentador',
    name: 'Tentador',
    title: 'O enganador',
    side: 'mal',
    forca: 3,
    velocidade: 5,
    resistencia: 3,
    special: { name: 'Sussurro Enganoso', kind: 'projectile', color: '#ff3a3a', glow: '#ffb0a0' },
    ability: 'O sussurro persegue o herói e rouba a energia dele.',
    bio: 'Tentou Jesus no deserto e foi vencido pela Palavra: “Está escrito” (Mateus 4:1-11).',
    aura: '#8a1a2a',
    stage: 'deserto',
  },
  {
    id: 'filisteu',
    name: 'Capitão Filisteu',
    title: 'Opressor de Israel',
    side: 'mal',
    forca: 3,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Investida Filisteia', kind: 'dash', color: '#d84a3a', glow: '#ffb0a0' },
    ability: 'Avança com o escudo e não para, mesmo apanhando.',
    bio: 'Os filisteus dominaram Israel por muitos anos (Juízes 13:1).',
    stage: 'dagom',
  },
  {
    id: 'serpentina',
    name: 'Serpentina',
    title: 'A voz da tentação',
    side: 'mal',
    forca: 2,
    velocidade: 5,
    resistencia: 2,
    special: { name: 'Veneno da Mentira', kind: 'projectile', color: '#8af03a', glow: '#e8ffb0' },
    ability: 'Cospe veneno em arco: o veneno tira vida aos poucos.',
    bio: 'Criatura inventada para este jogo. Sussurra mentiras para desviar os fiéis do caminho, como a serpente do Éden. Perde a força diante da verdade.',
    aura: '#6ad03a',
    stage: 'sombras',
  },
  {
    id: 'jezabel',
    name: 'Jezabel',
    title: 'A rainha de Baal',
    side: 'mal',
    forca: 3,
    velocidade: 4,
    resistencia: 2,
    special: { name: 'Sombra de Baal', kind: 'projectile', color: '#a83ad8', glow: '#f0c0ff' },
    ability: 'Mãos de sombra saem do chão bem embaixo do adversário.',
    bio: 'Perseguiu os profetas do Senhor e ameaçou Elias (1 Reis 19:2).',
    stage: 'carmelo',
  },
  {
    id: 'herodes',
    name: 'Herodes',
    title: 'O rei cruel',
    side: 'mal',
    forca: 3,
    velocidade: 3,
    resistencia: 3,
    special: { name: 'Decreto Cruel', kind: 'beam', color: '#d8303a', glow: '#ffc0c0' },
    ability: 'Selos do decreto caem um atrás do outro em cima do adversário.',
    bio: 'Tentou destruir o menino Jesus por medo de perder o trono (Mateus 2:16).',
    stage: 'jerusalem',
  },
  {
    id: 'farao',
    name: 'Faraó',
    title: 'O coração endurecido',
    side: 'mal',
    forca: 3,
    velocidade: 3,
    resistencia: 4,
    special: { name: 'Granizo do Egito', kind: 'beam', color: '#a8d8f0', glow: '#ffffff' },
    ability: 'Uma tempestade de granizo cai sobre a arena.',
    bio: 'Endureceu o coração e não quis deixar o povo de Deus partir (Êxodo 7-12).',
    stage: 'egito',
  },
  {
    id: 'nabuco',
    name: 'Nabucodonosor',
    title: 'O rei da Babilônia',
    side: 'mal',
    forca: 4,
    velocidade: 2,
    resistencia: 4,
    special: { name: 'Fornalha Ardente', kind: 'wave', color: '#ff6a1a', glow: '#ffe080' },
    ability: 'A onda de fogo da fornalha corre pelo chão e queima.',
    bio: 'Mandou jogar na fornalha quem não adorasse a sua estátua (Daniel 3). Mais tarde reconheceu o Deus do céu (Daniel 4:37).',
    stage: 'babilonia',
  },
  {
    id: 'vorag',
    name: 'Vorag',
    title: 'O devorador de promessas',
    side: 'mal',
    forca: 5,
    velocidade: 2,
    resistencia: 4,
    special: { name: 'Garras do Abismo', kind: 'quake', color: '#7ad83a', glow: '#d8ffb0' },
    ability: 'Garras do abismo saem da terra sob o adversário.',
    bio: 'Criatura inventada para este jogo. Vive nas sombras e tenta fazer as pessoas desistirem das promessas de Deus. Foge da luz.',
    aura: '#3a8a2a',
    stage: 'sombras',
  },
  {
    id: 'golias',
    name: 'Golias',
    title: 'O gigante de Gate',
    side: 'mal',
    forca: 5,
    velocidade: 1,
    resistencia: 5,
    special: { name: 'Lança de Tecelão', kind: 'projectile', color: '#a8a8b8', glow: '#ffffff' },
    ability: 'Atira a lança gigante, que atravessa até escudos.',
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
  forca: 5,
  velocidade: 4,
  resistencia: 5,
  special: { name: 'Trevas Eternas', kind: 'beam', color: '#8a2ad8', glow: '#ffb0ff' },
  ability: 'As trevas cobrem a arena: raios escuros caem e roubam a vida do adversário.',
  bio: 'Criatura inventada para este jogo. Reúne os inimigos do bem e quer apagar toda luz da terra. Mas as trevas não prevalecem contra a luz (João 1:5).',
  size: 1.2,
  aura: '#7a1ad8',
  boss: true,
  stage: 'abismo',
};

export const ALL: Fighter[] = [...GOOD, ...EVIL, BOSS];

/** The rule of the arena: one fighter of the good, one of the evil. */
export function validMatch(a: Fighter, b: Fighter): boolean {
  // Online fighters (no side) only meet each other; the tournament keeps good against evil.
  if (a.side === 'livre' || b.side === 'livre') return a.side === b.side;
  return a.side !== b.side;
}

/** Throws when a match would break the rule (never happens with the tournament below). */
export function assertMatch(a: Fighter, b: Fighter) {
  if (!validMatch(a, b)) throw new Error(`Combate inválido: ${a.name} contra ${b.name}.`);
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
