/**
 * Pixel-art kit in the "bright 16-bit" style: crisp pixels (no antialiasing), saturated colours,
 * 3–4 tones per shape with light from the upper left, and a dark outline around every object.
 * Every shape is painted once into an offscreen canvas and reused.
 */

type Ctx = CanvasRenderingContext2D;

const memo = new Map<string, HTMLCanvasElement>();
function cached(key: string, w: number, h: number, paint: (c: Ctx) => void) {
  let c = memo.get(key);
  if (!c) {
    if (memo.size > 400) memo.clear();
    c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    paint(c.getContext('2d')!);
    memo.set(key, c);
  }
  return c;
}

/** Small deterministic random generator so every sprite looks the same each time it is painted. */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

type Circle = [number, number, number];

/**
 * Paint a cluster of circles as one pixel shape. `tone(clump, nx, ny, x, y)` picks the colour of
 * each pixel from its position inside the circle that owns it (the last one listed wins), and
 * `outline` rims the outer edge.
 */
function cluster(w: number, h: number, circles: Circle[], tone: (i: number, nx: number, ny: number, x: number, y: number) => string | null, outline: string | null, rim?: string, keep?: (x: number, y: number) => boolean) {
  return (c: Ctx) => {
    const own = new Int16Array(w * h).fill(-1);
    circles.forEach(([cx, cy, r], i) => {
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if (dx * dx + dy * dy <= r * r && (!keep || keep(x, y))) own[y * w + x] = i;
        }
    });
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && own[y * w + x] >= 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = own[y * w + x];
        if (i < 0) {
          if (outline && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) {
            c.fillStyle = outline;
            c.fillRect(x, y, 1, 1);
          }
          continue;
        }
        const [cx, cy, r] = circles[i];
        // Edge between two clumps: a darker seam under the front clump.
        if (rim && y > 0 && own[(y - 1) * w + x] > i && own[(y - 1) * w + x] >= 0) {
          c.fillStyle = rim;
          c.fillRect(x, y, 1, 1);
          continue;
        }
        const col = tone(i, (x + 0.5 - cx) / r, (y + 0.5 - cy) / r, x, y);
        if (col) {
          c.fillStyle = col;
          c.fillRect(x, y, 1, 1);
        }
      }
  };
}

// ------------------------------------------------------------------ clouds

export interface CloudPal {
  hi: string;
  base: string;
  shade: string;
  deep: string;
  line: string;
}
export const CLOUD_DAY: CloudPal = { hi: '#ffffff', base: '#eef8ff', shade: '#c4e2f8', deep: '#94c6ee', line: '#4f95d6' };
export const CLOUD_DAWN: CloudPal = { hi: '#fff8f0', base: '#ffe8d8', shade: '#f8c8b8', deep: '#e0a0a8', line: '#b07a98' };
export const CLOUD_DUSK: CloudPal = { hi: '#ffe0b8', base: '#f8b890', shade: '#d88a88', deep: '#a86a88', line: '#6a4a78' };
export const CLOUD_STORM: CloudPal = { hi: '#a8b0bc', base: '#8a94a2', shade: '#6e7888', deep: '#565e6e', line: '#3a404e' };

/** A puffy cumulus cloud, `size` ≈ width in pixels. */
export function cloud(ctx: Ctx, x: number, y: number, size: number, seed: number, pal: CloudPal = CLOUD_DAY) {
  const pad = Math.round(size * 0.12) + 2;
  const w = Math.round(size) + pad * 2;
  const h = Math.round(size * 0.55) + 3;
  const img = cached(`cl|${w}|${seed}|${pal.line}`, w, h, (c) => {
    const R = rng(seed);
    const base = h - 2;
    const n = 4 + Math.floor(size / 18);
    const cs: Circle[] = [];
    // Puffs: tallest in the middle; the flat bottom is cut at `base`.
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const mid = 1 - Math.abs(k - 0.5) * 2;
      const r = size * (0.12 + 0.14 * mid + 0.05 * R());
      cs.push([pad + k * (w - pad * 2), base - r * (0.45 + 0.55 * mid), r]);
    }
    // Small front puffs along the bottom so the seams show.
    for (let i = 0; i < n - 1; i++) cs.push([pad + ((i + 1) / n) * (w - pad * 2), base - size * 0.05, size * (0.1 + 0.04 * R())]);
    cluster(
      w,
      h,
      cs,
      (_i, nx, ny, _x, yy) => {
        if (yy >= base - 2) return pal.deep;
        const l = -0.45 * nx - 0.85 * ny;
        return l > 0.55 ? pal.hi : l > -0.1 ? pal.base : l > -0.55 ? pal.shade : pal.deep;
      },
      pal.line,
      pal.shade,
      (_x, yy) => yy < base,
    )(c);
  });
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h));
}

