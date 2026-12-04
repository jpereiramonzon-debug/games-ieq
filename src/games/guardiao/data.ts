/**
 * What the Guardian knows: biblical people and events, each described by short traits that the
 * questions ask about. A trait is written as a token: `rei` (yes, the text says so) or `rei~`
 * (partly / the text only suggests it). Anything not written is treated as "no", but only
 * written traits are ever quoted back to the player as what the Bible says.
 *
 * Eras: ori (Gênesis 1–11), pat (patriarcas), exo (Moisés e o deserto), con (Josué e juízes),
 * reis (reino), exi (exílio e volta), jes (vida de Jesus), igr (igreja primitiva). `at` marks
 * an Old Testament entry whose era the text does not give (Jó).
 */

export interface Entry {
  id: string;
  name: string;
  kind: 'pessoa' | 'evento';
  /** Where to read it. */
  ref: string;
  /** One or two sentences, only what the text says. */
  about: string;
  tags: string;
}

export interface Question {
  k: string;
  q: string;
}

export const QUESTIONS: Question[] = [
  { k: 'pessoa', q: 'É uma pessoa (e não um acontecimento)?' },
  { k: 'mulher', q: 'É uma mulher?' },
  { k: 'at', q: 'Está no Antigo Testamento?' },
  { k: 'ori', q: 'É do começo de Gênesis: Criação, Éden, Dilúvio ou Babel?' },
  { k: 'pat', q: 'É do tempo dos patriarcas: Abraão, Isaque, Jacó e José?' },
  { k: 'exo', q: 'É do tempo de Moisés, do Êxodo e da caminhada no deserto?' },
  { k: 'con', q: 'É do tempo de Josué, da conquista de Canaã ou dos juízes?' },
  { k: 'reis', q: 'É do tempo dos reis de Israel e de Judá?' },
  { k: 'exi', q: 'É do tempo do exílio ou da volta do exílio (Babilônia, Pérsia)?' },
  { k: 'jes', q: 'Está nos Evangelhos, no tempo de Jesus na terra?' },
  { k: 'igr', q: 'É do tempo da igreja primitiva, no livro de Atos?' },
  { k: 'rei', q: 'É (ou envolve) um rei ou uma rainha?' },
  { k: 'profeta', q: 'A Bíblia chama essa pessoa de profeta ou profetisa?' },
  { k: 'sacerdote', q: 'É sacerdote?' },
  { k: 'juiz', q: 'Foi juiz, um dos líderes de Israel antes dos reis?' },
  { k: 'apostolo', q: 'Foi apóstolo?' },
  { k: 'escreveu', q: 'A Bíblia diz que essa pessoa escreveu algum livro, salmo ou carta?' },
  { k: 'livro', q: 'Existe um livro da Bíblia com esse nome?' },
  { k: 'estrangeiro', q: 'É (ou envolve) alguém que não era israelita?' },
  { k: 'vilao', q: 'É lembrado como inimigo de Deus ou do povo de Deus (ou um deles aparece)?' },
  { k: 'egito', q: 'Tem ligação com o Egito?' },
  { k: 'jerusalem', q: 'Acontece (ou viveu) em Jerusalém?' },
  { k: 'milagre', q: 'Envolve um milagre?' },
  { k: 'agua', q: 'Envolve água: mar, rio, poço, dilúvio ou batismo?' },
  { k: 'fogo', q: 'Envolve fogo?' },
  { k: 'monte', q: 'Algo importante acontece num monte?' },
  { k: 'anjo', q: 'Um anjo aparece na história?' },
  { k: 'sonho', q: 'Envolve sonhos ou visões vindas de Deus?' },
  { k: 'animal', q: 'Um animal tem papel importante?' },
  { k: 'batalha', q: 'Envolve guerra ou batalha?' },
  { k: 'forca', q: 'É conhecido pela força ou pelo tamanho?' },
  { k: 'morte_violenta', q: 'Alguém é morto ou morre de forma violenta?' },
  { k: 'preso', q: 'Alguém é preso ou acorrentado?' },
  { k: 'nome', q: 'Recebeu um novo nome?' },
  { k: 'pastor', q: 'Envolve pastores de ovelhas?' },
  { k: 'pescador', q: 'Era pescador?' },
  { k: 'palacio', q: 'Viveu ou serviu num palácio real?' },
  { k: 'traicao', q: 'Envolve traição?' },
  { k: 'genealogia', q: 'Aparece na genealogia de Jesus (Mateus 1 ou Lucas 3)?' },
  { k: 'familia_jesus', q: 'É da família de Jesus, ou da história do seu nascimento?' },
  { k: 'ceu', q: 'Alguém é levado ao céu de forma especial?' },
  { k: 'ressuscitado', q: 'Alguém volta da morte?' },
  { k: 'construcao', q: 'Envolve construir algo: arca, torre, templo ou muros?' },
  { k: 'comida', q: 'Envolve comida ou uma refeição?' },
  { k: 'festa', q: 'Envolve uma festa ou celebração?' },
  { k: 'sabio', q: 'É conhecido pela sabedoria?' },
  { k: 'musico', q: 'Tocava ou cantava louvores?' },
  { k: 'dinheiro', q: 'Tem ligação com dinheiro, impostos ou riqueza?' },
  { k: 'irmaos', q: 'Um irmão ou uma irmã tem papel importante na história?' },
  { k: 'deserto', q: 'Passa um tempo importante no deserto?' },
  { k: 'idade', q: 'É lembrado por viver muito ou ter filho na velhice?' },
  { k: 'duvida', q: 'Duvidou, riu da promessa ou negou alguém?' },
];

