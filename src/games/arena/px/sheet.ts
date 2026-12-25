/**
 * Builds a fighter's spritesheet: one row per animation, one column per frame, every frame the
 * same size with the feet on the same point. The game draws rows on demand (sheetFor /
 * ensureAnim); the export script saves the whole sheets as PNG files in art/arena-sprites.
 */
import { drawFigure } from './figure';
import { ANIM_DEFS, ANIM_ORDER, buildAnims, type AnimName } from './anims';
import { MOVES } from '../moves';
import { ART } from './specs';

export interface PixelSheetMeta {
  /** Frame size and the foot point inside it, in sprite pixels (res sprite pixels per arena unit). */
  w: number;
  res: number;
  h: number;
  ox: number;
  oy: number;
  anims: Record<AnimName, { row: number; frames: number; fps: number; loop: boolean }>;
}

/** Sprite pixels per arena unit: 2 = high-definition pixel art, one sprite pixel per screen pixel. */
export const RES = 2;

export function frameBox(id: string) {
  const k = (ART[id].fig.scale ?? 1) * RES;
  const w = Math.round(144 * k);
  const h = Math.round(112 * k);
  return { w, h, ox: Math.round(w * 0.5), oy: h - 3 * RES, res: RES };
}

export function renderSheet(id: string): { canvas: HTMLCanvasElement; meta: PixelSheetMeta } {
  const art = ART[id];
  const box = frameBox(id);
  const anims = buildAnims(art.fig, art.power, MOVES[id]);
  const cols = Math.max(...ANIM_ORDER.map((a) => ANIM_DEFS[a].frames));
  const canvas = document.createElement('canvas');
  canvas.width = box.w * cols;
  canvas.height = box.h * ANIM_ORDER.length;
  const ctx = canvas.getContext('2d')!;
  const meta = { ...box, anims: {} } as PixelSheetMeta;
  ANIM_ORDER.forEach((name, row) => {
    const def = ANIM_DEFS[name];
    meta.anims[name] = { row, ...def };
    anims[name].forEach((pose, i) => ctx.putImageData(drawFigure(art.fig, pose, box.w, box.h, box.ox, box.oy, RES), i * box.w, row * box.h));
  });
  return { canvas, meta };
}

// ------------------------------------------------------------------ runtime cache

interface Live {
  canvas: HTMLCanvasElement;
  meta: PixelSheetMeta;
  poses: ReturnType<typeof buildAnims>;
  done: Set<AnimName>;
}
const live = new Map<string, Live>();

/** A fighter's sheet, drawn on demand: each animation row is rendered the first time it is needed. */
export function sheetFor(id: string): Live | null {
  const art = ART[id];
  if (!art) return null;
  let s = live.get(id);
  if (!s) {
    const box = frameBox(id);
    const cols = Math.max(...ANIM_ORDER.map((a) => ANIM_DEFS[a].frames));
    const canvas = document.createElement('canvas');
    canvas.width = box.w * cols;
    canvas.height = box.h * ANIM_ORDER.length;
    const meta = { ...box, anims: {} } as PixelSheetMeta;
    ANIM_ORDER.forEach((name, row) => (meta.anims[name] = { row, ...ANIM_DEFS[name] }));
    s = { canvas, meta, poses: buildAnims(art.fig, art.power, MOVES[id]), done: new Set() };
    live.set(id, s);
  }
  return s;
}

/** Make sure one animation row of a fighter is drawn. */
export function ensureAnim(id: string, anim: AnimName) {
  const s = sheetFor(id);
  if (!s || s.done.has(anim)) return s;
  const art = ART[id];
  const { w, h, ox, oy, res } = s.meta;
  const row = s.meta.anims[anim].row;
  const ctx = s.canvas.getContext('2d')!;
  s.poses[anim].forEach((pose, i) => ctx.putImageData(drawFigure(art.fig, pose, w, h, ox, oy, res), i * w, row * h));
  s.done.add(anim);
  return s;
}

/** Draw every row of a fighter in the background, one row per idle moment. */
export function warmSheet(id: string) {
  const queue = [...ANIM_ORDER];
  const step = () => {
    const a = queue.shift();
    if (!a) return;
    ensureAnim(id, a);
    window.setTimeout(step, 16);
  };
  step();
}