/** Drifting cloud bank across a sky of width `w`. */
export function cloudBank(ctx: Ctx, w: number, t: number, opts: { y?: number; count?: number; pal?: CloudPal; speed?: number; scale?: number } = {}) {
  const { y = 40, count = 5, pal = CLOUD_DAY, speed = 3, scale = 1 } = opts;
  const span = w + 160;
  for (let i = 0; i < count; i++) {
    const size = (34 + ((i * 29) % 40)) * scale;
    const x = ((((i * 173) % span) + t * speed * (0.6 + (i % 3) * 0.2)) % span) - 80;
    cloud(ctx, x, y + ((i * 41) % 26) * scale, size, 7 + i * 13, pal);
  }
}

// ------------------------------------------------------------------ trees and bushes

export interface LeafPal {
  hi: string;
  light: string;
  base: string;
  shade: string;
  line: string;
}
export const LEAF: LeafPal = { hi: '#9ce05a', light: '#5cc23a', base: '#2f9a36', shade: '#1d6e2c', line: '#0e3a1c' };
export const LEAF_OLIVE: LeafPal = { hi: '#c8d88a', light: '#98b060', base: '#6e8a44', shade: '#4e6630', line: '#23301a' };
export const LEAF_NIGHT: LeafPal = { hi: '#4e8a6a', light: '#356e56', base: '#245444', shade: '#183a34', line: '#0a1a1c' };

const leafTone = (p: LeafPal) => (_i: number, nx: number, ny: number, x: number, y: number) => {
  const l = -0.55 * nx - 0.75 * ny;
  // A few bright leaf specks on the lit side.
  if (l > 0.35 && (x * 7 + y * 13) % 11 === 0) return p.hi;
  return l > 0.5 ? p.light : l > -0.25 ? p.base : p.shade;
};

/** Round leafy tree standing on `groundY`; `size` ≈ canopy width. */
export function tree(ctx: Ctx, x: number, groundY: number, size: number, seed: number, pal: LeafPal = LEAF) {
  const cw = Math.round(size) + 4;
  const trunkH = Math.round(size * 0.45);
  const ch = Math.round(size * 0.85);
  const w = cw;
  const h = ch + trunkH;
  const img = cached(`tr|${w}|${seed}|${pal.line}`, w, h, (c) => {
    const R = rng(seed);
    // Trunk with a fork.
    const tx = Math.round(w / 2) - 2;
    const tw = Math.max(3, Math.round(size / 9));
    c.fillStyle = pal.line;
    c.fillRect(tx - 1, ch - 6, tw + 2, trunkH + 6);
    c.fillStyle = '#8a5a2e';
    c.fillRect(tx, ch - 6, tw, trunkH + 5);
    c.fillStyle = '#5e3a1c';
    c.fillRect(tx + tw - 1, ch - 6, 1, trunkH + 5);
    c.fillStyle = '#b07a44';
    c.fillRect(tx, ch - 6, 1, trunkH + 5);
    c.fillStyle = pal.line;
    c.fillRect(tx - 3, h - 1, tw + 6, 1);
    const cs: Circle[] = [];
    const n = 6 + Math.floor(size / 12);
    const rx = w / 2 - 2;
    const ry = ch / 2 - 1;
    // Clumps around the rim of an ellipse, back ones first, then a big centre clump.
    const ring: Circle[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.3;
      const r = size * (0.19 + 0.07 * R());
      ring.push([w / 2 + Math.cos(a) * (rx - r), ry + 1 + Math.sin(a) * (ry - r) * 0.9, r]);
    }
    ring.sort((p, q) => p[1] - q[1]);
    cs.push([w / 2, ry + 1, Math.min(rx, ry) * 0.8], ...ring);
    cluster(w, ch + 2, cs, leafTone(pal), pal.line, pal.shade)(c);
  });
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(groundY - h));
}