export const ERAS = ['ori', 'pat', 'exo', 'con', 'reis', 'exi', 'jes', 'igr'] as const;
const OLD = new Set(['ori', 'pat', 'exo', 'con', 'reis', 'exi']);

const P = (id: string, name: string, ref: string, about: string, tags: string): Entry => ({ id, name, kind: 'pessoa', ref, about, tags: 'pessoa ' + tags });
const E = (id: string, name: string, ref: string, about: string, tags: string): Entry => ({ id, name, kind: 'evento', ref, about, tags });

export const ENTRIES: Entry[] = [
  // ---- Começo de Gênesis
  P('adao', 'Adão', 'Gênesis 2:7; 3; Lucas 3:38', 'O primeiro homem, formado por Deus do pó da terra e colocado no jardim do Éden. Deu nome aos animais.', 'ori genealogia animal~ comida~'),
  P('eva', 'Eva', 'Gênesis 2:22; 3:20', 'A primeira mulher, formada da costela de Adão. Foi enganada pela serpente e comeu do fruto proibido.', 'mulher ori animal comida~'),
  P('caim', 'Caim', 'Gênesis 4:1-16', 'Filho mais velho de Adão e Eva, lavrador. Por inveja, matou seu irmão Abel.', 'ori irmaos morte_violenta vilao~'),
  P('abel', 'Abel', 'Gênesis 4:2-8; Hebreus 11:4', 'Pastor de ovelhas, ofereceu a Deus as primícias do rebanho. Foi morto por seu irmão Caim.', 'ori irmaos pastor morte_violenta animal~'),
  P('enoque', 'Enoque', 'Gênesis 5:21-24; Hebreus 11:5', 'Andou com Deus e não foi mais visto, porque Deus o tomou para si. Pai de Matusalém.', 'ori ceu genealogia idade~'),
  P('matusalem', 'Matusalém', 'Gênesis 5:27; Lucas 3:37', 'Viveu 969 anos, a vida mais longa registrada na Bíblia.', 'ori idade genealogia'),
  P('noe', 'Noé', 'Gênesis 6–9; Lucas 3:36', 'Homem justo que construiu a arca por ordem de Deus e foi salvo do dilúvio com sua família e os animais.', 'ori agua construcao animal genealogia idade'),
  // ---- Patriarcas
  P(
    'abraao',
    'Abraão',
    'Gênesis 12; 17:5; 22',
    'Chamado por Deus para sair de sua terra. Seu nome Abrão foi mudado para Abraão, pai de multidões. Foi provado no monte Moriá.',
    'pat nome genealogia egito anjo idade dinheiro monte animal~',
  ),
  P('sara', 'Sara', 'Gênesis 17:15; 18:12; 21:2', 'Esposa de Abraão. Seu nome Sarai foi mudado para Sara. Riu da promessa e deu à luz Isaque na velhice.', 'mulher pat nome egito idade duvida anjo~'),
  P('isaque', 'Isaque', 'Gênesis 21–27', 'Filho da promessa, nascido quando Abraão e Sara eram idosos. Foi levado ao monte Moriá e Deus proveu um carneiro.', 'pat genealogia monte animal~ irmaos~'),
  P(
    'rebeca',
    'Rebeca',
    'Gênesis 24; 25:21-26',
    'Encontrada junto a um poço, deu de beber ao servo de Abraão e aos camelos. Tornou-se esposa de Isaque e mãe de Esaú e Jacó.',
    'mulher pat agua animal~',
  ),
  P('esau', 'Esaú', 'Gênesis 25:27-34; 33', 'Caçador, irmão gêmeo de Jacó. Vendeu seu direito de primogenitura por um prato de comida.', 'pat irmaos comida animal~'),
  P(
    'jaco',
    'Jacó',
    'Gênesis 28:12; 32:28; 46',
    'Sonhou com uma escada até o céu. Lutou até o amanhecer e recebeu o nome Israel. Pai de doze filhos; foi para o Egito no fim da vida.',
    'pat nome sonho anjo genealogia egito pastor irmaos',
  ),
  P('raquel', 'Raquel', 'Gênesis 29:9-30; 35:16-19', 'Pastora das ovelhas de seu pai, encontrada por Jacó junto ao poço. Mãe de José e Benjamim.', 'mulher pat pastor agua~'),
  P(
    'jose',
    'José do Egito',
    'Gênesis 37–50',
    'Filho de Jacó, sonhador. Vendido pelos irmãos, foi preso no Egito, interpretou os sonhos do faraó e tornou-se governador.',
    'pat sonho egito preso palacio pastor traicao irmaos nome sabio~ dinheiro~',
  ),
  P('lo', 'Ló', 'Gênesis 19', 'Sobrinho de Abraão. Anjos o tiraram de Sodoma antes que a cidade fosse destruída com fogo do céu.', 'pat fogo anjo'),
  // ---- Moisés e o deserto
  P(
    'moises',
    'Moisés',
    'Êxodo 2–3; 14; 20; Deuteronômio 34',
    'Criado no palácio do faraó, viu a sarça ardente, tirou Israel do Egito, atravessou o mar e recebeu a Lei no monte Sinai.',
    'exo profeta egito palacio pastor milagre agua monte fogo anjo deserto irmaos escreveu~ morte_violenta~ animal~',
  ),
  P(
    'arao',
    'Arão',
    'Êxodo 4:14; 7:10; 28:1; 32',
    'Irmão de Moisés e seu porta-voz diante do faraó. Foi o primeiro sumo sacerdote de Israel.',
    'exo sacerdote egito milagre irmaos deserto animal~ profeta~',
  ),
  P(
    'miria',
    'Miriã',
    'Êxodo 15:20-21; Números 12',
    'Profetisa, irmã de Moisés e Arão. Cantou e dançou com tamborim depois da travessia do mar.',
    'mulher exo profeta egito agua musico irmaos deserto',
  ),
  P(
    'farao',
    'Faraó do Êxodo',
    'Êxodo 5–14',
    'Rei do Egito que endureceu o coração e não deixou o povo de Israel sair, até as dez pragas. Seu exército foi coberto pelo mar.',
    'exo rei estrangeiro vilao egito palacio agua morte_violenta',
  ),
  // ---- Josué e juízes
  P('josue', 'Josué', 'Números 13:16; Josué 3; 6; 10', 'Sucessor de Moisés. Seu nome era Oseias. Atravessou o Jordão e conduziu a conquista de Jericó.', 'con batalha milagre agua nome anjo~ livro'),
  P('raabe', 'Raabe', 'Josué 2; 6:25; Mateus 1:5', 'Mulher de Jericó que escondeu os espias de Israel e foi poupada com sua família.', 'mulher con estrangeiro genealogia batalha~'),
  P('debora', 'Débora', 'Juízes 4–5', 'Profetisa e juíza de Israel. Chamou Baraque para a batalha e cantou a vitória.', 'mulher con juiz profeta batalha musico'),
  P('gideao', 'Gideão', 'Juízes 6–7', 'Chamado pelo Anjo do Senhor, pediu sinais com um velo de lã e venceu os midianitas com apenas trezentos homens.', 'con juiz batalha anjo milagre~ nome~'),
  P(
    'sansao',
    'Sansão',
    'Juízes 13–16',
    'Juiz de Israel de força extraordinária: matou um leão, derrotou filisteus. Traído por Dalila, foi preso e, no fim, derrubou o templo de Dagom.',
    'con juiz forca batalha traicao preso anjo animal morte_violenta',
  ),
  P(
    'dalila',
    'Dalila',
    'Juízes 16:4-21',
    'Mulher do vale de Soreque que, por prata, descobriu o segredo da força de Sansão e o entregou aos filisteus.',
    'mulher con traicao vilao dinheiro estrangeiro~',
  ),
  P(
    'rute',
    'Rute',
    'Rute 1–4; Mateus 1:5',
    'Moabita, ficou com sua sogra Noemi: “o teu Deus será o meu Deus”. Casou-se com Boaz e foi bisavó do rei Davi.',
    'mulher con estrangeiro genealogia livro comida~',
  ),
  P('noemi', 'Noemi', 'Rute 1:20', 'Sogra de Rute. Depois de perder o marido e os filhos, pediu para ser chamada Mara.', 'mulher con nome~'),
  P('boaz', 'Boaz', 'Rute 2–4; Mateus 1:5', 'Homem rico de Belém que acolheu Rute em seus campos e se casou com ela. Bisavô de Davi.', 'con genealogia dinheiro comida~'),
  P('ana', 'Ana, mãe de Samuel', '1 Samuel 1–2', 'Orou com amargura em Siló pedindo um filho. Deus a ouviu e ela consagrou Samuel ao Senhor.', 'mulher con'),
  P('samuel', 'Samuel', '1 Samuel 3; 7:15; 16', 'Chamado por Deus ainda menino. Profeta e juiz de Israel, ungiu Saul e Davi como reis.', 'con reis~ juiz profeta livro sacerdote~'),
  // ---- Reino
  P('saul', 'Saul', '1 Samuel 9–31', 'Primeiro rei de Israel. Desobedeceu a Deus, perseguiu Davi e morreu na batalha do monte Gilboa.', 'reis rei batalha morte_violenta palacio vilao~ monte~'),
  P(
    'davi',
    'Davi',
    '1 Samuel 16–17; 2 Samuel 5; Mateus 1:6',
    'Pastor de Belém que venceu Golias. Tocava harpa, escreveu salmos e tornou-se rei em Jerusalém.',
    'reis rei pastor batalha musico escreveu genealogia animal palacio jerusalem profeta~ irmaos~',
  ),
  P(
    'golias',
    'Golias',
    '1 Samuel 17',
    'Gigante filisteu de Gate que desafiou o exército de Israel e foi derrubado por uma pedra da funda de Davi.',
    'reis estrangeiro vilao forca batalha morte_violenta',
  ),
  P('jonatas', 'Jônatas', '1 Samuel 18–20; 31:2', 'Filho do rei Saul e grande amigo de Davi. Morreu em batalha com seu pai.', 'reis batalha morte_violenta palacio'),
  P('bateseba', 'Bate-Seba', '2 Samuel 11–12; 1 Reis 1; Mateus 1:6', 'Esposa de Urias e depois do rei Davi. Mãe do rei Salomão.', 'mulher reis genealogia palacio jerusalem rei~'),
  P(
    'salomao',
    'Salomão',
    '1 Reis 3; 6; 10',
    'Filho de Davi. Pediu a Deus sabedoria num sonho, construiu o templo em Jerusalém e foi muito rico.',
    'reis rei sabio escreveu sonho construcao palacio genealogia jerusalem dinheiro',
  ),
  P(
    'elias',
    'Elias',
    '1 Reis 17–19; 2 Reis 2',
    'Profeta que foi alimentado por corvos, desafiou os profetas de Baal no monte Carmelo e subiu ao céu num redemoinho, com um carro de fogo.',
    'reis profeta milagre fogo monte ceu deserto anjo animal~ agua~',
  ),
  P('eliseu', 'Eliseu', '2 Reis 2–5', 'Discípulo e sucessor de Elias. Dividiu o Jordão com o manto e Deus curou Naamã por meio dele.', 'reis profeta milagre agua animal~'),
  P(
    'jezabel',
    'Jezabel',
    '1 Reis 16:31; 19:2; 2 Reis 9:33',
    'Rainha, filha do rei dos sidônios e esposa de Acabe. Perseguiu os profetas do Senhor.',
    'mulher reis rei vilao estrangeiro palacio morte_violenta',
  ),
  P(
    'jonas',
    'Jonas',
    'Jonas 1–4; 2 Reis 14:25',
    'Profeta que fugiu da ordem de pregar em Nínive, foi engolido por um grande peixe e depois obedeceu.',
    'reis profeta agua animal livro milagre~ estrangeiro~',
  ),
  P(
    'isaias',
    'Isaías',
    'Isaías 6; 2 Reis 19–20',
    'Profeta em Jerusalém. Viu o Senhor num alto trono e um serafim tocou seus lábios com uma brasa.',
    'reis profeta escreveu livro sonho anjo jerusalem fogo~',
  ),
  P(
    'jeremias',
    'Jeremias',
    'Jeremias 1; 37–43',
    'Profeta chamado ainda jovem. Anunciou a queda de Jerusalém, foi preso numa cisterna e acabou levado ao Egito.',
    'reis exi~ profeta escreveu livro preso egito jerusalem',
  ),
  // ---- Exílio
  P('ezequiel', 'Ezequiel', 'Ezequiel 1:3; 37', 'Sacerdote e profeta no exílio, junto ao rio Quebar. Teve a visão do vale de ossos secos.', 'exi profeta sacerdote escreveu livro sonho'),
  P(
    'daniel',
    'Daniel',
    'Daniel 1:7; 2; 6; Mateus 24:15',
    'Levado à Babilônia, recebeu o nome Beltessazar. Interpretou sonhos do rei e foi salvo na cova dos leões.',
    'exi profeta palacio sonho animal nome livro sabio anjo estrangeiro~ escreveu~',
  ),
  P(
    'nabucodonosor',
    'Nabucodonosor',
    'Daniel 2–4',
    'Rei da Babilônia. Teve sonhos interpretados por Daniel e mandou lançar três jovens na fornalha ardente.',
    'exi rei estrangeiro vilao sonho palacio fogo animal~',
  ),
  P(
    'ester',
    'Ester',
    'Ester 2:7; 4:16; 9',
    'Jovem judia chamada Hadassa que se tornou rainha da Pérsia e arriscou a vida para salvar o seu povo. Origem da festa de Purim.',
    'mulher exi rei palacio livro nome festa',
  ),
  P('mordecai', 'Mordecai', 'Ester 2–10', 'Primo de Ester que a criou. Descobriu uma conspiração contra o rei e foi honrado no lugar de Hamã.', 'exi palacio festa'),
  P('neemias', 'Neemias', 'Neemias 1–6', 'Copeiro do rei da Pérsia que voltou a Jerusalém e reconstruiu os muros da cidade.', 'exi construcao livro palacio jerusalem escreveu~'),
  P('jo', 'Jó', 'Jó 1–2; 42', 'Homem íntegro e rico da terra de Uz que perdeu tudo, permaneceu fiel a Deus e foi restaurado.', 'at livro dinheiro estrangeiro~'),
  // ---- Evangelhos
  P(
    'herodes',
    'Herodes, o Grande',
    'Mateus 2',
    'Rei da Judeia quando Jesus nasceu. Recebeu os magos e mandou matar os meninos de Belém.',
    'jes rei vilao palacio morte_violenta jerusalem familia_jesus~',
  ),
  P(
    'maria',
    'Maria, mãe de Jesus',
    'Lucas 1:26-38; Mateus 1:16; 2:14',
    'Jovem de Nazaré a quem o anjo Gabriel anunciou que seria mãe do Filho de Deus.',
    'mulher jes anjo genealogia familia_jesus egito',
  ),
  P(
    'jose_carp',
    'José, esposo de Maria',
    'Mateus 1:18-25; 2:13',
    'Carpinteiro, descendente de Davi. Avisado em sonhos por um anjo, recebeu Maria e fugiu com a família para o Egito.',
    'jes anjo sonho genealogia familia_jesus egito construcao~',
  ),
  P('zacarias', 'Zacarias', 'Lucas 1:5-22', 'Sacerdote, marido de Isabel. Não creu no anjo Gabriel e ficou mudo até o nascimento de João.', 'jes sacerdote anjo idade duvida familia_jesus~'),
  P('isabel', 'Isabel', 'Lucas 1:5-45', 'Parenta de Maria. Já idosa, foi mãe de João Batista.', 'mulher jes idade familia_jesus anjo~'),
  P(
    'joao_batista',
    'João Batista',
    'Mateus 3; 14:1-12; Lucas 1',
    'Profeta no deserto que batizava no Jordão. Batizou Jesus, foi preso e decapitado por ordem de Herodes Antipas.',
    'jes profeta agua deserto preso morte_violenta familia_jesus~ comida~ anjo~',
  ),
  P(
    'jesus',
    'Jesus',
    'Evangelhos; Atos 1:9',
    'O Filho de Deus. Nasceu em Belém, fez milagres, foi traído, crucificado em Jerusalém, ressuscitou ao terceiro dia e subiu ao céu.',
    'jes milagre agua monte genealogia rei sacerdote profeta preso morte_violenta traicao ressuscitado ceu egito jerusalem anjo deserto pastor~ construcao~ familia_jesus~ comida~',
  ),
  P(
    'pedro',
    'Pedro',
    'Mateus 14:29; Lucas 22:57; João 1:42; Atos 12',
    'Pescador chamado Simão a quem Jesus deu o nome de Pedro. Andou sobre as águas, negou Jesus três vezes e foi solto da prisão por um anjo.',
    'jes igr apostolo pescador agua milagre nome preso escreveu anjo duvida irmaos jerusalem livro',
  ),
  P('andre', 'André', 'João 1:40-42; 6:8-9', 'Pescador, irmão de Pedro, que levou o irmão até Jesus.', 'jes apostolo pescador irmaos comida~'),
  P(
    'joao_ap',
    'João, o apóstolo',
    'Marcos 1:19; Apocalipse 1:1-9',
    'Pescador, filho de Zebedeu e irmão de Tiago. Recebeu as visões do Apocalipse na ilha de Patmos.',
    'jes igr apostolo pescador escreveu sonho irmaos monte preso~ livro',
  ),
  P('tiago', 'Tiago, filho de Zebedeu', 'Marcos 1:19; Atos 12:2', 'Pescador, irmão de João. Foi morto à espada por ordem de Herodes.', 'jes igr apostolo pescador irmaos morte_violenta monte livro~'),
  P('mateus', 'Mateus', 'Mateus 9:9; 10:3', 'Cobrador de impostos chamado por Jesus junto à coletoria.', 'jes apostolo dinheiro nome~ escreveu~ comida~ livro'),
  P('tome', 'Tomé', 'João 20:24-29', 'Apóstolo que disse que só creria vendo as marcas dos cravos. Ao ver Jesus ressuscitado: “Senhor meu e Deus meu!”', 'jes apostolo duvida ressuscitado~'),
  P('judas', 'Judas Iscariotes', 'Mateus 26:14-16; 27:3-5', 'Apóstolo que traiu Jesus por trinta moedas de prata.', 'jes apostolo traicao vilao dinheiro comida~ morte_violenta~ livro~'),
  P('lazaro', 'Lázaro', 'João 11–12', 'Irmão de Marta e Maria, em Betânia. Jesus o ressuscitou depois de quatro dias no túmulo.', 'jes ressuscitado irmaos milagre comida~'),
  P('marta', 'Marta', 'Lucas 10:38-42; João 11', 'Irmã de Maria e Lázaro, de Betânia. Andava ocupada servindo quando recebeu Jesus em casa.', 'mulher jes irmaos comida'),
  P('maria_madalena', 'Maria Madalena', 'Lucas 8:2; João 20:1-18', 'Seguidora de Jesus. Foi ao túmulo, viu anjos e foi a primeira a ver Jesus ressuscitado.', 'mulher jes anjo ressuscitado jerusalem'),
  P('zaqueu', 'Zaqueu', 'Lucas 19:1-10', 'Chefe dos cobradores de impostos em Jericó, homem rico e de baixa estatura que subiu numa árvore para ver Jesus.', 'jes dinheiro comida~'),
  P('nicodemos', 'Nicodemos', 'João 3; 19:39', 'Fariseu e mestre de Israel que visitou Jesus à noite e ouviu sobre nascer de novo.', 'jes jerusalem'),
  P(
    'pilatos',
    'Pôncio Pilatos',
    'Mateus 27; João 18–19',
    'Governador romano da Judeia que lavou as mãos e entregou Jesus para ser crucificado.',
    'jes igr~ estrangeiro jerusalem palacio vilao~ morte_violenta~',
  ),
  // ---- Igreja primitiva
  P(
    'paulo',
    'Paulo',
    'Atos 9; 13:9; 27; Romanos 1:1',
    'Chamado Saulo, perseguia a igreja até ver Jesus no caminho de Damasco. Apóstolo e missionário, escreveu muitas cartas e enfrentou prisões e um naufrágio.',
    'igr apostolo nome escreveu preso agua milagre sonho vilao~ animal~ jerusalem~',
  ),
  P('barnabe', 'Barnabé', 'Atos 4:36; 11; 13', 'José, a quem os apóstolos chamaram Barnabé, “filho da consolação”. Companheiro de Paulo nas viagens.', 'igr nome dinheiro~'),
  P('estevao', 'Estêvão', 'Atos 6–7', 'Cheio de graça e poder, fazia sinais entre o povo. Viu o céu aberto e foi morto a pedradas.', 'igr milagre morte_violenta sonho jerusalem'),
  P('timoteo', 'Timóteo', 'Atos 16:1; 1 Timóteo 1:2', 'Jovem discípulo, companheiro de Paulo, a quem foram escritas duas cartas.', 'igr livro'),
  P('lucas', 'Lucas', 'Colossenses 4:14; 2 Timóteo 4:11', 'O médico amado, companheiro de Paulo.', 'igr escreveu~ livro'),

  // ---- Acontecimentos
  E('criacao', 'A Criação', 'Gênesis 1–2', 'Deus cria os céus, a terra, os animais e o ser humano em seis dias e descansa no sétimo.', 'ori milagre animal agua~'),
  E('queda', 'A queda no Éden', 'Gênesis 3', 'A serpente engana Eva; ela e Adão comem do fruto proibido e são expulsos do jardim.', 'ori animal comida vilao'),
  E(
    'diluvio',
    'O Dilúvio',
    'Gênesis 6–9',
    'As águas cobrem a terra; Noé, sua família e os animais são salvos na arca. Deus põe o arco-íris como sinal.',
    'ori agua animal construcao milagre morte_violenta',
  ),
  E('babel', 'A Torre de Babel', 'Gênesis 11:1-9', 'Os homens constroem uma torre até o céu; Deus confunde a língua deles e os espalha pela terra.', 'ori construcao'),
  E('sodoma', 'A destruição de Sodoma', 'Gênesis 19', 'Anjos tiram Ló da cidade antes que o Senhor faça chover fogo e enxofre sobre Sodoma e Gomorra.', 'pat fogo anjo morte_violenta'),
  E('moria', 'O sacrifício de Isaque', 'Gênesis 22', 'Abraão é provado no monte Moriá; o Anjo do Senhor o detém e Deus provê um carneiro.', 'pat monte anjo animal'),
  E('escada', 'A escada de Jacó', 'Gênesis 28:10-22', 'Em sonho, Jacó vê uma escada até o céu, com anjos subindo e descendo.', 'pat sonho anjo'),
  E(
    'jose_vendido',
    'José vendido pelos irmãos',
    'Gênesis 37',
    'Por inveja, os irmãos jogam José numa cisterna e o vendem por vinte moedas de prata a mercadores que iam ao Egito.',
    'pat egito traicao irmaos dinheiro pastor~',
  ),
  E(
    'sarca',
    'A sarça ardente',
    'Êxodo 3',
    'No monte Horebe, o Anjo do Senhor aparece a Moisés numa chama de fogo, no meio de uma sarça que não se consumia.',
    'exo fogo monte anjo deserto milagre pastor~',
  ),
  E(
    'pragas',
    'As dez pragas do Egito',
    'Êxodo 7–12',
    'Água em sangue, rãs, piolhos, moscas, peste, úlceras, granizo, gafanhotos, trevas e a morte dos primogênitos.',
    'exo egito milagre animal agua morte_violenta vilao rei estrangeiro',
  ),
  E(
    'pascoa',
    'A primeira Páscoa',
    'Êxodo 12',
    'Cada família sacrifica um cordeiro e marca as portas com o sangue; o destruidor passa por cima das casas de Israel.',
    'exo egito festa comida animal morte_violenta',
  ),
  E(
    'mar_vermelho',
    'A travessia do mar',
    'Êxodo 14',
    'Deus abre o mar para Israel passar a pé enxuto; as águas voltam e cobrem o exército do faraó.',
    'exo agua milagre egito morte_violenta vilao rei estrangeiro batalha~',
  ),
  E('mana', 'O maná no deserto', 'Êxodo 16', 'Deus alimenta o povo no deserto com pão do céu, o maná, e com codornizes.', 'exo milagre comida deserto animal~'),
  E('mandamentos', 'Os Dez Mandamentos', 'Êxodo 19–20', 'No monte Sinai, envolto em fogo e fumaça, Deus dá a sua Lei ao povo.', 'exo monte fogo deserto'),
  E('bezerro', 'O bezerro de ouro', 'Êxodo 32', 'Enquanto Moisés está no monte, o povo faz um bezerro de ouro e o adora.', 'exo animal monte deserto festa~'),
  E('jerico', 'A queda de Jericó', 'Josué 6', 'Depois de rodear a cidade por sete dias, ao som das trombetas os muros de Jericó caem.', 'con batalha milagre morte_violenta estrangeiro~'),
  E('davi_golias', 'Davi e Golias', '1 Samuel 17', 'O jovem pastor Davi vence o gigante filisteu com uma funda e uma pedra.', 'reis batalha morte_violenta forca estrangeiro vilao pastor'),
  E('templo', 'A construção do templo', '1 Reis 6–8', 'Salomão constrói em Jerusalém a casa do Senhor, coberta de ouro, e a dedica com oração.', 'reis construcao jerusalem rei dinheiro~ festa~'),
  E('carmelo', 'Elias no monte Carmelo', '1 Reis 18', 'Elias desafia os profetas de Baal; fogo do Senhor cai do céu e consome o sacrifício.', 'reis fogo monte milagre vilao agua~'),
  E('carro_fogo', 'Elias levado ao céu', '2 Reis 2', 'Um carro de fogo separa Elias de Eliseu, e Elias sobe ao céu num redemoinho.', 'reis fogo ceu milagre agua'),
  E('jonas_peixe', 'Jonas e o grande peixe', 'Jonas 1–2', 'Jonas é lançado ao mar e engolido por um grande peixe, onde fica três dias e três noites.', 'reis agua animal milagre'),
  E(
    'fornalha',
    'A fornalha ardente',
    'Daniel 3',
    'Três jovens não adoram a estátua do rei e são lançados na fornalha; um quarto homem aparece com eles e eles saem ilesos.',
    'exi fogo milagre anjo rei estrangeiro vilao',
  ),
  E('cova_leoes', 'Daniel na cova dos leões', 'Daniel 6', 'Por orar a Deus, Daniel é lançado aos leões; Deus envia o seu anjo e fecha a boca dos leões.', 'exi animal milagre anjo rei estrangeiro~'),
  E(
    'purim',
    'Ester salva o seu povo',
    'Ester 4–9',
    'A rainha Ester se apresenta ao rei sem ser chamada e desmascara Hamã. A salvação é lembrada na festa de Purim.',
    'exi palacio festa vilao rei comida morte_violenta~',
  ),
  E('muros', 'A reconstrução dos muros', 'Neemias 2–6', 'Os judeus que voltaram do exílio reconstroem os muros de Jerusalém em 52 dias, apesar da oposição.', 'exi construcao jerusalem vilao~'),
  E('anunciacao', 'A anunciação a Maria', 'Lucas 1:26-38', 'O anjo Gabriel anuncia a Maria que ela conceberá e dará à luz Jesus.', 'jes anjo familia_jesus'),
  E('nascimento', 'O nascimento de Jesus', 'Lucas 2:1-20', 'Em Belém, Jesus nasce e é deitado numa manjedoura. Anjos anunciam a pastores no campo.', 'jes anjo familia_jesus pastor'),
  E(
    'magos',
    'A visita dos magos',
    'Mateus 2:1-12',
    'Magos do oriente seguem a estrela até Jesus e oferecem ouro, incenso e mirra; avisados em sonho, voltam por outro caminho.',
    'jes estrangeiro sonho rei vilao familia_jesus dinheiro~',
  ),
  E('batismo', 'O batismo de Jesus', 'Mateus 3:13-17', 'João batiza Jesus no Jordão; o Espírito desce como pomba e uma voz diz: “Este é o meu Filho amado”.', 'jes agua animal~'),
  E('tentacao', 'A tentação no deserto', 'Mateus 4:1-11', 'Depois de quarenta dias de jejum, Jesus vence as tentações do diabo com a Palavra de Deus.', 'jes deserto monte vilao comida~'),
  E('cana', 'As bodas de Caná', 'João 2:1-11', 'Numa festa de casamento, Jesus transforma água em vinho: o seu primeiro sinal.', 'jes agua milagre festa comida'),
  E('sermao', 'O Sermão do Monte', 'Mateus 5–7', 'Jesus ensina as bem-aventuranças, o Pai Nosso e a casa sobre a rocha.', 'jes monte'),
  E('paes', 'A multiplicação dos pães', 'João 6:1-14', 'Com cinco pães e dois peixes, Jesus alimenta uma multidão de cinco mil homens.', 'jes milagre comida animal~'),
  E('sobre_aguas', 'Jesus anda sobre as águas', 'Mateus 14:22-33', 'Na tempestade, Jesus vem andando sobre o mar; Pedro anda até ele, mas afunda ao duvidar.', 'jes agua milagre duvida'),
  E('transfiguracao', 'A transfiguração', 'Mateus 17:1-8', 'Num alto monte, o rosto de Jesus resplandece como o sol e aparecem Moisés e Elias.', 'jes monte milagre~'),
  E('lazaro_ev', 'A ressurreição de Lázaro', 'João 11', 'Jesus chora, chama “Lázaro, vem para fora!”, e o morto sai do túmulo.', 'jes milagre ressuscitado irmaos'),
  E('entrada', 'A entrada em Jerusalém', 'Mateus 21:1-11', 'Jesus entra na cidade montado num jumentinho e a multidão grita “Hosana!”.', 'jes jerusalem animal rei~ festa~'),
  E('ceia', 'A Última Ceia', 'Mateus 26:17-30', 'Na Páscoa, Jesus parte o pão e dá o cálice aos discípulos e anuncia que um deles o trairá.', 'jes jerusalem comida festa traicao'),
  E(
    'crucificacao',
    'A crucificação',
    'Mateus 27; João 19',
    'Jesus é condenado por Pilatos e crucificado no Gólgota, entre dois malfeitores.',
    'jes jerusalem morte_violenta preso traicao~ vilao~ estrangeiro~',
  ),
  E('ressurreicao', 'A ressurreição de Jesus', 'Mateus 28; João 20', 'No primeiro dia da semana, o túmulo está vazio; um anjo anuncia: “Ele ressuscitou!”.', 'jes jerusalem anjo milagre ressuscitado'),
  E(
    'ascensao',
    'A ascensão',
    'Atos 1:9-12',
    'Diante dos discípulos, no monte das Oliveiras, Jesus é elevado ao céu; dois homens vestidos de branco anunciam que ele voltará.',
    'jes~ igr monte anjo~ ceu',
  ),
  E('pentecostes', 'O Pentecostes', 'Atos 2', 'O Espírito Santo desce sobre os discípulos com línguas como de fogo, e eles falam em outras línguas.', 'igr fogo festa jerusalem milagre estrangeiro~'),
  E('damasco', 'O caminho de Damasco', 'Atos 9', 'Uma luz do céu cerca Saulo; ele ouve a voz de Jesus, fica cego por três dias e depois volta a ver.', 'igr sonho milagre vilao~'),
  E('naufragio', 'O naufrágio de Paulo', 'Atos 27–28', 'Levado preso a Roma, Paulo sobrevive a um naufrágio em Malta e não sofre mal com a mordida de uma víbora.', 'igr agua preso milagre animal'),
];

/** Value of a trait for an entry: 1, 0.5 or 0 (eras and "Old Testament" are derived). */
export function traitsOf(e: Entry): Record<string, number> {
  const t: Record<string, number> = {};
  for (const tok of e.tags.split(/\s+/).filter(Boolean)) {
    const soft = tok.endsWith('~');
    t[soft ? tok.slice(0, -1) : tok] = soft ? 0.5 : 1;
  }
  const eras = ERAS.filter((k) => t[k] !== undefined);
  if (!eras.length) for (const k of ERAS) t[k] = OLD.has(k) && t.at ? 0.25 : 0;
  if (t.at === undefined) t.at = Math.max(0, ...ERAS.filter((k) => OLD.has(k)).map((k) => t[k] ?? 0));
  return t;
}

/** Traits written explicitly (only these are quoted back as "the Bible says"). */
export const written = (e: Entry, k: string) => new RegExp(`(^|\\s)${k}(~)?(\\s|$)`).test(e.tags) || k === 'pessoa' || (ERAS as readonly string[]).includes(k) || k === 'at';
