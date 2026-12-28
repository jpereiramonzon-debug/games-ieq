/**
 * Guardião da Palavra: an Akinator-style game. The player thinks of a biblical person or event;
 * the Guardian asks questions, guesses, and shows what the Scripture says about the answer.
 *
 * Motion (after the rules of the animation skills: never still, whip transitions, impacts are a
 * burst + shake + flash, soft contact shadow): the Guardian breathes and sways, every pose change
 * is a quick squash-and-stretch "whip", the camera drifts slowly, a rune circle turns under his
 * feet and dust motes rise through the light.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, RotateCcw, Search, Undo2, X } from 'lucide-react';
import { engine } from '../../audio/engine';
import { useBgm } from '../bgm';
import { enterFullscreen } from '../../ui/fullscreen';
import { cx } from '../../ui/kit';
import { PixelTitle } from '../../ui/PixelTitle';
import { ENTRIES, QUESTIONS, written, type Entry } from './data';
import { conflicts, MAX_QUESTIONS, nextQuestion, posterior, shouldGuess, val, type Answer, type State } from './engine';
import { startParticles, type Particles } from './particles';

export const GUARDIAN = '/media/guardiao/';
export type Pose =
  | 'acenando'
  | 'segredo'
  | 'pensando'
  | 'lendo'
  | 'atencao'
  | 'escrevendo'
  | 'lupa'
  | 'desconfiado'
  | 'mente'
  | 'eureka'
  | 'ampulheta'
  | 'ombros'
  | 'apontando'
  | 'revelacao'
  | 'comemora'
  | 'aplaudindo'
  | 'risada'
  | 'facepalm'
  | 'espere'
  | 'gratidao'
  | 'ops'
  | 'surpreso'
  | 'confuso'
  | 'bracos';
const ALL_POSES: Pose[] = [
  'acenando',
  'segredo',
  'pensando',
  'lendo',
  'atencao',
  'escrevendo',
  'lupa',
  'desconfiado',
  'mente',
  'eureka',
  'ampulheta',
  'ombros',
  'apontando',
  'revelacao',
  'comemora',
  'aplaudindo',
  'risada',
  'facepalm',
  'espere',
  'gratidao',
  'ops',
  'surpreso',
  'confuso',
  'bracos',
];

/**
 * Where the golden buckle is in the pictures shown after a right guess: picture width and height,
 * then the buckle's centre and radius (all in pixels of the picture). Measure again if they change.
 */
const BUCKLE: Partial<Record<Pose, [number, number, number, number, number]>> = {
  comemora: [405, 510, 203, 273, 17],
  aplaudindo: [282, 499, 168.5, 283.5, 15.5],
  risada: [314, 501, 172.5, 262, 16.5],
};

/** The buckle in the units of the particles: from his feet, 1 = his height. */
const buckleAt = (pose: Pose): [number, number] => {
  const [w, h, x, y] = BUCKLE[pose] ?? [1, 1, 0.5, 0.54, 0];
  return [(x - w / 2) / h, 1 - y / h];
};

const QTEXT = new Map(QUESTIONS.map((q) => [q.k, q.q]));
const ANSWERS: { a: Answer; label: string; key: string }[] = [
  { a: 1, label: 'Sim', key: '1' },
  { a: 0, label: 'Não', key: '2' },
  { a: 0.75, label: 'Provavelmente sim', key: '3' },
  { a: 0.25, label: 'Provavelmente não', key: '4' },
  { a: null, label: 'Não sei', key: '5' },
];
const answerLabel = (a: Answer) => ANSWERS.find((x) => x.a === a)!.label;
const truth = (v: number) => (v >= 1 ? 'Sim' : v <= 0 ? 'Não' : 'Em parte');

type Phase = 'intro' | 'ask' | 'think' | 'guess' | 'won' | 'wrong' | 'lost' | 'told';

/** Poses while asking, from unsure to almost sure. */
const ASKING: Pose[][] = [
  ['pensando', 'lendo', 'atencao', 'escrevendo', 'confuso'],
  ['lupa', 'desconfiado', 'atencao', 'lendo'],
  ['mente', 'eureka', 'lupa'],
];

