/**
 * Run-time side of the game translations. The build (scripts/i18n) rewrites each player-facing
 * Portuguese text into a call to these helpers with a small table of [English, Spanish] for that
 * file; a missing translation falls back to the Portuguese original.
 *
 * Texts are read when they are used, so data built when a module loads keeps the language of
 * that moment: changing the language reloads the page (see App).
 */
import { get } from '../store';

type Table = Record<string, [string | null, string | null]>;

export function __t(d: Table, pt: string): string {
  const l = get().lang;
  if (l === 'pt') return pt;
  return d[pt]?.[l === 'en' ? 0 : 1] ?? pt;
}

export function __tf(d: Table, pt: string, vals: unknown[]): string {
  return __t(d, pt).replace(/\{(\d+)\}/g, (_, i) => String(vals[Number(i)] ?? ''));
}
