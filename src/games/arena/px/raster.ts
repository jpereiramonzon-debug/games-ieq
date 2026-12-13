/**
 * Pixel-art raster for the Arena fighters. Shapes are filled on an integer grid with no
 * anti-aliasing; each pixel keeps a material ramp, a tone (0 = outline … 4 = highlight), a depth
 * and a part id. A final pass adds the selective outline and the inner contours between parts,
 * then turns ramps and tones into colours.
 */

// ------------------------------------------------------------------ palette

type RGB = [number, number, number];
const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function rgbHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
/** Move a hue a little toward a target hue (shadows lean cool, lights lean warm). */
export const towards = (h: number, target: number, k: number) => h + ((((target - h + 540) % 360) - 180) * k);

/**
 * A five-tone ramp from one base colour: outline, dark, shade, base, light. Hue shifts toward
 * violet in the shadows and toward yellow in the lights, like hand-picked pixel-art palettes.
 */
export function ramp(base: string): number[] {
  const c = hexRgb(base);
  const mixc = (t: RGB, k: number): number => {
    const r = Math.round(c[0] + (t[0] - c[0]) * k);
    const g = Math.round(c[1] + (t[1] - c[1]) * k);
    const b = Math.round(c[2] + (t[2] - c[2]) * k);
    return (255 << 24) | (b << 16) | (g << 8) | r;
  };
  const [, , l] = rgbHsl(c);
  // Shadows lean toward a cool violet, lights toward a warm cream; outlines stay near black.
  return [mixc([18, 10, 26], 0.88), mixc([40, 26, 64], 0.42 + (l > 0.7 ? 0.08 : 0)), mixc([60, 42, 92], 0.2 + (l > 0.7 ? 0.06 : 0)), mixc(c, 0), mixc([255, 246, 220], 0.32)];
}

// ------------------------------------------------------------------ buffer

export const OUTLINE = 0;
export const DARK = 1;
export const SHADE = 2;
export const BASE = 3;
export const LIGHT = 4;

/** Light from the upper front-left of the viewer (x right, y down, z toward the viewer). */
const LX = -0.45;
const LY = -0.62;
const LZ = 0.64;

export class Px {
  w: number;
  h: number;
  ramps: number[][] = [];
  private rampIds = new Map<string, number>();
  ramp: Uint8Array;
  tone: Uint8Array;
  depth: Int16Array;
  part: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.ramp = new Uint8Array(w * h).fill(255);
    this.tone = new Uint8Array(w * h);
    this.depth = new Int16Array(w * h).fill(-32000);
    this.part = new Uint8Array(w * h);
  }
  /** Ramp index for a colour (shared between shapes of the same material). */
  mat(color: string): number {
    let i = this.rampIds.get(color);
    if (i === undefined) {
      i = this.ramps.length;
      this.ramps.push(ramp(color));
      this.rampIds.set(color, i);
    }
    return i;
  }
  set(x: number, y: number, depth: number, part: number, mat: number, tone: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (depth < this.depth[i]) return;
    this.depth[i] = depth;
    this.part[i] = part;
    this.ramp[i] = mat;
    this.tone[i] = tone;
  }
  /** Repaint only pixels already belonging to a part (details: folds, eyes, trims). */
  paint(x: number, y: number, mat: number, tone: number, onlyPart?: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (this.ramp[i] === 255) return;
    if (onlyPart !== undefined && this.part[i] !== onlyPart) return;
    this.ramp[i] = mat;
    this.tone[i] = tone;
  }
  empty(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h || this.ramp[y * this.w + x] === 255;
  }
}

const shadeOf = (nx: number, ny: number, nz: number, bias = 0) => {
  const l = nx * LX + ny * LY + nz * LZ + bias;
  return l > 0.72 ? LIGHT : l > 0.3 ? BASE : l > -0.12 ? SHADE : DARK;
};