/** Low round bush sitting on `groundY`. */
export function bush(ctx: Ctx, x: number, groundY: number, size: number, seed: number, pal: LeafPal = LEAF) {
  const w = Math.round(size) + 4;
  const h = Math.round(size * 0.6) + 3;
  const img = cached(`bu|${w}|${seed}|${pal.line}`, w, h, (c) => {
    const R = rng(seed);
    const cs: Circle[] = [];
    const n = 3 + Math.floor(size / 12);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const r = size * (0.2 + 0.1 * (1 - Math.abs(k - 0.5) * 2) + 0.04 * R());
      cs.push([2 + k * (w - 4), h - 1 - r * 0.8, r]);
    }
    cluster(w, h, cs, (i, nx, ny, x2, y2) => (y2 >= h - 1 ? null : leafTone(pal)(i, nx, ny, x2, y2)), pal.line, pal.shade)(c);
    c.fillStyle = pal.line;
    c.fillRect(1, h - 1, w - 2, 1);
  });
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(groundY - h));
}

/** Tall slim cypress. */
export function cypress(ctx: Ctx, x: number, groundY: number, height: number, seed: number, pal: LeafPal = LEAF) {
  const w = Math.round(height * 0.32) + 4;
  const h = Math.round(height);
  const img = cached(`cy|${h}|${seed}|${pal.line}`, w, h, (c) => {
    const cs: Circle[] = [];
    for (let y = h - w / 2; y > w / 2; y -= w * 0.28) {
      const k = 1 - y / h;
      cs.push([w / 2, y, (w / 2 - 2) * (1 - k * 0.55)]);
    }
    cluster(w, h, cs, leafTone(pal), pal.line)(c);
  });
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(groundY - h));
}

/** Date palm. */
export function palm(ctx: Ctx, x: number, groundY: number, height: number, seed: number) {
  const w = Math.round(height * 0.9) + 4;
  const h = Math.round(height) + 4;
  const img = cached(`pa|${h}|${seed}`, w, h, (c) => {
    const cx = Math.round(w / 2);
    for (let y = 8; y < h; y++) {
      const bend = Math.round(Math.sin((y / h) * 2) * 2);
      c.fillStyle = '#3a2410';
      c.fillRect(cx - 2 + bend, y, 5, 1);
      c.fillStyle = y % 3 ? '#9a6a38' : '#6e4a24';
      c.fillRect(cx - 1 + bend, y, 3, 1);
    }
    const fronds = 7;
    for (let f = 0; f < fronds; f++) {
      const a = Math.PI + (f / (fronds - 1)) * Math.PI;
      const len = w * 0.46;
      for (let s = 0; s < len; s++) {
        const k = s / len;
        const px = cx + Math.cos(a) * s;
        const py = 9 + Math.sin(a) * s * 0.5 + k * k * len * 0.55;
        c.fillStyle = '#0e3a1c';
        c.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
      }
      for (let s = 0; s < len; s++) {
        const k = s / len;
        const px = cx + Math.cos(a) * s;
        const py = 9 + Math.sin(a) * s * 0.5 + k * k * len * 0.55;
        c.fillStyle = k < 0.5 ? '#5cc23a' : '#2f9a36';
        c.fillRect(Math.round(px), Math.round(py), 1, 1);
      }
    }
    c.fillStyle = '#7a4a24';
    c.fillRect(cx - 3, 8, 3, 3);
    c.fillRect(cx + 1, 9, 3, 3);
  });
  ctx.drawImage(img, Math.round(x - w / 2), Math.round(groundY - h));
}

// ------------------------------------------------------------------ ground

