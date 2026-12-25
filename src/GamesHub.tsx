import { lazy, Suspense, useEffect } from 'react';
import { RunBanner } from './games/run/Banner';
import { GuardiaoCover } from './games/guardiao/Cover';
import { useBgm } from './games/bgm';
import { heroCard } from './games/pixel/heroes';
import { useT } from './i18n';
import { useStore } from './store';
import { applyUpdate, setSelectorCheck } from './offline';
import { Selector, type Cover } from './intro/Selector';

// Each game is downloaded only when it is opened (the offline worker still keeps them all).
const JesusRun = lazy(() => import('./games/run/JesusRun'));
const David = lazy(() => import('./games/david/David'));
const Samson = lazy(() => import('./games/samson/Samson'));
const Peter = lazy(() => import('./games/peter/Peter'));
const Noah = lazy(() => import('./games/noah/Noah'));
const Joseph = lazy(() => import('./games/joseph/Joseph'));
const Esther = lazy(() => import('./games/esther/Esther'));
const Life = lazy(() => import('./games/life/Life'));
const Guardiao = lazy(() => import('./games/guardiao/Guardiao'));
const Arena = lazy(() => import('./games/arena/Arena'));

export type GameId = 'esther' | 'joseph' | 'life' | 'peter' | 'noah' | 'samson' | 'david' | 'run' | 'guardiao' | 'arena';

export default function GamesHub({ game, setGame, onSettings, silent = false }: { game: GameId | null; setGame: (g: GameId | null) => void; onSettings: () => void; silent?: boolean }) {
  // An invite to the two-player mode goes straight to David; one to an online fight, to the Arena.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('sala')) setGame('david');
    else if (new URLSearchParams(location.search).get('luta')) setGame('arena');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const t = useT();
  const best = useStore((s) => s.best);
  const davi = useStore((s) => s.davidDone);
  const sansao = useStore((s) => s.samsonDone);
  const pedro = useStore((s) => s.peterDone);
  const noe = useStore((s) => s.noahDone);
  const vida = useStore((s) => s.lifeDone);
  const jose = useStore((s) => s.josephDone);
  const ester = useStore((s) => s.estherDone);
  // No music while the opening plays.
  useBgm(game === null && !silent ? 'menu' : null, 0);
  const back = () => setGame(null);
  // A new version downloaded meanwhile: switch to it once the player is back on the selector.
  setSelectorCheck(() => game === null);
  useEffect(() => {
    if (game === null) applyUpdate();
  }, [game]);
  if (game) {
    const G = { david: David, samson: Samson, peter: Peter, noah: Noah, joseph: Joseph, esther: Esther, life: Life, run: JesusRun, guardiao: Guardiao, arena: Arena }[game];
    return (
      <Suspense fallback={<Loading />}>
        <G onBack={back} />
      </Suspense>
    );
  }

  const img = (src: string) => <img src={src} alt="" loading="lazy" decoding="async" />;
  const covers: Cover[] = [
    {
      id: 'life',
      title: 'Jesus: o caminho',
      tag: 'Modo história',
      blurb: '11 capítulos do batismo à ressurreição: o deserto, Caná, o paralítico, os pães, a tempestade, Lázaro e o túmulo vazio.',
      art: img(heroCard('jesus')),
      progress: `${vida.length}/11`,
      onPlay: () => setGame('life'),
    },
    {
      id: 'run',
      title: t('game.run'),
      tag: 'Corrida',
      blurb: t('games.run'),
      art: <RunBanner />,
      progress: `${best.jesusRun ?? 0} m`,
      onPlay: () => setGame('run'),
    },
    {
      id: 'david',
      title: 'Davi',
      tag: 'Modo história',
      blurb: 'O pastor de Belém: ovelhas, o leão, a harpa do rei, Golias e a amizade com Jônatas. Tem modo em dupla!',
      art: img(heroCard('davi')),
      progress: `${davi.length}/6`,
      onPlay: () => setGame('david'),
    },
    {
      id: 'samson',
      title: 'Sansão',
      tag: 'Modo história',
      blurb: 'A força que vem de Deus: o leão, as raposas, as portas de Gaza e o templo.',
      art: img(heroCard('sansao')),
      progress: `${sansao.length}/6`,
      onPlay: () => setGame('samson'),
    },
    {
      id: 'peter',
      title: 'Pedro',
      tag: 'Modo história',
      blurb: 'O pescador que andou sobre as águas, negou, chorou e foi restaurado.',
      art: img(heroCard('pedro')),
      progress: `${pedro.length}/6`,
      onPlay: () => setGame('peter'),
    },
    {
      id: 'joseph',
      title: 'José',
      tag: 'Modo história',
      blurb: 'Dos sonhos à cisterna, da prisão ao palácio do Egito: Deus transforma o mal em bem.',
      art: img(heroCard('jose')),
      progress: `${jose.length}/7`,
      onPlay: () => setGame('joseph'),
    },
    { id: 'noah', title: 'Noé', tag: 'Modo história', blurb: 'A arca, os animais e o arco-íris.', art: img(heroCard('noe')), progress: `${noe.length}/5`, wip: true, onPlay: () => undefined },
    {
      id: 'esther',
      title: 'Ester',
      tag: 'Modo história',
      blurb: 'A rainha corajosa que salvou o seu povo.',
      art: img(heroCard('ester')),
      progress: `${ester.length}/10`,
      wip: true,
      onPlay: () => undefined,
    },
    {
      id: 'guardiao',
      title: 'Guardião da Palavra',
      tag: 'Adivinhação',
      blurb: 'Pense num personagem ou acontecimento da Bíblia: o Guardião descobre com perguntas!',
      progress: null,
      art: <GuardiaoCover />,
      onPlay: () => setGame('guardiao'),
    },
    {
      id: 'arena',
      title: 'Arena do Bem contra o Mal',
      tag: 'Luta',
      blurb: 'Escolha um herói da Bíblia e vença os inimigos do bem num torneio de luta até o rei das trevas.',
      progress: best.arena ? `${best.arena}/5` : null,
      art: img('/media/arena/capa.webp'),
      titled: true,
      onPlay: () => setGame('arena'),
    },
  ];
  // Biblical chronology: Genesis (Noah, Joseph), Judges (Samson), Samuel (David), Esther, the
  // Gospels (Jesus and his run), then Peter (Gospels and Acts). The whole-Bible game comes first, so it is the cover the
  // selector opens on.
  const CHRONO = ['guardiao', 'arena', 'noah', 'joseph', 'samson', 'david', 'esther', 'life', 'run', 'peter'];
  covers.sort((a, b) => CHRONO.indexOf(a.id) - CHRONO.indexOf(b.id));
  return (
    <Selector covers={covers} onSettings={onSettings} footer={<p className="shrink-0 px-3 pb-1 text-center text-[10px] text-white/45">Músicas: Purrple Cat (purrplecat.com), licença CC BY 4.0.</p>} />
  );
}

function Loading() {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-[#050a24]">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-[#e8b830] border-t-transparent" aria-label="Carregando" />
    </div>
  );
}