/** Capsule (limb): radius r0 at a, r1 at b, shaded like a cylinder with rounded ends. */
export function capsule(p: Px, ax: number, ay: number, bx: number, by: number, r0: number, r1: number, depth: number, part: number, mat: number, dim = 0) {
  const minX = Math.floor(Math.min(ax - r0, bx - r1)) - 1;
  const maxX = Math.ceil(Math.max(ax + r0, bx + r1)) + 1;
  const minY = Math.floor(Math.min(ay - r0, by - r1)) - 1;
  const maxY = Math.ceil(Math.max(ay + r0, by + r1)) + 1;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const r = r0 + (r1 - r0) * t;
      const ox = px - cx;
      const oy = py - cy;
      const d2 = ox * ox + oy * oy;
      if (d2 > r * r) continue;
      const nx = ox / r;
      const ny = oy / r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      p.set(x, y, depth, part, mat, Math.max(DARK, shadeOf(nx, ny, nz) - dim));
    }
}

/** Ellipse (head, joints, round props), optionally clipped by a test. */
export function ellipse(p: Px, cx: number, cy: number, rx: number, ry: number, depth: number, part: number, mat: number, dim = 0, keep?: (x: number, y: number) => boolean) {
  for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++)
    for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      if (keep && !keep(x, y)) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d));
      p.set(x, y, depth, part, mat, Math.max(DARK, shadeOf(nx, ny, nz) - dim));
    }
}

/**
 * Polygon with cylinder shading around an axis: `axis(y)` gives the centre x and half width
 * of the body at that row (robes, torsos, capes). Without an axis the fill is flat.
 */
export function poly(
  p: Px,
  pts: [number, number][],
  depth: number,
  part: number,
  mat: number,
  shade?: { axis: (y: number) => [number, number]; tilt?: number } | number,
  dim = 0,
) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const n = pts.length;
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const py = y + 0.5;
    // Scanline crossings.
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % n];
      if ((y0 <= py && y1 > py) || (y1 <= py && y0 > py)) xs.push(x0 + ((py - y0) * (x1 - x0)) / (y1 - y0));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
        let tone = BASE;
        if (typeof shade === 'number') tone = shade;
        else if (shade) {
          const [c, hw] = shade.axis(py);
          const nx = Math.max(-1, Math.min(1, (x + 0.5 - c) / Math.max(1, hw)));
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          tone = shadeOf(nx, shade.tilt ?? 0.15, nz);
        }
        p.set(x, y, depth, part, mat, Math.max(DARK, tone - dim));
      }
  }
}

/** One-pixel line (details: cords, folds, beard strands). */
export function line(p: Px, x0: number, y0: number, x1: number, y1: number, depth: number, part: number, mat: number, tone: number) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    p.set(x0, y0, depth, part, mat, tone);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Thick straight rod (staffs, spears, oars): a capsule with flat shading along its length. */
export function rod(p: Px, ax: number, ay: number, bx: number, by: number, r: number, depth: number, part: number, mat: number) {
  capsule(p, ax, ay, bx, by, r, r, depth, part, mat);
}

/**
 * Finish the frame: selective outline (dark on the shadow side, softer on the lit side), inner
 * contours where a part sits over another, then colours. Returns RGBA pixels.
 */
export function finish(p: Px): ImageData {
  const { w, h } = p;
  const tone = p.tone.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (p.ramp[i] === 255) continue;
      const eL = p.empty(x - 1, y);
      const eR = p.empty(x + 1, y);
      const eU = p.empty(x, y - 1);
      const eD = p.empty(x, y + 1);
      if (eR || eD || eL || eU) tone[i] = OUTLINE;
      else {
        // Inner contour: this pixel is in front of a different part right next to it.
        const d = p.depth[i];
        const pt = p.part[i];
        for (const j of [i + 1, i + w, i - 1, i - w]) {
          if (p.ramp[j] !== 255 && p.part[j] !== pt && p.depth[j] < d - 1) {
            tone[i] = p.depth[j] < d - 3 ? OUTLINE : Math.min(tone[i], DARK);
            break;
          }
        }
      }
    }
  const img = new ImageData(w, h);
  const out = new Uint32Array(img.data.buffer);
  for (let i = 0; i < w * h; i++) if (p.ramp[i] !== 255) out[i] = p.ramps[p.ramp[i]][tone[i]];
  return img;
}
