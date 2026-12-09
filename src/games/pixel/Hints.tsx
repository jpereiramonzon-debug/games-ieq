/**
 * Progressive hints for the thinking challenges (puzzles and quizzes). The story screen owns the
 * hints of the current challenge and shares them through a context, so the top bar, the retry
 * screen and the quiz feedback can all offer the next hint. Hints never give the answer outright:
 * the first one is subtle and each next one points more directly.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { cx } from '../../ui/kit';
import { engine } from '../../audio/engine';

interface HintState {
  /** Hints of the challenge being played (empty when it has none). */
  hints: string[];
  /** How many of them the player may see (fewer on hard). */
  max: number;
  /** How many were already shown. */
  seen: number;
  /** Show the hints; `next` also reveals one more. */
  open: (next?: boolean) => void;
}

const Ctx = createContext<HintState>({
  hints: [],
  max: 0,
  seen: 0,
  open: () => undefined,
});
export const useHints = () => useContext(Ctx);

/** Hints allowed per difficulty: all on easy and normal, only the first one on hard. */
const allowed = (n: number, diff: number) => (diff >= 2 ? Math.min(1, n) : n);

/** Keeps the hint state of one challenge; `key` the provider by the challenge to reset it. */
export function HintProvider({ hints, diff, onOpenChange, children }: { hints?: string[]; diff: number; onOpenChange?: (open: boolean) => void; children: ReactNode }) {
  const list = hints ?? [];
  const max = allowed(list.length, diff);
  const [seen, setSeen] = useState(0);
  const [show, setShow] = useState(false);
  const toggle = (v: boolean) => {
    setShow(v);
    onOpenChange?.(v);
  };
  const open = (next = false) => {
    if (!max) return;
    setSeen((s) => (next ? Math.min(max, s + 1) : Math.max(1, s)));
    engine.playNote(76, 'bell', 0, 0.18);
    engine.playNote(83, 'bell', 0.09, 0.14);
    toggle(true);
  };
  return (
    <Ctx.Provider value={{ hints: list, max, seen, open }}>
      {children}
      {show && seen > 0 && (
        <HintCard
          hints={list}
          max={max}
          seen={seen}
          hard={diff >= 2 && list.length > 1}
          onMore={() => {
            engine.playNote(81, 'bell', 0, 0.16);
            setSeen((s) => Math.min(max, s + 1));
          }}
          onClose={() => toggle(false)}
        />
      )}
    </Ctx.Provider>
  );
}

/** Round lamp button for the top bar; shows how many hints are left. */
export function HintButton({ className }: { className?: string }) {
  const { max, seen, open } = useHints();
  if (!max) return null;
  const left = max - seen;
  return (
    <button onClick={() => open()} aria-label={left > 0 ? `Dica (${left} restantes)` : 'Ver dicas'} className={cx('rpg-wood rpg-text hint-btn grid h-10 w-10 place-items-center', className ?? 'relative')}>
      <Lightbulb size={18} className="text-[#ffe08a]" />
      {left > 0 && <span className="hint-badge">{left}</span>}
    </button>
  );
}

/** Inline invitation used by the retry screen and quiz feedback ("Want a hint?"). */
export function HintLink({ className }: { className?: string }) {
  const { max, seen, open } = useHints();
  if (!max) return null;
  return (
    <button onClick={() => open(true)} className={cx('hint-link inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-sm', className)}>
      <Lightbulb size={14} aria-hidden />
      {seen < max ? (seen ? 'Mais uma dica' : 'Quer uma dica?') : 'Rever as dicas'}
    </button>
  );
}

function HintCard({ hints, max, seen, hard, onMore, onClose }: { hints: string[]; max: number; seen: number; hard: boolean; onMore: () => void; onClose: () => void }) {
  return (
    <div
      className="absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/45 p-3 pt-14 backdrop-blur-[2px] short:pt-3"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Dicas"
    >
      <div className="hint-card relative w-full max-w-md p-3 pt-2.5" onClick={(e) => e.stopPropagation()}>
        <header className="mb-2 flex items-center gap-2">
          <span className="hint-lamp grid h-8 w-8 shrink-0 place-items-center">
            <Lightbulb size={17} aria-hidden />
          </span>
          <span className="flex-1 text-lg leading-none text-[#5b3a1e]">Dica</span>
          <span className="flex gap-1" aria-label={`${seen} de ${max} dicas`}>
            {Array.from({ length: max }, (_, i) => (
              <span key={i} className={cx('hint-dot', i < seen && 'hint-dot-on')} />
            ))}
          </span>
          <button onClick={onClose} aria-label="Fechar dica" className="grid h-8 w-8 place-items-center text-[#5b3a1e] hover:text-[#2a1404]">
            <X size={18} />
          </button>
        </header>
        <ol className="flex flex-col gap-1.5">
          {hints.slice(0, seen).map((h, i) => (
            <li key={i} className={cx('hint-item text-base leading-snug', i === seen - 1 && 'hint-item-new')}>
              <span className="hint-num">{i + 1}</span>
              <span>{h}</span>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {hard && seen >= max && <span className="mr-auto text-xs text-[#6a4a2a]">No Difícil só há uma dica.</span>}
          {seen < max && (
            <button onClick={onMore} className="rpg-wood px-3 py-1.5 text-sm">
              Mais uma dica
            </button>
          )}
          <button onClick={onClose} className="rpg-wood px-4 py-1.5 text-sm">
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
