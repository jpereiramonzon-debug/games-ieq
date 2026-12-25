/**
 * Game selector: one cover per game in a horizontal strip. Swipe (or use the arrows / keyboard)
 * to bring a cover to the middle; tap it or "Jogar" to play. Native scroll-snap does the
 * swiping, so it stays smooth on phones.
 */
import { DiamondBg } from './DiamondBg';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Lock, Settings, Trophy } from 'lucide-react';
import { cx } from '../ui/kit';
import { PixelTitle } from '../ui/PixelTitle';

export interface Cover {
  id: string;
  title: string;
  tag: string;
  blurb: string;
  art: ReactNode;
  progress: string | null;
  wip?: boolean;
  /** The art already shows the game's name: no title written over it. */
  titled?: boolean;
  onPlay: () => void;
}

/** Index of the cover in the middle (this visit); renamed when the order of the games changed. */
const KEY = 'gp-cover-3';

/** Long names go on two lines, split at the space nearest the middle. */
function splitTitle(t: string) {
  if (t.length <= 9) return [{ text: t }];
  const mid = t.length / 2;
  let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? [{ text: t }] : [{ text: t.slice(0, best) }, { text: t.slice(best + 1) }];
}

export function Selector({ covers, onSettings, footer }: { covers: Cover[]; onSettings: () => void; footer?: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  // Starts on the last game seen in this visit, else on the first one that can be played.
  const [active, setActive] = useState(() => {
    const first = Math.max(0, covers.findIndex((c) => !c.wip));
    try {
      const saved = sessionStorage.getItem(KEY);
      const i = saved === null ? -1 : Number(saved);
      return Number.isInteger(i) && i >= 0 && i < covers.length ? i : first;
    } catch {
      return first;
    }
  });
  const activeRef = useRef(active);
  activeRef.current = active;

  const itemAt = (i: number) => strip.current?.children[i] as HTMLElement | undefined;
  const goTo = (i: number, smooth = true) => {
    const el = itemAt(Math.max(0, Math.min(covers.length - 1, i)));
    const s = strip.current;
    if (!el || !s) return;
    s.scrollTo({
      left: el.offsetLeft + el.offsetWidth / 2 - s.clientWidth / 2,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  // Start on the last cover viewed.
  useEffect(() => {
    goTo(active, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, String(active));
    } catch {
      /* private mode */
    }
  }, [active]);

  // Which cover is in the middle (updated once per frame while scrolling).
  useEffect(() => {
    const s = strip.current!;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = s.scrollLeft + s.clientWidth / 2;
        let best = 0;
        let dist = Infinity;
        for (let i = 0; i < s.children.length; i++) {
          const el = s.children[i] as HTMLElement;
          const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
          if (d < dist) {
            dist = d;
            best = i;
          }
        }
        if (best !== activeRef.current) setActive(best);
      });
    };
    s.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      s.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goTo(activeRef.current + 1);
      else if (e.key === 'ArrowLeft') goTo(activeRef.current - 1);
      else if (e.key === 'Enter' && !covers[activeRef.current].wip && document.activeElement === document.body) covers[activeRef.current].onPlay();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const cur = covers[active];
  return (
    <div className="selector fixed inset-0 isolate flex flex-col overflow-hidden text-white">
      <DiamondBg scroller={strip} />
      <header className="flex shrink-0 items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <PixelTitle lines={[{ text: 'Guardiões', k: 2 }, { text: 'da Palavra' }]} maxH={64} className="!mx-0" sparkles />
        </div>
        <button onClick={onSettings} aria-label="Configurações" className="rpg-wood grid h-11 w-11 shrink-0 place-items-center">
          <Settings size={20} />
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={strip} className="no-scrollbar flex h-full snap-x snap-mandatory items-center overflow-x-auto overscroll-x-contain px-[calc(50%-var(--cover-w)/2)]" role="listbox" aria-label="Jogos">
          {covers.map((c, i) => (
            <div key={c.id} className="flex h-full shrink-0 snap-center items-center justify-center px-[2vmin]">
              <button
                role="option"
                aria-selected={i === active}
                aria-label={c.wip ? `${c.title}: em desenvolvimento` : c.title}
                onClick={() => (i === active ? !c.wip && c.onPlay() : goTo(i))}
                className={cx('cover', i === active ? 'cover-on' : 'cover-off', c.wip && 'cursor-not-allowed')}
              >
                <span className="cover-art">{c.art}</span>
                {c.wip && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55">
                    <span className="h-9 w-9 animate-spin rounded-full border-4 border-[#e8b830] border-t-transparent" aria-hidden />
                    <span className="rpg-text rounded-sm bg-[#2a1a10]/90 px-2 py-0.5 text-center text-sm leading-tight text-[#ffe08a]">Em desenvolvimento</span>
                  </span>
                )}
                {!c.titled && (
                  <span className="cover-title">
                    <PixelTitle as="span" lines={splitTitle(c.title)} maxH={64} animate={false} />
                  </span>
                )}
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Jogo anterior" className="selector-arrow left-[max(0.5rem,env(safe-area-inset-left))]">
          <ChevronLeft size={28} />
        </button>
        <button onClick={() => goTo(active + 1)} disabled={active === covers.length - 1} aria-label="Próximo jogo" className="selector-arrow right-[max(0.5rem,env(safe-area-inset-right))]">
          <ChevronRight size={28} />
        </button>
      </div>

      <div className="mx-auto mb-[max(0.5rem,env(safe-area-inset-bottom))] flex w-[calc(100%-1.5rem)] max-w-xl shrink-0 flex-col items-center gap-1.5 rounded-lg bg-[#02040c]/80 px-3 py-2 text-center shadow-[0_0_0_1px_#ffffff14,0_8px_24px_#000a] backdrop-blur-sm landscape:flex-row landscape:gap-3 landscape:text-left short:py-1.5">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-white/90 landscape:line-clamp-2">{cur.blurb}</p>
          <div className="mt-1 flex items-center justify-center gap-1 landscape:justify-start" aria-hidden>
            {covers.map((c, i) => (
              <span key={c.id} className={cx('h-2 rounded-full transition-all', i === active ? 'w-5 bg-[#ffd23a]' : 'w-2 bg-white/35')} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {cur.progress && (
            <span className="rpg-text flex items-center gap-1 text-sm tabular-nums text-white/85">
              <Trophy size={15} /> {cur.progress}
            </span>
          )}
          <button onClick={cur.onPlay} disabled={cur.wip} className="rpg-wood font-pixel flex min-h-12 items-center gap-2 px-6 text-xl disabled:cursor-not-allowed disabled:grayscale-[0.6]">
            {cur.wip ? (
              <>
                <Lock size={16} aria-hidden /> Em breve
              </>
            ) : (
              'Jogar'
            )}
          </button>
        </div>
      </div>
      {footer}
    </div>
  );
}
