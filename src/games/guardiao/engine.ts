/**
 * The Guardian's reasoning, Akinator style: every entry starts equally likely; each answer
 * reweights them by how well it fits their traits (softly, so one mistaken answer does not rule
 * the right one out); the next question is the one that is expected to narrow the field most
 * (lowest expected entropy). It guesses when one entry clearly leads.
 */
import { ENTRIES, QUESTIONS, traitsOf, type Entry } from './data';

/** Sim, provavelmente sim, não sei, provavelmente não, não. */
export type Answer = 1 | 0.75 | null | 0.25 | 0;
export interface Step {
  k: string;
  a: Answer;
}

const TRAITS = new Map(ENTRIES.map((e) => [e.id, traitsOf(e)]));
export const val = (e: Entry, k: string) => TRAITS.get(e.id)![k] ?? 0;

/** How likely the answer is if the entry is the right one. */
const like = (a: number, v: number) => 0.05 + 0.95 * (1 - Math.abs(a - v));

export interface State {
  steps: Step[];
  /** Entries the player said were wrong. */
  rejected: string[];
}

export function posterior(s: State): { e: Entry; p: number }[] {
  const out = ENTRIES.map((e) => {
    if (s.rejected.includes(e.id)) return { e, p: 0 };
    let p = 1;
    for (const st of s.steps) if (st.a !== null) p *= like(st.a, val(e, st.k));
    return { e, p };
  });
  const tot = out.reduce((a, b) => a + b.p, 0) || 1;
  for (const o of out) o.p /= tot;
  return out.sort((a, b) => b.p - a.p);
}

const H = (ps: number[]) => {
  const tot = ps.reduce((a, b) => a + b, 0);
  if (!tot) return 0;
  let h = 0;
  for (const p of ps) if (p > 0) h -= (p / tot) * Math.log2(p / tot);
  return h;
};

/** The question that splits the likely entries best; null when none is useful any more. */
export function nextQuestion(s: State, post = posterior(s)): string | null {
  const asked = new Set(s.steps.map((x) => x.k));
  // Only the plausible part of the field matters (faster and steadier).
  const field = post.filter((o) => o.p > 1e-4).slice(0, 60);
  let best: string | null = null;
  let bestH = Infinity;
  for (const q of QUESTIONS) {
    if (asked.has(q.k)) continue;
    let pYes = 0;
    const yes: number[] = [];
    const no: number[] = [];
    for (const { e, p } of field) {
      const v = val(e, q.k);
      pYes += p * v;
      yes.push(p * like(1, v));
      no.push(p * like(0, v));
    }
    const tot = field.reduce((a, b) => a + b.p, 0) || 1;
    pYes /= tot;
    // A question everyone answers the same way teaches nothing.
    if (pYes < 0.02 || pYes > 0.98) continue;
    const h = pYes * H(yes) + (1 - pYes) * H(no);
    if (h < bestH - 1e-9) {
      bestH = h;
      best = q.k;
    }
  }
  return best;
}

export const MAX_QUESTIONS = 25;

/** Guess now? Sure enough, or out of good questions, or out of time. */
export function shouldGuess(s: State, post = posterior(s)) {
  const answered = s.steps.length;
  const [a, b] = post;
  if (!a || a.p === 0) return false;
  if (answered >= MAX_QUESTIONS) return true;
  if (a.p > 0.9 && answered >= 4) return true;
  if (a.p > 0.7 && a.p > (b?.p ?? 0) * 6 && answered >= 6) return true;
  return nextQuestion(s, post) === null;
}

/** For the end screen: what the player answered against what the text says about the entry. */
export function conflicts(e: Entry, steps: Step[]) {
  return steps.filter((st) => st.a !== null && Math.abs(st.a - val(e, st.k)) >= 0.75);
}
