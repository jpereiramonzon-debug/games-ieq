/**
 * Opening screen "Guardiões da Palavra": the title art (public/media/imagens) starts as a dark
 * silhouette, lights up in full colour with a flash, light rays turn behind the title and
 * sparkles twinkle. A tap (or Enter / Space) hands over to the game selector with a mosaic wipe.
 */
import { useEffect, useRef, useState } from 'react';
import { cx } from '../ui/kit';
import { Mosaic } from './Mosaic';

type Phase = 'dark' | 'color' | 'ready' | 'out';

export const INTRO_ART = '/media/imagens/abertura-guardioes.webp';
export const INTRO_ART_SM = '/media/imagens/abertura-guardioes-960.webp';
const SRCSET = `${INTRO_ART_SM} 960w, ${INTRO_ART} 1672w`;

/** Sparkles around the title, as % of the art. */
const SPARKS: [number, number, number][] = [
  [27, 9, 0], [72, 7, 0.6], [33, 30, 1.2], [68, 29, 0.3], [50, 4, 0.9], [22, 20, 1.5], [79, 19, 0.4], [44, 36, 1.1], [58, 37, 0.2],
];

export function Intro({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('dark');
  const phaseRef = useRef<Phase>('dark');
  phaseRef.current = phase;

  useEffect(() => {
    const a = window.setTimeout(() => setPhase((p) => (p === 'dark' ? 'color' : p)), 1500);
    const b = window.setTimeout(() => setPhase((p) => (p === 'color' ? 'ready' : p)), 2700);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  const go = () => {
    if (phaseRef.current === 'dark') setPhase('ready');
    else if (phaseRef.current !== 'out') setPhase('out');
  };

  useEffect(() => {
    // Capture phase: the key is the intro's alone, so it never reaches the selector underneath.
    const k = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const lit = phase !== 'dark';
  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-[#0a1a4a]"
      onPointerDown={go}
      role="button"
      tabIndex={0}
      aria-label="Guardiões da Palavra. Toque para começar."
    >
      {/* Blurred copy fills the bars when the whole art is shown (phone held upright). */}
      <img src={INTRO_ART_SM} alt="" aria-hidden className={cx('intro-art absolute inset-0 h-full w-full scale-110 object-cover blur-xl', lit ? 'opacity-60' : 'intro-art-dark opacity-60')} />
      <div className="intro-stage">
        <img
          src={INTRO_ART}
          srcSet={SRCSET}
          sizes="(orientation: landscape) max(100vw, 178dvh), 100vw"
          alt="Guardiões da Palavra: Jesus, Pedro, Noé, Ester, Golias, o tentador, José, Davi, o rei, o leão, o urso e o camelo"
          fetchPriority="high"
          decoding="async"
          className={cx('intro-art intro-kenburns absolute inset-0 h-full w-full', !lit && 'intro-art-dark')}
        />
        {lit && (
          <>
            <span className="intro-rays" aria-hidden />
            <span className="intro-shine" aria-hidden />
            {SPARKS.map(([x, y, d], i) => (
              <span key={i} className="intro-spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} aria-hidden />
            ))}
          </>
        )}
      </div>
      {lit && <span className="intro-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />}
      {phase === 'ready' && (
        <p className="intro-tap rpg-text pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8 text-center text-xl">
          Toque para começar
        </p>
      )}
      {phase === 'out' && <Mosaic mode="out" onEnd={onDone} />}
    </div>
  );
}
