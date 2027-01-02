/**
 * The 3D fighters: every frame was modelled, dressed, lit and photographed in Blender from the same
 * cards and poses as the pixel sheets (see tools in art/arena-3d), then packed in pages with the
 * colour and, at half size, the normals and gloss that the lights of the fight need. Loaded per
 * fighter when a fight is about to start; until then (or without WebGL2) the pixel sheets are used.
 */
import type { AnyAnim } from '../px/anims';
import { reach, skel, soft, type Skel } from './morph';

/** page, x, y, w, h in the page, then where its top-left corner goes from the foot point (sheet pixels), and its own pixels per unit when not those of the sheet. */
export type Frame = [number, number, number, number, number, number, number, number?];
export interface Sheet3D {
  id: string;
  /** Sheet pixels per arena unit. */
  ppu: number;
  size: [number, number][];
  anims: Partial<Record<AnyAnim, Frame[]>>;
  color: ImageBitmap[];
  normal: ImageBitmap[];
  /** Joints of every frame, and how far the body goes around each bone (not in the small sheets of guests). */
  bones?: Map<Frame, Skel>;
  reach: Float32Array;
  soft: Float32Array;
}

export const ROOT = '/media/arena/hd';
/** Change it when the art changes: the service worker keeps this folder between releases. */
export const ART = '?v=5';
const sheets = new Map<string, Promise<Sheet3D | null>>();
const ready = new Map<string, Sheet3D>();

/**
 * Phones with little memory get the fighters a little smaller: same frames, half the memory.
 * (Safari does not say how much there is; there, the older and smaller screens.)
 */
const LIGHT = (() => {
  if (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches) return false;
  const gb = (navigator as { deviceMemory?: number }).deviceMemory;
  return gb === undefined ? Math.max(screen.width, screen.height) * devicePixelRatio < 2300 : gb <= 4;
})();

/** Decoded off the main thread; `raw` keeps the numbers of a normal map as they are. */
async function bitmap(url: string, raw: boolean, width = 0): Promise<ImageBitmap> {
  const res = await fetch(url + ART);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return createImageBitmap(await res.blob(), { premultiplyAlpha: raw ? 'none' : 'premultiply', colorSpaceConversion: 'none', ...(width && { resizeWidth: width, resizeQuality: 'medium' as const }) });
}

export function loadSheet(id: string): Promise<Sheet3D | null> {
  let p = sheets.get(id);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${ROOT}/${id}/atlas.json${ART}`);
      if (!res.ok) throw new Error(`${id}: ${res.status}`);
      const meta = (await res.json()) as Pick<Sheet3D, 'ppu' | 'size' | 'anims'> & { bones?: Partial<Record<AnyAnim, number[][]>>; shield?: boolean; skirt?: string };
      const pages = meta.size.map((_, i) => i);
      // Frames are read by fractions of the page (see gl.ts), so a smaller page needs nothing else.
      const fit = (i: number, k: number) => (LIGHT ? Math.round(meta.size[i][0] * k * 0.72) : 0);
      const [color, normal] = await Promise.all([Promise.all(pages.map((i) => bitmap(`${ROOT}/${id}/c${i}.webp`, false, fit(i, 1)))), Promise.all(pages.map((i) => bitmap(`${ROOT}/${id}/n${i}.webp`, true, fit(i, 0.5))))]);
      const bones = meta.bones && new Map<Frame, Skel>();
      if (bones) for (const [k, list] of Object.entries(meta.bones!)) list!.forEach((v, i) => bones.set(meta.anims[k as AnyAnim]![i], skel(v)));
      const s: Sheet3D = { id, ppu: meta.ppu, size: meta.size, anims: meta.anims, color, normal, bones, reach: reach(!!meta.shield), soft: soft(meta.skirt) };
      ready.set(id, s);
      return s;
    })().catch(() => {
      // Offline or missing: the pixel sheet stays, and the next fight tries again.
      sheets.delete(id);
      return null;
    });
    sheets.set(id, p);
  }
  return p;
}
export const sheetOf = (id: string) => ready.get(id) ?? null;

/**
 * Once a sheet is on the graphics card its decoded pictures are thrown away (a fighter takes some
 * 60 MB of them); the next fight decodes them again from the browser's cache.
 */
export function forget(s: Sheet3D) {
  for (const b of [...s.color, ...s.normal]) b.close();
  if (ready.get(s.id) !== s) return;
  ready.delete(s.id);
  sheets.delete(s.id);
}
/** Frees the sheets loaded ahead for fighters who are not in the next fight. */
export function keepOnly(ids: string[]) {
  for (const [id, s] of ready) if (!ids.includes(id)) forget(s);
}

const pics = new Map<string, Promise<ImageBitmap | null>>();
export function picture(name: string): Promise<ImageBitmap | null> {
  let p = pics.get(name);
  if (!p) {
    p = bitmap(`${ROOT}/${name}.webp`, false).catch(() => {
      pics.delete(name);
      return null;
    });
    pics.set(name, p);
  }
  return p;
}

let gl2: boolean | null = null;
export function hasGL() {
  if (gl2 === null) {
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl2');
      gl2 = !!g;
      g?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      gl2 = false;
    }
  }
  return gl2;
}
