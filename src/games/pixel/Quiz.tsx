/**
 * Shared quiz pieces for the multiple-choice challenges: lettered options that light up green or
 * red, a progress bar, and a feedback card that explains the answer (right or wrong) before going on.
 */
import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cx } from '../../ui/kit';
import { HintLink } from './Hints';

export type OptState = 'idle' | 'right' | 'wrong';

/** One answer: letter badge, text, and a check or cross once it was tried. */
export function QuizOption({
  index,
  state,
  disabled,
  onClick,
  children,
  className,
}: {
  index: number;
  state: OptState;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || state !== 'idle'}
      aria-label={state === 'wrong' ? `Errada: ${typeof children === 'string' ? children : ''}` : undefined}
      className={cx('quiz-opt rpg-wood flex items-start gap-2 px-2.5 py-1.5 text-left leading-snug', state === 'right' && 'quiz-opt-right', state === 'wrong' && 'quiz-opt-wrong', className)}
    >
      <span className="quiz-letter" aria-hidden>
        {state === 'right' ? <Check size={14} strokeWidth={3} /> : state === 'wrong' ? <X size={14} strokeWidth={3} /> : String.fromCharCode(65 + index)}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}

/** Thin progress bar with "2/5" and the mistakes so far. */
export function QuizProgress({ step, total, misses }: { step: number; total: number; misses: number }) {
  return (
    <div className="flex items-center gap-2 text-xs text-[#5b3a1e]" aria-label={`Pergunta ${Math.min(step + 1, total)} de ${total}`}>
      <span className="tabular-nums">
        {Math.min(step + 1, total)}/{total}
      </span>
      <span className="quiz-track flex-1">
        <span className="quiz-fill" style={{ width: `${(step / total) * 100}%` }} />
      </span>
      <span className={cx('tabular-nums', misses ? 'text-[#a8321f]' : 'text-[#3a6a2a]')}>{misses ? `✗ ${misses}` : '✓ 0'}</span>
    </div>
  );
}

/** Explanation after an answer: green "Correct" with what the Bible says, or red with why it was not. */
export function QuizFeedback({ right, children, action }: { right: boolean; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx('quiz-feedback animate-rise flex flex-col gap-1.5 p-2', right ? 'quiz-feedback-right' : 'quiz-feedback-wrong')} role="status" aria-live="polite">
      <p className="flex items-start gap-2 text-sm leading-snug">
        <span className="quiz-feedback-icon" aria-hidden>
          {right ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
        </span>
        <span>
          <strong className="block">{right ? 'Correto!' : 'Ainda não.'}</strong>
          {children}
        </span>
      </p>
      {(action || !right) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!right && <HintLink />}
          {action}
        </div>
      )}
    </div>
  );
}