export default function Guardiao({ onBack }: { onBack: () => void }) {
  useBgm('enigma', 1);
  const [phase, setPhase] = useState<Phase>('intro');
  const [st, setSt] = useState<State>({ steps: [], rejected: [] });
  const [q, setQ] = useState<string | null>(null);
  const [guess, setGuess] = useState<Entry | null>(null);
  const [pose, setPose] = useState<Pose>('acenando');
  const [impact, setImpact] = useState(0);
  const [told, setTold] = useState<Entry | 'none' | null>(null);
  const timers = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // All poses are fetched up front so a change never waits for the network.
  useEffect(() => {
    for (const p of ALL_POSES) new Image().src = `${GUARDIAN}${p}.webp`;
    later(1400, () => setPose((p) => (p === 'acenando' ? 'segredo' : p)));
  }, []);

  const post = useMemo(() => posterior(st), [st]);
  const lead = post[0]?.p ?? 0;

  const askNext = useCallback((s: State) => {
    const p = posterior(s);
    if (shouldGuess(s, p) && p[0].p > 0) {
      engine.fx('riser');
      setGuess(p[0].e);
      setPose('apontando');
      setPhase('guess');
      later(650, () => {
        setPose('revelacao');
        setImpact((n) => n + 1);
        engine.fx('impact');
      });
      return;
    }
    const k = nextQuestion(s, p);
    if (!k) {
      setPhase('lost');
      setPose('gratidao');
      return;
    }
    const band = p[0].p > 0.55 ? 2 : p[0].p > 0.2 ? 1 : 0;
    const set = ASKING[band];
    setPose(set[s.steps.length % set.length]);
    setQ(k);
    setPhase('ask');
  }, []);

  const start = () => {
    engine.init();
    enterFullscreen();
    const s = { steps: [], rejected: [] };
    setSt(s);
    setGuess(null);
    setTold(null);
    askNext(s);
  };

  const answer = (a: Answer) => {
    if (phase !== 'ask' || !q) return;
    engine.sfx(a === null ? 'bump' : 'coin');
    const s = { ...st, steps: [...st.steps, { k: q, a }] };
    setSt(s);
    setPhase('think');
    setPose(a === null ? 'ombros' : s.steps.length % 2 ? 'escrevendo' : 'ampulheta');
    later(a === null ? 650 : 520, () => askNext(s));
  };

  const undo = () => {
    if (!st.steps.length || phase !== 'ask') return;
    engine.sfx('bump');
    const s = { ...st, steps: st.steps.slice(0, -1) };
    setSt(s);
    setPose('ops');
    later(450, () => {
      setQ(st.steps[st.steps.length - 1].k);
      setPose('atencao');
    });
  };

  const right = () => {
    engine.sfx('yay');
    engine.fx('chimes');
    setPhase('won');
    setPose('comemora');
    setImpact((n) => n + 1);
    later(1600, () => setPose('aplaudindo'));
    later(3400, () => setPose('risada'));
  };

  const wrong = () => {
    engine.sfx('sad');
    const s = { ...st, rejected: [...st.rejected, guess!.id] };
    setSt(s);
    setPhase('wrong');
    setPose('facepalm');
    later(1100, () => {
      setPose('espere');
      if (s.rejected.length >= 3 || s.steps.length >= MAX_QUESTIONS + 8) {
        later(700, () => {
          setPhase('lost');
          setPose('gratidao');
        });
      } else later(800, () => askNext(s));
    });
  };

  // Keyboard: 1-5 answer, S / N, Backspace undo, Enter to start or confirm.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (phase === 'ask') {
        const m = ANSWERS.find((x) => x.key === e.key) ?? (e.key.toLowerCase() === 's' ? ANSWERS[0] : e.key.toLowerCase() === 'n' ? ANSWERS[1] : null);
        if (m) answer(m.a);
        else if (e.key === 'Backspace') undo();
      } else if (phase === 'intro' && e.key === 'Enter') start();
      else if (phase === 'guess' && e.key.toLowerCase() === 's') right();
      else if (phase === 'guess' && e.key.toLowerCase() === 'n') wrong();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const exit = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    onBack();
  };

  // Impact: a short camera shake (the flash and the sparks are drawn below).
  const screen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!impact || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    screen.current?.animate(
      [0, -6, 5, -4, 3, -1, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 2 : -2}px)` })),
      { duration: 420, easing: 'ease-out' },
    );
  }, [impact]);

  // GPU sunbeams, dust and sparks: they follow his gestures, the impacts and the light.
  const dustBack = useRef<HTMLCanvasElement>(null);
  const dustFront = useRef<HTMLCanvasElement>(null);
  const dust = useRef<Particles | null>(null);
  const [plain, setPlain] = useState(false); // no WebGL2: simple motes instead
  const glow = phase === 'guess' || phase === 'won' ? 1 : Math.min(1, 0.25 + lead);
  useEffect(() => {
    const d = startParticles(dustBack.current!, dustFront.current!, screen.current!.querySelector<HTMLElement>('.gd-figure')!);
    dust.current = d;
    if (!d) setPlain(true);
    return () => {
      d?.stop();
      dust.current = null;
    };
  }, []);
  useEffect(() => dust.current?.glow(glow), [glow]);
  useEffect(() => {
    dust.current?.pose(`${GUARDIAN}${pose}.webp`);
    dust.current?.buckle(phase === 'won' ? buckleAt(pose) : null);
  }, [pose, phase]);
  useEffect(() => {
    if (impact) dust.current?.burst(...(phase === 'won' ? buckleAt(pose) : ([0, 0.62] as [number, number])));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new impact throws sparks
  }, [impact]);

  return createPortal(
    <div ref={screen} className="gd-screen fixed inset-0 z-40 overflow-hidden text-[#2b1808]">
      <Backdrop dust={dustBack} plain={plain} />
      <div className="relative z-10 grid h-full grid-rows-[minmax(0,44%)_1fr] landscape:grid-cols-[minmax(0,42%)_1fr] landscape:grid-rows-1">
        <Stage pose={pose} impact={impact} won={phase === 'won'} glow={glow} />
        <canvas ref={dustFront} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
        <section
          className="relative flex min-h-0 flex-col gap-2 overflow-y-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 landscape:justify-center landscape:py-3 landscape:pr-[max(0.75rem,env(safe-area-inset-right))]"
          aria-live="polite"
        >
          {phase === 'intro' && <Intro onStart={start} />}
          {(phase === 'ask' || phase === 'think') && q && (
            <Asking
              n={st.steps.length + (phase === 'ask' ? 1 : 0)}
              q={QTEXT.get(q)!}
              qkey={q + st.steps.length}
              lead={lead}
              busy={phase === 'think'}
              onAnswer={answer}
              onUndo={st.steps.length ? undo : undefined}
            />
          )}
          {(phase === 'guess' || phase === 'wrong') && guess && <Guess e={guess} n={st.steps.length} wrongNow={phase === 'wrong'} onRight={right} onWrong={wrong} />}
          {phase === 'won' && guess && <Reveal e={guess} title="Acertei!" n={st.steps.length} onAgain={start} onExit={exit} />}
          {phase === 'lost' && (
            <Picker
              onPick={(e) => {
                setTold(e);
                setPhase('told');
                setPose(e === 'none' ? 'ops' : 'lendo');
                if (e !== 'none') later(1500, () => setPose('gratidao'));
              }}
            />
          )}
          {phase === 'told' && told && <Told e={told} st={st} onAgain={start} onExit={exit} />}
        </section>
      </div>
      <button
        onClick={exit}
        aria-label="Sair"
        className="rpg-wood absolute left-[max(0.5rem,env(safe-area-inset-left))] top-[max(0.5rem,env(safe-area-inset-top))] z-20 grid h-10 w-10 place-items-center"
      >
        <X size={18} />
      </button>
      {impact > 0 && <div key={impact} className="gd-flash pointer-events-none absolute inset-0 z-30" aria-hidden />}
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ scene

/** Night-blue temple light, a slow camera drift and dust in the air (see particles.ts). */
function Backdrop({ dust, plain }: { dust: RefObject<HTMLCanvasElement | null>; plain: boolean }) {
  return (
    <div className="gd-backdrop absolute inset-0" aria-hidden>
      <div className="gd-drift absolute inset-[-4%]">
        <div className="gd-arches absolute inset-0" />
      </div>
      <canvas ref={dust} className="absolute inset-0 h-full w-full" />
      {plain && <Motes />}
    </div>
  );
}

/** Simple rising motes, for devices without WebGL2. */
function Motes() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motes = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.9, ph: i * 1.7 }));
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 33) return;
      last = t;
      const W = (cv.width = Math.ceil(innerWidth / 3));
      const H = (cv.height = Math.ceil(innerHeight / 3));
      g.clearRect(0, 0, W, H);
      for (const m of motes) {
        const y = (((m.y - (still ? 0 : t / 26000) * m.s) % 1) + 1) % 1;
        const x = m.x + Math.sin(t / 2400 + m.ph) * 0.01;
        const a = 0.35 + 0.35 * Math.sin(t / 700 + m.ph);
        g.fillStyle = `rgba(255,214,120,${a})`;
        g.fillRect(Math.round(x * W), Math.round(y * H), m.s > 1 ? 2 : 1, m.s > 1 ? 2 : 1);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="pixelated absolute inset-0 h-full w-full" />;
}

/** The Guardian: idle breathing, whip pose changes, a rune circle and his shadow on the floor. */
function Stage({ pose, impact, glow, won }: { pose: Pose; impact: number; glow: number; won: boolean }) {
  const [shown, setShown] = useState<{ cur: Pose; prev: Pose | null; n: number }>({ cur: pose, prev: null, n: 0 });
  useEffect(() => {
    setShown((s) => (s.cur === pose ? s : { cur: pose, prev: s.cur, n: s.n + 1 }));
    // The fast part is over: drop the old picture and the motion blur.
    const t = window.setTimeout(() => setShown((s) => (s.prev ? { ...s, prev: null } : s)), 240);
    return () => clearTimeout(t);
  }, [pose]);
  return (
    <div className="relative flex min-h-0 items-end justify-center" style={{ '--glow': glow } as CSSProperties}>
      <div className="gd-halo absolute left-1/2 top-[8%] aspect-square w-[min(90%,60vh)] -translate-x-1/2 rounded-full" aria-hidden />
      <div className="gd-figure relative mb-[4%] h-[94%] w-full">
        <div className="gd-runes absolute bottom-[-1%] left-1/2 aspect-square w-[min(80%,44vh)] -translate-x-1/2" aria-hidden>
          <Runes />
        </div>
        <div className="gd-shadow absolute bottom-[1%] left-1/2 h-[4%] w-[34%] -translate-x-1/2 rounded-[50%]" aria-hidden />
        <div className="gd-idle absolute inset-0">
          {shown.prev && <img key={`p${shown.n}`} src={`${GUARDIAN}${shown.prev}.webp`} alt="" className="gd-char gd-out" draggable={false} />}
          {shown.prev && <Smear key={`q${shown.n}`} pose={shown.prev} move="gd-out" />}
          <img key={`c${shown.n}`} src={`${GUARDIAN}${shown.cur}.webp`} alt="O Guardião da Palavra" className={cx('gd-char', shown.n > 0 && 'gd-in')} draggable={false} />
          {shown.prev && <Smear key={`s${shown.n}`} pose={shown.cur} move="gd-in" />}
          {won && <BuckleLight key={`b${shown.n}`} pose={shown.cur} />}
        </div>
        {impact > 0 && <Burst key={impact} />}
      </div>
    </div>
  );
}

/**
 * Motion blur of a pose change, as a film camera would see it: the same movement sampled at several
 * moments while the shutter is open (1/48 s) and averaged. Every point smears along its own path, so
 * the feet, which do not move, stay sharp. The old picture is sampled ahead, so it never lingers. A soft hole over the face keeps it readable.
 */
const SAMPLES = 3;
function Smear({ pose, move }: { pose: Pose; move: 'gd-in' | 'gd-out' }) {
  return (
    <div className="gd-smear" aria-hidden>
      {Array.from({ length: SAMPLES }, (_, i) => (
        // Opacities 1/2, 1/3, 1/4... over the picture itself give every sample the same weight.
        <span key={i} style={{ opacity: 1 / (i + 2) }}>
          <img src={`${GUARDIAN}${pose}.webp`} alt="" className={cx('gd-char', move)} style={{ animationDelay: `${((move === 'gd-in' ? 1 : -1) * (i + 1) * 1000) / 48 / SAMPLES}ms` }} draggable={false} />
        </span>
      ))}
    </div>
  );
}

/** He guessed right: the buckle lights up. Drawn like the picture (same fit), so it stays on the buckle. */
function BuckleLight({ pose }: { pose: Pose }) {
  const b = BUCKLE[pose];
  if (!b) return null;
  const [w, h, x, y, r] = b;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax meet" className="gd-buckle" aria-hidden>
      <defs>
        <radialGradient id="gd-buckle-light">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset="0.16" stopColor="#ffeaa0" stopOpacity="0.8" />
          <stop offset="0.45" stopColor="#ffc64a" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffb030" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g style={{ transformOrigin: `${x}px ${y}px` }} className="gd-buckle-in">
        <g style={{ transformOrigin: `${x}px ${y}px` }} className="gd-buckle-pulse">
          <circle cx={x} cy={y} r={r * 4.6} fill="url(#gd-buckle-light)" />
          <path d={`M${x} ${y - r * 5}L${x + r * 0.22} ${y}L${x} ${y + r * 5}L${x - r * 0.22} ${y}ZM${x - r * 5} ${y}L${x} ${y - r * 0.22}L${x + r * 5} ${y}L${x} ${y + r * 0.22}Z`} fill="#fff4c0" fillOpacity="0.75" />
        </g>
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke="#ffe08a" strokeWidth={r * 0.2} style={{ transformOrigin: `${x}px ${y}px` }} className="gd-buckle-ring" />
    </svg>
  );
}

function Runes() {
  // Hebrew letters around the circle, a nod to the Scriptures' first language.
  const letters = 'אבגדהוזחטיכלמנסעפצקרשת';
  return (
    <svg viewBox="-100 -100 200 200" className="h-full w-full overflow-visible">
      <g className="gd-spin">
        <circle r="92" fill="none" stroke="#ffd25a" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="6 5" />
        {[...letters].map((ch, i) => {
          const a = (i / letters.length) * Math.PI * 2;
          return (
            <text key={i} x={Math.cos(a) * 80} y={Math.sin(a) * 80 + 4} fill="#ffe08a" fillOpacity="0.7" fontSize="11" textAnchor="middle">
              {ch}
            </text>
          );
        })}
      </g>
      <g className="gd-spin-rev">
        <circle r="66" fill="none" stroke="#ffd25a" strokeOpacity="0.45" strokeWidth="1" />
        <polygon points="0,-62 54,31 -54,31" fill="none" stroke="#ffd25a" strokeOpacity="0.35" />
        <polygon points="0,62 54,-31 -54,-31" fill="none" stroke="#ffd25a" strokeOpacity="0.35" />
      </g>
    </svg>
  );
}

/** Impact: sparks flying out from the Guardian's hands. */
function Burst() {
  const sparks = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * Math.PI * 2 + Math.random() * 0.3, d: 60 + Math.random() * 70, s: 4 + Math.random() * 6 })), []);
  return (
    <div className="pointer-events-none absolute left-1/2 top-[38%] h-0 w-0" aria-hidden>
      {sparks.map((p, i) => (
        <span
          key={i}
          className="gd-spark"
          style={{ '--dx': `${Math.cos(p.a) * p.d}px`, '--dy': `${Math.sin(p.a) * p.d}px`, width: p.s, height: p.s, animationDelay: `${i * 12}ms` } as CSSProperties}
        />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ panels

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div className="gd-unroll mx-auto flex w-full max-w-md flex-col items-center gap-3 text-center">
      <PixelTitle lines={[{ text: 'Guardião', k: 2 }, { text: 'da Palavra' }]} maxH={Math.round(Math.min(innerHeight * 0.22, 130))} sparkles />
      <div className="rpg-frame rpg-text w-full px-4 py-3 text-base leading-snug">
        {'Pense em um personagem ou num acontecimento da Bíblia e guarde segredo.'}
        <br />
        Eu vou descobrir com as minhas perguntas!
      </div>
      <button onClick={onStart} className="rpg-wood font-pixel min-h-14 w-full px-6 text-2xl">
        Já pensei!
      </button>
      <p className="text-xs text-white/70">
        {`${ENTRIES.filter((e) => e.kind === 'pessoa').length} personagens e ${ENTRIES.filter((e) => e.kind === 'evento').length} acontecimentos no meu pergaminho`}
      </p>
    </div>
  );
}

function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(text.length);
    const id = window.setInterval(() => setN((x) => (x >= text.length ? (window.clearInterval(id), x) : x + 1)), 22);
    return () => window.clearInterval(id);
  }, [text]);
  return (
    <>
      <span aria-hidden>{text.slice(0, n)}</span>
      <span aria-hidden className="opacity-0">
        {text.slice(n)}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

function Asking({ n, q, qkey, lead, busy, onAnswer, onUndo }: { n: number; q: string; qkey: string; lead: number; busy: boolean; onAnswer: (a: Answer) => void; onUndo?: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-2">
      <div className="flex items-center gap-3 text-white">
        <span className="t-sub text-lg">{`Pergunta ${n}`}</span>
        <span className="ml-auto flex items-center gap-2 text-xs text-white/80" title="Chama da certeza">
          Certeza
          <span className="gd-lamp relative h-3 w-24 overflow-hidden rounded-full bg-black/50 ring-1 ring-[#e8b830]/60">
            <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500" style={{ width: `${Math.round(8 + lead * 92)}%` }} />
          </span>
        </span>
      </div>
      <div key={qkey} className="gd-unroll rpg-frame rpg-text min-h-[4.5rem] px-4 py-3 text-xl leading-snug short:min-h-0 short:py-2 short:text-lg">
        {busy ? <span className="gd-dots">O Guardião está pensando</span> : <Typed text={q} />}
      </div>
      <div className={cx('grid grid-cols-2 gap-2 transition-opacity', busy && 'pointer-events-none opacity-60')}>
        {ANSWERS.map((x, i) => (
          <button
            key={x.label}
            onClick={() => onAnswer(x.a)}
            className={cx('rpg-wood font-pixel px-2 py-2 short:py-1.5', i < 2 ? 'min-h-12 text-xl short:min-h-10' : 'min-h-10 text-base short:min-h-9', i === 4 && 'col-span-2')}
          >
            {x.label}
          </button>
        ))}
      </div>
      {onUndo && (
        <button onClick={onUndo} className="flex items-center gap-1 self-start rounded px-2 py-1 text-sm text-white/80 hover:text-white">
          <Undo2 size={15} /> Corrigir a resposta anterior
        </button>
      )}
    </div>
  );
}

function Card({ e }: { e: Entry }) {
  return (
    <div className="rpg-frame rpg-text px-4 py-3 text-left text-base leading-snug">
      <p className="mb-1 flex items-center gap-1.5 text-sm text-[#ffe08a]">
        <BookOpen size={15} /> {e.kind === 'pessoa' ? 'Personagem' : 'Acontecimento'} · {e.ref}
      </p>
      {e.about}
    </div>
  );
}

function Guess({ e, n, wrongNow, onRight, onWrong }: { e: Entry; n: number; wrongNow: boolean; onRight: () => void; onWrong: () => void }) {
  return (
    <div className="gd-unroll mx-auto flex w-full max-w-lg flex-col gap-2 text-center">
      <p className="t-sub text-base">{`Depois de ${n} perguntas, eu acho que é…`}</p>
      <div className="gd-name">
        <PixelTitle as="h2" lines={[{ text: e.name.split(',')[0] }]} maxH={Math.round(Math.min(innerHeight * 0.13, 70))} sparkles />
      </div>
      <p className="text-sm text-white/80">{e.ref}</p>
      {wrongNow ? (
        <p className="rpg-frame rpg-text px-3 py-2 text-lg">Hmm… deixa eu pensar mais um pouco.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onRight} className="rpg-wood font-pixel min-h-12 text-xl">
            Acertou!
          </button>
          <button onClick={onWrong} className="rpg-wood font-pixel min-h-12 text-xl">
            Não é
          </button>
        </div>
      )}
    </div>
  );
}

function Reveal({ e, title, n, onAgain, onExit }: { e: Entry; title: string; n: number; onAgain: () => void; onExit: () => void }) {
  return (
    <div className="gd-unroll mx-auto flex w-full max-w-lg flex-col gap-2">
      <PixelTitle as="h2" lines={[{ text: title, k: 2 }]} maxH={Math.round(Math.min(innerHeight * 0.14, 80))} sparkles />
      <p className="text-center text-sm text-white/85">
        {`Descobri ${e.name} em ${n} perguntas. O que a Bíblia diz:`}
      </p>
      <Card e={e} />
      <Again onAgain={onAgain} onExit={onExit} />
    </div>
  );
}

function Again({ onAgain, onExit }: { onAgain: () => void; onExit: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button onClick={onAgain} className="rpg-wood font-pixel flex min-h-12 items-center justify-center gap-2 text-lg">
        <RotateCcw size={18} /> Jogar de novo
      </button>
      <button onClick={onExit} className="rpg-wood font-pixel flex min-h-12 items-center justify-center gap-2 text-lg">
        <ArrowLeft size={18} /> Sair
      </button>
    </div>
  );
}

const norm = (s: string) => s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '');

function Picker({ onPick }: { onPick: (e: Entry | 'none') => void }) {
  const [f, setF] = useState('');
  const list = useMemo(() => [...ENTRIES].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).filter((e) => norm(e.name).includes(norm(f))), [f]);
  return (
    <div className="gd-unroll mx-auto flex min-h-0 w-full max-w-lg flex-col gap-2">
      <p className="t-sub text-center text-lg">Você me venceu! Em quem você pensou?</p>
      <label className="flex items-center gap-2 rounded-md bg-[#f4e6c4] px-3 py-2 text-[#2b1808] ring-2 ring-[#8a5a2a]">
        <Search size={18} aria-hidden />
        <input
          value={f}
          onChange={(e) => setF(e.target.value)}
          placeholder="Procurar no pergaminho…"
          className="w-full bg-transparent text-base outline-none placeholder:text-[#8a6a4a]"
          aria-label="Procurar"
        />
      </label>
      <ul className="rpg-frame grid max-h-[min(42vh,16rem)] grid-cols-1 gap-1 overflow-y-auto p-2 sm:grid-cols-2 landscape:max-h-[48vh]">
        {list.map((e) => (
          <li key={e.id}>
            <button onClick={() => onPick(e)} className="w-full rounded px-2 py-1.5 text-left text-base hover:bg-[#c8975a]/40 focus-visible:bg-[#c8975a]/40 focus-visible:outline-none">
              {e.name} <span className="text-xs opacity-70">{e.kind === 'evento' ? '· acontecimento' : ''}</span>
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => onPick('none')} className="rpg-wood font-pixel min-h-11 text-base">
        Não está na lista
      </button>
    </div>
  );
}

function Told({ e, st, onAgain, onExit }: { e: Entry | 'none'; st: State; onAgain: () => void; onExit: () => void }) {
  if (e === 'none')
    return (
      <div className="gd-unroll mx-auto flex w-full max-w-lg flex-col gap-2">
        <p className="rpg-frame rpg-text px-4 py-3 text-lg leading-snug">{`Esse eu ainda não conheço! Meu pergaminho guarda ${ENTRIES.length} personagens e acontecimentos. Que tal tentar outro?`}</p>
        <Again onAgain={onAgain} onExit={onExit} />
      </div>
    );
  // Only answers about traits the text states are shown as "the Bible says".
  const diff = conflicts(e, st.steps).filter((s) => written(e, s.k));
  return (
    <div className="gd-unroll mx-auto flex min-h-0 w-full max-w-lg flex-col gap-2">
      <p className="t-sub text-center text-lg">{`Era ${e.name}! Vamos ver o que a Bíblia diz:`}</p>
      <Card e={e} />
      {diff.length > 0 && (
        <div className="rpg-frame rpg-text px-4 py-2 text-sm leading-snug">
          <p className="mb-1 font-bold">Onde nos desencontramos:</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {diff.map((s) => (
              <li key={s.k}>
                {QTEXT.get(s.k)} {`Você: ${answerLabel(s.a)}. No texto: ${truth(val(e, s.k))}.`}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Again onAgain={onAgain} onExit={onExit} />
    </div>
  );
}