export interface GroundPal {
  tuftHi: string;
  top: string;
  lip: string;
  soil: string;
  soilDark: string;
  soilLight: string;
}
export const GROUND_GRASS: GroundPal = { tuftHi: '#a8e060', top: '#5cc23a', lip: '#2a8a2e', soil: '#5a4030', soilDark: '#3a2a20', soilLight: '#7a5a40' };
export const GROUND_SAND: GroundPal = { tuftHi: '#f8e4a8', top: '#ecc878', lip: '#c89a50', soil: '#b88a50', soilDark: '#8a6234', soilLight: '#d8aa6a' };

/** Grass edge: a bright band with tufts sticking up, a darker lip with drips below. */
export function grassEdge(ctx: Ctx, x0: number, y: number, w: number, pal: GroundPal = GROUND_GRASS, seed = 0) {
  const img = cached(`ge|${w}|${pal.top}|${seed}`, w, 10, (c) => {
    const R = rng(w + seed * 977);
    c.fillStyle = pal.top;
    c.fillRect(0, 3, w, 3);
    c.fillStyle = pal.lip;
    c.fillRect(0, 6, w, 2);
    for (let x = 0; x < w; x++) {
      const r = R();
      if (r < 0.28) {
        // Tuft.
        const th = 1 + Math.floor(R() * 3);
        c.fillStyle = pal.top;
        c.fillRect(x, 3 - th, 1, th);
        c.fillStyle = pal.tuftHi;
        c.fillRect(x, 3 - th, 1, 1);
      } else if (r < 0.4) {
        c.fillStyle = pal.tuftHi;
        c.fillRect(x, 3, 1, 1);
      }
      if (R() < 0.22) {
        c.fillStyle = pal.lip;
        c.fillRect(x, 8, 1, 1 + Math.floor(R() * 2));
      }
    }
  });
  ctx.drawImage(img, Math.round(x0), Math.round(y) - 3);
}

/** Packed soil with rounded stones (the dark band under the grass). */
export function soil(ctx: Ctx, x0: number, y: number, w: number, h: number, pal: GroundPal = GROUND_GRASS) {
  const img = cached(`so|${w}|${h}|${pal.soil}`, w, h, (c) => {
    const R = rng(w * 31 + h);
    c.fillStyle = pal.soil;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 60; i++) {
      const sw = 4 + Math.floor(R() * 6);
      const sh = 2 + Math.floor(R() * 3);
      const sx = Math.floor(R() * w);
      const sy = Math.floor(R() * h);
      c.fillStyle = pal.soilDark;
      c.fillRect(sx + 1, sy, sw - 2, sh);
      c.fillRect(sx, sy + 1, sw, sh - 2 > 0 ? sh - 2 : 1);
      c.fillStyle = pal.soilLight;
      c.fillRect(sx + 1, sy, sw - 3, 1);
    }
  });
  ctx.drawImage(img, Math.round(x0), Math.round(y));
}

/** Soil that tiles seamlessly by world position (for tile maps). */
export function soilAt(ctx: Ctx, x: number, y: number, w: number, h: number, pal: GroundPal = GROUND_GRASS) {
  const S = 160;
  const img = cached(`soT|${pal.soil}`, S, S, (c) => {
    const R = rng(91);
    c.fillStyle = pal.soil;
    c.fillRect(0, 0, S, S);
    for (let i = 0; i < (S * S) / 60; i++) {
      const sw = 4 + Math.floor(R() * 6);
      const sh = 2 + Math.floor(R() * 3);
      const sx = Math.floor(R() * S);
      const sy = Math.floor(R() * S);
      for (const [ox, oy] of [[0, 0], [-S, 0], [0, -S], [-S, -S]]) {
        c.fillStyle = pal.soilDark;
        c.fillRect(sx + ox + 1, sy + oy, sw - 2, sh);
        c.fillRect(sx + ox, sy + oy + 1, sw, Math.max(1, sh - 2));
        c.fillStyle = pal.soilLight;
        c.fillRect(sx + ox + 1, sy + oy, sw - 3, 1);
      }
    }
  });
  const sx = ((x % S) + S) % S;
  const sy = ((y % S) + S) % S;
  const w1 = Math.min(w, S - sx);
  const h1 = Math.min(h, S - sy);
  ctx.drawImage(img, sx, sy, w1, h1, x, y, w1, h1);
  if (w1 < w) ctx.drawImage(img, 0, sy, w - w1, h1, x + w1, y, w - w1, h1);
  if (h1 < h) ctx.drawImage(img, sx, 0, w1, h - h1, x, y + h1, w1, h - h1);
  if (w1 < w && h1 < h) ctx.drawImage(img, 0, 0, w - w1, h - h1, x + w1, y + h1, w - w1, h - h1);
}

