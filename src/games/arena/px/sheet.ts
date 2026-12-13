/**
 * Builds a fighter's spritesheet: one row per animation, one column per frame, every frame the
 * same size with the feet on the same point. Used by the export script (PNG files in
 * public/media/arena/pixel) and as a fallback when a PNG is missing.
 */
import { drawFigure } from './figure';
import { ANIM_DEFS, ANIM_ORDER, buildAnims, type AnimName } from './anims';
import { ART } from './specs';

export interface PixelSheetMeta {
  /** Frame size and the foot point inside it (pixels; 1 pixel = 1 world unit in the arena). */
  w: number;
  h: number;
  ox: number;
  oy: number;
  anims: Record<AnimName, { row: number; frames: number; fps: number; loop: boolean }>;
}

export function frameBox(id: string) {
  const k = ART[id].fig.scale ?? 1;
  const w = Math.round(144 * k);
  const h = Math.round(112 * k);
  return { w, h, ox: Math.round(w * 0.5), oy: h - 3 };
}

export function renderSheet(id: string): { canvas: HTMLCanvasElement; meta: PixelSheetMeta } {
  const art = ART[id];
  const box = frameBox(id);
  const anims = buildAnims(art.fig, art.power);
  const cols = Math.max(...ANIM_ORDER.map((a) => ANIM_DEFS[a].frames));
  const canvas = document.createElement('canvas');
  canvas.width = box.w * cols;
  canvas.height = box.h * ANIM_ORDER.length;
  const ctx = canvas.getContext('2d')!;
  const meta = { ...box, anims: {} } as PixelSheetMeta;
  ANIM_ORDER.forEach((name, row) => {
    const def = ANIM_DEFS[name];
    meta.anims[name] = { row, ...def };
    anims[name].forEach((pose, i) => ctx.putImageData(drawFigure(art.fig, pose, box.w, box.h, box.ox, box.oy), i * box.w, row * box.h));
  });
  return { canvas, meta };
}