// ------------------------------------------------------------------ sparkles

/** Twinkling four-point star (size 1..3). */
export function sparkle(ctx: Ctx, x: number, y: number, size: number, t: number, color = '#fff6b0') {
  const k = 0.5 + 0.5 * Math.sin(t);
  const s = Math.max(1, Math.round(size * (0.5 + k * 0.6)));
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(x - s, y, s * 2 + 1, 1);
  ctx.fillRect(x, y - s, 1, s * 2 + 1);
  if (s >= 2) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 3, 3);
  }
}

// ------------------------------------------------------------------ sky

/** Sky in flat horizontal bands (the stepped gradient of 16-bit games). */
export function skyBands(ctx: Ctx, w: number, h: number, top: string, bottom: string, bands = 8) {
  const a = hexRgb(top);
  const b = hexRgb(bottom);
  for (let i = 0; i < bands; i++) {
    const k = Math.pow(i / (bands - 1), 1.4);
    ctx.fillStyle = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
    const y0 = Math.round((i / bands) * h);
    const y1 = Math.round(((i + 1) / bands) * h);
    ctx.fillRect(0, y0, w, y1 - y0);
  }
}

function hexRgb(h: string): [number, number, number] {
  if (!h.startsWith('#')) {
    const m = h.match(/\d+/g)!.map(Number);
    return [m[0], m[1], m[2]];
  }
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Pixel disc (sun or moon) with a stepped glow ring; no antialiasing. */
export function orb(ctx: Ctx, x: number, y: number, r: number, color: string, glow: string | null) {
  const R = Math.round(r);
  const img = cached(`orb|${R}|${color}|${glow}`, R * 4 + 2, R * 4 + 2, (c) => {
    const o = R * 2 + 1;
    for (let yy = -R * 2; yy <= R * 2; yy++)
      for (let xx = -R * 2; xx <= R * 2; xx++) {
        const d = Math.sqrt(xx * xx + yy * yy);
        if (d <= R) c.fillStyle = color;
        else if (glow && d <= R + 2) c.fillStyle = glow;
        else if (glow && d <= R * 1.7 && (xx + yy) % 2 === 0) c.fillStyle = glow;
        else continue;
        c.fillRect(o + xx, o + yy, 1, 1);
      }
  });
  ctx.drawImage(img, Math.round(x) - R * 2 - 1, Math.round(y) - R * 2 - 1);
}

// ------------------------------------------------------------------ treasure

/** Open treasure chest full of gold, standing on `groundY` (about 34 px wide × `k`). */
export function chest(ctx: Ctx, x: number, groundY: number, t: number, k = 1) {
  const W = 34;
  const H = 30;
  const img = cached('chest', W, H, (c) => {
    const p = (px: number, py: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(px, py, w, h);
    };
    const ol = '#3a1e0a';
    // Open lid (seen from the front, tilted back).
    p(4, 1, 26, 9, ol);
    p(5, 2, 24, 7, '#8a4e1e');
    p(5, 2, 24, 2, '#b8783a');
    p(5, 7, 24, 2, '#5e3212');
    p(9, 1, 3, 9, ol);
    p(22, 1, 3, 9, ol);
    p(10, 2, 1, 7, '#f0c040');
    p(23, 2, 1, 7, '#f0c040');
    // Gold heap.
    p(4, 9, 26, 6, ol);
    const coins = ['#ffd84a', '#f0a818', '#ffe88a', '#e09010'];
    for (let yy = 10; yy < 15; yy++)
      for (let xx = 5; xx < 29; xx++) {
        const top = 10 + Math.round(Math.abs(xx - 17) / 5);
        if (yy < top) continue;
        p(xx, yy, 1, 1, coins[(xx * 3 + yy * 5) % 4]);
      }
    p(11, 11, 2, 1, '#fff6c0');
    p(19, 10, 2, 1, '#fff6c0');
    p(15, 9, 3, 2, '#ff6a8a');
    // Box.
    p(2, 14, 30, 15, ol);
    p(3, 15, 28, 13, '#a0642a');
    for (let yy = 18; yy < 28; yy += 4) p(3, yy, 28, 1, '#7a4418');
    p(3, 15, 28, 2, '#c88a44');
    p(3, 26, 28, 2, '#6a3814');
    // Gold bands and lock.
    p(8, 14, 3, 15, ol);
    p(23, 14, 3, 15, ol);
    p(9, 15, 1, 13, '#f0c040');
    p(24, 15, 1, 13, '#f0c040');
    p(14, 17, 6, 7, ol);
    p(15, 18, 4, 5, '#f0c040');
    p(15, 18, 4, 1, '#fff0a0');
    p(16, 20, 2, 2, ol);
    p(1, 29, 32, 1, 'rgba(20,10,0,0.35)');
  });
  x = Math.round(x);
  groundY = Math.round(groundY);
  // Glow rays rising from the gold.
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 3);
  ctx.fillStyle = '#fff2a0';
  for (let r = -3; r <= 3; r++) {
    const len = (14 + ((r + 3) % 3) * 5) * k;
    for (let s = 0; s < len; s += 2) ctx.fillRect(x + Math.round(r * s * 0.35), groundY - (H - 8) * k - s, 2, 2);
  }
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, x - (W * k) / 2, groundY - H * k, W * k, H * k);
  sparkle(ctx, x - 6 * k + Math.round(Math.sin(t * 2) * 3), groundY - (H - 4) * k, 1 + ((t * 2) % 2 > 1 ? 1 : 0), t * 5);
  sparkle(ctx, x + 8 * k, groundY - (H + 2) * k, 2, t * 4 + 1);
}

/** White dove in flight (wings up or down). */
export function dove(ctx: Ctx, x: number, y: number, flap: number) {
  const up = flap % 2 === 0;
  const img = cached(`dove|${up ? 1 : 0}`, 18, 12, (c) => {
    const p = (px: number, py: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(px, py, w, h);
    };
    const ol = '#3a4a6a';
    // Body and head.
    p(4, 6, 9, 3, ol);
    p(5, 5, 7, 4, ol);
    p(12, 4, 3, 3, ol);
    p(5, 6, 7, 2, '#ffffff');
    p(6, 5, 5, 1, '#eef4ff');
    p(12, 5, 2, 1, '#ffffff');
    p(15, 5, 2, 1, '#f0a020');
    p(13, 5, 1, 1, '#1a1a2a');
    p(2, 7, 3, 1, ol);
    p(1, 6, 2, 1, '#dde8f8');
    // Wings.
    if (up) {
      p(6, 0, 4, 6, ol);
      p(7, 1, 2, 5, '#ffffff');
      p(9, 2, 1, 3, '#c8d8f0');
    } else {
      p(6, 8, 5, 4, ol);
      p(7, 8, 3, 3, '#ffffff');
      p(9, 9, 1, 2, '#c8d8f0');
    }
  });
  ctx.drawImage(img, Math.round(x) - 9, Math.round(y) - 6);
}

/** Checkered floor in perspective, from `top` to the bottom of a `w`×`h` view. */
export function checkerFloor(ctx: Ctx, w: number, h: number, top: number, a = '#e8f2ff', b = '#5a8ee0') {
  const img = cached(`chk2|${w}|${h}|${top}|${a}|${b}`, w, h - top, (c) => {
    const cx = w / 2;
    const hy = -18; // horizon above the floor's top edge
    const K = 170;
    for (let y = 0; y < h - top; y++) {
      const d = y - hy;
      const row = Math.floor(K / d);
      for (let x = 0; x < w; x++) {
        const col = Math.floor(((x - cx) * 2.2) / d);
        c.fillStyle = (row + col) & 1 ? a : b;
        c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#2a4a8a';
    c.fillRect(0, 0, w, 1);
  });
  ctx.drawImage(img, 0, top);
}
