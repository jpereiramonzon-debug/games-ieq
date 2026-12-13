/**
 * Arena stages in high-definition pixel art: every layer is painted pixel by pixel at the screen's
 * real resolution (2 pixels per arena unit), with banded skies and ordered dithering, and the
 * layers slide at different speeds as the fighters move (parallax). Lights, fire, smoke, fog and
 * particles are animated on top. The band where the fighters stand stays darker and calmer so
 * they always read clearly.
 */
import type { StageId } from './fighters';

const VH = 180;
const R = 2;
export const FLOOR_Y = 160;
/** Extra width of the moving layers on each side (arena units). */
const PAD = 26;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)] / 16;
/** Seeded random. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Pixel painter on an ImageData at backing resolution; coordinates are in arena units. */
class Art {
  img: ImageData;
  d: Uint32Array;
  W: number;
  H: number;
  constructor(public w: number) {
    this.W = Math.round(w * R);
    this.H = VH * R;
    this.img = new ImageData(this.W, this.H);
    this.d = new Uint32Array(this.img.data.buffer);
  }
  put(x: number, y: number, c: RGB, a = 1) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return;
    const i = y * this.W + x;
    if (a < 1) {
      const o = this.d[i];
      const or = o & 255;
      const og = (o >> 8) & 255;
      const ob = (o >> 16) & 255;
      c = [or + (c[0] - or) * a, og + (c[1] - og) * a, ob + (c[2] - ob) * a];
    }
    this.d[i] = (255 << 24) | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0]);
  }
  get(x: number, y: number): RGB {
    const o = this.d[Math.max(0, Math.min(this.H - 1, y)) * this.W + Math.max(0, Math.min(this.W - 1, x))];
    return [o & 255, (o >> 8) & 255, (o >> 16) & 255];
  }
  /** Rectangle in arena units. */
  rect(x: number, y: number, w: number, h: number, c: string | RGB, a = 1) {
    const col = typeof c === 'string' ? hex(c) : c;
    const x0 = Math.round(x * R);
    const y0 = Math.round(y * R);
    const x1 = Math.round((x + w) * R);
    const y1 = Math.round((y + h) * R);
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) this.put(xx, yy, col, a);
  }
  /** Sky (or any vertical ramp) in flat bands joined by ordered dithering. */
  bands(stops: string[], y0: number, y1: number, steps = 7) {
    const cols = stops.map(hex);
    const Y0 = Math.round(y0 * R);
    const Y1 = Math.round(y1 * R);
    for (let y = Y0; y < Y1; y++) {
      const t = ((y - Y0) / Math.max(1, Y1 - Y0)) * (cols.length - 1);
      const i = Math.min(cols.length - 2, Math.floor(t));
      const f = t - i;
      const q = f * steps;
      const lo = Math.floor(q) / steps;
      const hi = Math.min(1, lo + 1 / steps);
      const frac = q - Math.floor(q);
      for (let x = 0; x < this.W; x++) this.put(x, y, mixRGB(cols[i], cols[i + 1], frac > bayer(x, y) ? hi : lo));
    }
  }
  /** Filled polygon (arena units), optional flat colour per row via fn. */
  poly(pts: [number, number][], c: string | RGB | ((x: number, y: number) => RGB | null)) {
    const P = pts.map(([x, y]) => [x * R, y * R]);
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [, y] of P) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const col = typeof c === 'string' ? hex(c) : c;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs: number[] = [];
      for (let i = 0; i < P.length; i++) {
        const [ax, ay] = P[i];
        const [bx, by] = P[(i + 1) % P.length];
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
          const cc = typeof col === 'function' ? col(x, y) : col;
          if (cc) this.put(x, y, cc);
        }
    }
  }
  circle(cx: number, cy: number, r: number, c: string | RGB, a = 1) {
    const col = typeof c === 'string' ? hex(c) : c;
    for (let y = Math.floor((cy - r) * R); y <= Math.ceil((cy + r) * R); y++)
      for (let x = Math.floor((cx - r) * R); x <= Math.ceil((cx + r) * R); x++) {
        const dx = (x + 0.5) / R - cx;
        const dy = (y + 0.5) / R - cy;
        if (dx * dx + dy * dy <= r * r) this.put(x, y, col, a);
      }
  }
  /**
   * Mountain / dune / hill silhouette from layered sines, with a lit rim on top and darker,
   * dithered shadow lower down.
   */
  ridge(base: number, amp: number, freq: number, seed: number, body: string, rim?: string, deep?: string, jag = 0) {
    const b = hex(body);
    const rimC = rim ? hex(rim) : null;
    const deepC = deep ? hex(deep) : null;
    for (let x = 0; x < this.W; x++) {
      const u = x / R;
      let h = 0.55 * Math.sin(u * freq + seed) + 0.28 * Math.sin(u * freq * 2.3 + seed * 1.7) + 0.12 * Math.sin(u * freq * 5.1 + seed * 3.1);
      if (jag) h += jag * (Math.abs(((u * freq * 7 + seed) % 2) - 1) - 0.5);
      const top = Math.round((base - amp * h) * R);
      for (let y = Math.max(0, top); y < this.H; y++) {
        let c = b;
        if (deepC) {
          const k = Math.min(1, (y - top) / (40 * R));
          c = mixRGB(b, deepC, k > bayer(x, y) * 0.6 + 0.2 ? k : 0);
        }
        this.put(x, y, c);
      }
      if (rimC) {
        this.put(x, top, rimC);
        // Light on the slopes that face the sun (left).
        const next = base - amp * (0.55 * Math.sin((u + 0.5) * freq + seed) + 0.28 * Math.sin((u + 0.5) * freq * 2.3 + seed * 1.7) + 0.12 * Math.sin((u + 0.5) * freq * 5.1 + seed * 3.1));
        if (next > base - amp * h) this.put(x, top + 1, rimC);
      }
    }
  }
  /** Brick wall: courses of bricks with mortar, lit top edges and dark undersides, a few cracks. */
  bricks(x: number, y: number, w: number, h: number, bw: number, bh: number, base: string, mortar: string, seed = 1) {
    const r = rng(seed);
    const B = hex(base);
    const M = hex(mortar);
    this.rect(x, y, w, h, M);
    for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
      const off = row % 2 ? bw / 2 : 0;
      for (let xx = x - off; xx < x + w; xx += bw) {
        const v = 0.85 + r() * 0.3;
        const c: RGB = [B[0] * v, B[1] * v, B[2] * v];
        const x0 = Math.max(x, xx + 0.5);
        const x1 = Math.min(x + w, xx + bw);
        if (x1 <= x0) continue;
        this.rect(x0, yy + 0.5, x1 - x0, bh - 0.5, c);
        this.rect(x0, yy + 0.5, x1 - x0, 0.5, mixRGB(c, [255, 240, 210], 0.25));
        this.rect(x0, yy + bh - 0.5, x1 - x0, 0.5, mixRGB(c, [20, 10, 30], 0.3));
      }
    }
  }
  /** Fluted column with capital and base. */
  column(x: number, top: number, h: number, wd: number, stone: string, cap: string) {
    const s = hex(stone);
    const lit = mixRGB(s, [255, 246, 220], 0.3);
    const dark = mixRGB(s, [30, 20, 50], 0.45);
    for (let i = 0; i < wd * R; i++) {
      const t = i / (wd * R);
      const c = t < 0.2 ? lit : t > 0.72 ? dark : (i % 4 === 3 ? mixRGB(s, [30, 20, 50], 0.2) : s);
      for (let y = Math.round(top * R); y < Math.round((top + h) * R); y++) this.put(Math.round(x * R) + i, y, c);
    }
    this.rect(x - 2, top - 3, wd + 4, 3, cap);
    this.rect(x - 2, top - 3, wd + 4, 0.5, mixRGB(hex(cap), [255, 255, 230], 0.4));
    this.rect(x - 1, top, wd + 2, 1.5, mixRGB(hex(cap), [20, 10, 30], 0.3));
    this.rect(x - 2, top + h - 2, wd + 4, 2, cap);
  }
  /** Soft haze over everything painted so far (distance), dithered. */
  haze(color: string, amount: number, y0 = 0, y1 = VH) {
    const c = hex(color);
    for (let y = Math.round(y0 * R); y < Math.round(y1 * R); y++)
      for (let x = 0; x < this.W; x++) if (bayer(x, y) < amount && this.d[y * this.W + x] >>> 24) this.put(x, y, c, 0.5);
  }
  /** Cut a hole (arches, windows) so the layer behind shows through. */
  erase(x: number, y: number, w: number, h: number) {
    for (let yy = Math.round(y * R); yy < Math.round((y + h) * R); yy++) for (let xx = Math.round(x * R); xx < Math.round((x + w) * R); xx++) if (xx >= 0 && yy >= 0 && xx < this.W && yy < this.H) this.d[yy * this.W + xx] = 0;
  }
  eraseCircle(cx: number, cy: number, r: number) {
    for (let y = Math.floor((cy - r) * R); y <= Math.ceil(cy * R); y++)
      for (let x = Math.floor((cx - r) * R); x <= Math.ceil((cx + r) * R); x++) {
        const dx = (x + 0.5) / R - cx;
        const dy = (y + 0.5) / R - cy;
        if (dx * dx + dy * dy <= r * r && x >= 0 && y >= 0 && x < this.W && y < this.H) this.d[y * this.W + x] = 0;
      }
  }
  canvas() {
    const cv = document.createElement('canvas');
    cv.width = this.W;
    cv.height = this.H;
    cv.getContext('2d')!.putImageData(this.img, 0, 0);
    return cv;
  }
}

// ------------------------------------------------------------------ helpers shared by stages

function tent(a: Art, x: number, y: number, s: number, c: string, d: string) {
  a.poly([[x, y], [x + 12 * s, y - 13 * s], [x + 24 * s, y]], c);
  a.poly([[x + 12 * s, y - 13 * s], [x + 24 * s, y], [x + 15 * s, y]], d);
  a.poly([[x + 10 * s, y], [x + 12 * s, y - 6 * s], [x + 14 * s, y]], '#2a1a14');
}
function palm(a: Art, x: number, y: number, h: number, trunk: string, leaf: string) {
  for (let i = 0; i < h; i += 1) a.rect(x + Math.sin(i * 0.12) * 1.5, y - i, 2, 1, i % 3 ? trunk : '#3a2414');
  const tx = x + Math.sin(h * 0.12) * 1.5 + 1;
  for (const ang of [-2.6, -2.0, -1.3, -0.6, 0.0]) {
    for (let l = 0; l < 11; l++) {
      const px = tx + Math.cos(ang) * l;
      const py = y - h + Math.sin(ang) * l * 0.55 + (l * l) / 22;
      a.rect(px, py, 1.5, 1, leaf);
    }
  }
}
function floorTiles(a: Art, w: number, base: string, line: string, lit: string, tile: number, gloss = false) {
  a.rect(0, FLOOR_Y, w, VH - FLOOR_Y, base);
  const L = hex(line);
  for (let y = FLOOR_Y; y < VH; y += 5) a.rect(0, y, w, 0.5, L);
  for (let y = FLOOR_Y, row = 0; y < VH; y += 5, row++) for (let x = (row % 2) * (tile / 2); x < w; x += tile) a.rect(x, y, 0.5, 5, L);
  a.rect(0, FLOOR_Y, w, 1, lit);
  if (gloss) for (let x = 0; x < w; x += 3) a.rect(x, FLOOR_Y + 2 + ((x * 7) % 9), 1.5, 0.5, lit, 0.35);
}
function ground(a: Art, w: number, top: string, body: string, deep: string, seed: number, tufts?: string) {
  const r = rng(seed);
  a.bands([top, body, deep], FLOOR_Y, VH, 4);
  a.rect(0, FLOOR_Y, w, 1, top);
  for (let i = 0; i < w * 0.9; i++) {
    const x = r() * w;
    const y = FLOOR_Y + 2 + r() * (VH - FLOOR_Y - 3);
    a.rect(x, y, 1 + r(), 0.5, r() < 0.5 ? deep : top, 0.7);
  }
  if (tufts) for (let x = 0; x < w; x += 3 + r() * 5) for (let k = 0; k < 3; k++) a.rect(x + k, FLOOR_Y - 1 - (k === 1 ? 1 : 0), 0.5, 1 + (k === 1 ? 1 : 0), tufts);
}

// ------------------------------------------------------------------ stage painters

type Layers = { sky: Art; far: Art; mid: Art; near: Art; floor: Art };

function blank(w: number): Layers {
  return { sky: new Art(w), far: new Art(w + PAD * 2), mid: new Art(w + PAD * 2), near: new Art(w + PAD * 2), floor: new Art(w) };
}
/** Transparent layers start empty (alpha 0). */
const clear = (a: Art) => a.d.fill(0);

function paint(id: StageId, w: number): Layers {
  const L = blank(w);
  for (const k of ['far', 'mid', 'near', 'floor'] as const) clear(L[k]);
  const W = w + PAD * 2;
  const r = rng(id.length * 97 + 13);
  switch (id) {
    case 'ela': {
      // Valley of Elah at dawn: two armies camped on facing hills.
      L.sky.bands(['#3a5a9a', '#7a9ad0', '#e8b890', '#f8d8a8'], 0, FLOOR_Y, 8);
      L.sky.circle(w * 0.78, 38, 9, '#fff4d0');
      L.sky.circle(w * 0.78, 38, 13, '#fff4d0', 0.25);
      L.far.ridge(100, 20, 0.018, 1.3, '#7a8ab8', '#a8b8e0', '#6a7aa8');
      L.far.haze('#e8c8b0', 0.3, 60, 110);
      L.mid.ridge(122, 14, 0.025, 2.1, '#6a8a4a', '#9ab870', '#4a6a34');
      for (let k = 0; k < 5; k++) tent(L.mid, 8 + k * 20, 125 - (k % 2) * 3, 0.75, '#e8dcc0', '#b8a888');
      for (let k = 0; k < 5; k++) tent(L.mid, W - 108 + k * 20, 124 - (k % 2) * 3, 0.75, '#c86a4a', '#8a3a2a');
      for (const x of [30, 72, W - 70, W - 30]) L.mid.rect(x, 96, 0.5, 26, '#3a2a1a');
      L.near.ridge(146, 8, 0.04, 4.2, '#4a6a30', '#7a9a48', '#34502a');
      for (let i = 0; i < 9; i++) {
        const x = r() * W;
        L.near.poly([[x, 150], [x + 4 + r() * 4, 144 - r() * 4], [x + 9 + r() * 4, 150]], '#6a6a5a');
      }
      // The brook where David picked the stones.
      L.near.rect(W * 0.44, 151, W * 0.12, 2, '#5a9ad0');
      L.near.rect(W * 0.46, 151, W * 0.04, 0.5, '#c8e8ff');
      ground(L.floor, w, '#a8945a', '#8a7444', '#6a5634', 3, '#7a9a48');
      break;
    }
    case 'egito': {
      // Pharaoh's throne hall: colossal statues, painted columns, light falling through high windows.
      L.sky.bands(['#2a1a10', '#4a2c18', '#6a3e20'], 0, FLOOR_Y, 6);
      L.far.bricks(0, 20, W, 140, 10, 5, '#a8783e', '#6a4620', 5);
      for (let x = 20; x < W; x += 70) {
        // Hieroglyph band.
        for (let k = 0; k < 6; k++) L.far.rect(x + k * 5, 50 + ((k * 3) % 4), 2.5, 2.5, ['#2a5ad8', '#3aa04a', '#d8382a', '#e8b830'][k % 4]);
        // Colossus of Pharaoh.
        L.far.poly([[x + 6, 150], [x + 9, 92], [x + 14, 86], [x + 22, 86], [x + 27, 92], [x + 30, 150]], '#8a6230');
        L.far.poly([[x + 12, 86], [x + 18, 70], [x + 24, 86]], '#d8a840');
        L.far.circle(x + 18, 80, 5, '#9a7038');
        L.far.rect(x + 14, 100, 8, 30, '#7a5428');
      }
      L.far.haze('#2a1608', 0.35);
      for (let x = 6; x < W; x += 46) {
        L.mid.column(x, 30, 130, 12, '#e8d0a0', '#e8b830');
        for (let y = 50; y < 150; y += 14) L.mid.rect(x, y, 12, 2, ['#2a5ad8', '#3aa04a', '#d8382a'][(y / 14) % 3 | 0]);
      }
      L.mid.rect(0, 24, W, 6, '#e8b830');
      L.mid.rect(0, 27, W, 1, '#8a5a14');
      floorTiles(L.floor, w, '#c89a58', '#8a6430', '#f0d090', 18, true);
      break;
    }
    case 'carmelo': {
      // Mount Carmel: storm clouds over the sea, the altar burning on the summit.
      L.sky.bands(['#1a1438', '#4a2a5a', '#a84a5a', '#f8904a'], 0, FLOOR_Y, 8);
      L.sky.rect(0, 118, w, 6, '#3a3a6a');
      L.sky.rect(0, 118, w, 0.5, '#f8b06a');
      for (let i = 0; i < 40; i++) L.sky.rect(r() * w, 119 + r() * 5, 2 + r() * 4, 0.5, '#f8b06a', 0.5);
      L.far.poly([[W * 0.2, 160], [W * 0.5, 46], [W * 0.8, 160]], '#3a2438');
      L.far.poly([[W * 0.5, 46], [W * 0.8, 160], [W * 0.56, 160]], '#2a1a2a');
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4 - (k > 2 ? 1 : 0); j++) L.far.rect(W * 0.5 - 7 + j * 4, 44 - k * 2.5, 3.5, 2.5, k % 2 ? '#8a7a6a' : '#a89a8a');
      L.mid.ridge(132, 14, 0.03, 5.1, '#4a2e34', '#8a5a50', '#2e1c24', 0.6);
      L.near.ridge(150, 7, 0.05, 2.7, '#3a2228', '#6a4440', undefined, 1.5);
      ground(L.floor, w, '#7a5a48', '#5a4034', '#3a2824', 7);
      break;
    }
    case 'jerusalem': {
      // Herod's palace by night, Jerusalem's lights beyond the arcade.
      L.sky.bands(['#05081a', '#0e1834', '#22305a'], 0, FLOOR_Y, 6);
      for (let i = 0; i < 90; i++) L.sky.rect(r() * w, r() * 90, 0.5, 0.5, r() < 0.2 ? '#ffffff' : '#9ab0e0');
      L.sky.circle(w * 0.16, 30, 8, '#f4f0dc');
      L.sky.circle(w * 0.16 + 3, 28, 7, '#0e1834');
      // City on the hill, with the Temple.
      L.far.poly([[0, 120], [W * 0.3, 104], [W * 0.6, 108], [W, 118], [W, 160], [0, 160]], '#18203a');
      for (let x = 4; x < W; x += 7 + r() * 6) {
        const h = 8 + r() * 14;
        L.far.rect(x, 112 - h * 0.6, 6, h, '#202a48');
        if (r() < 0.6) L.far.rect(x + 2, 112 - h * 0.3, 1, 1, '#ffd27a');
      }
      L.far.rect(W * 0.42, 82, 26, 26, '#2a3456');
      L.far.rect(W * 0.42, 82, 26, 2, '#e8c870');
      L.mid.rect(0, 64, W, 96, '#2a2238');
      for (let x = 0; x < W; x += 40) {
        // Open arches onto the city; a low balustrade below them.
        L.mid.erase(x + 7, 80, 26, 56);
        L.mid.eraseCircle(x + 20, 80, 13);
        L.mid.rect(x + 7, 136, 26, 3, '#d8d0c0');
        for (let b = x + 9; b < x + 32; b += 4) L.mid.rect(b, 139, 2, 21, '#b8b0a8');
        L.mid.column(x, 64, 96, 7, '#d8d0c0', '#e8b830');
      }
      L.mid.rect(0, 58, W, 6, '#e8b830');
      floorTiles(L.floor, w, '#c8c0b8', '#8a8290', '#f0ecf0', 10, true);
      for (let y = FLOOR_Y, row = 0; y < VH; y += 5, row++) for (let x = (row % 2) * 10; x < w; x += 20) L.floor.rect(x, y + 0.5, 10, 4.5, '#a8a0a8', 0.6);
      break;
    }
    case 'babilonia': {
      // Babylon at dusk: ziggurat, hanging gardens and the Ishtar Gate.
      L.sky.bands(['#2a0c1a', '#8a2a2a', '#e8703a', '#f8b060'], 0, FLOOR_Y, 8);
      L.sky.circle(w * 0.5, 104, 16, '#ffd080', 0.7);
      for (let k = 0; k < 6; k++) {
        const wd = 150 - k * 22;
        L.far.rect(W / 2 - wd / 2, 140 - k * 16, wd, 16, k % 2 ? '#6a3020' : '#7a3a24');
        L.far.rect(W / 2 - wd / 2, 140 - k * 16, wd, 1, '#c87040');
      }
      L.far.rect(W / 2 - 4, 48, 8, 92, '#5a2618');
      L.far.haze('#c8603a', 0.25);
      // Hanging gardens on terraces.
      for (const gx of [W * 0.18, W * 0.82]) {
        for (let t = 0; t < 3; t++) {
          L.mid.rect(gx - 30 + t * 6, 108 + t * 14, 60 - t * 12, 14, '#8a5034');
          for (let i = 0; i < 16; i++) L.mid.circle(gx - 28 + t * 6 + r() * (56 - t * 12), 108 + t * 14 + r() * 3, 2 + r() * 2, r() < 0.5 ? '#3a7a34' : '#5a9a3a');
          for (let i = 0; i < 6; i++) L.mid.rect(gx - 26 + t * 6 + r() * (52 - t * 12), 110 + t * 14, 0.5, 6 + r() * 6, '#2a5a24');
        }
      }
      // Ishtar Gate walls on the sides.
      for (const gx of [0, W - 46]) {
        L.near.bricks(gx, 72, 46, 88, 5, 3, '#2a4ab0', '#18286a', gx + 3);
        L.near.rect(gx, 72, 46, 3, '#e8b830');
        for (const ly of [92, 122]) {
          const lx = gx + 12;
          L.near.rect(lx, ly, 18, 6, '#e8b830');
          L.near.rect(lx + 14, ly - 4, 7, 7, '#e8b830');
          L.near.rect(lx + 1, ly + 6, 3, 5, '#e8b830');
          L.near.rect(lx + 13, ly + 6, 3, 5, '#e8b830');
          L.near.rect(lx - 4, ly, 5, 1.5, '#e8b830');
        }
      }
      floorTiles(L.floor, w, '#8a5038', '#5a2e20', '#c8804a', 8);
      break;
    }
    case 'dagom': {
      // The temple of Dagon: a fortress hall with the idol in the dark.
      L.sky.bands(['#0a0608', '#1a1214', '#2a1e1a'], 0, FLOOR_Y, 5);
      L.far.bricks(0, 0, W, 160, 12, 6, '#3a2e26', '#1a1410', 9);
      // The idol.
      const ix = W / 2;
      L.far.poly([[ix - 18, 160], [ix - 14, 90], [ix - 10, 70], [ix + 10, 70], [ix + 14, 90], [ix + 18, 160]], '#2a2420');
      L.far.circle(ix, 58, 12, '#2a2420');
      L.far.poly([[ix - 18, 140], [ix - 30, 160], [ix + 30, 160], [ix + 18, 140]], '#241e1a');
      L.far.haze('#0a0606', 0.4);
      for (const x of [W * 0.1, W * 0.3, W * 0.7, W * 0.9 - 14]) L.mid.column(x, 14, 146, 14, '#6a5a4c', '#8a7a5a');
      L.mid.rect(0, 8, W, 6, '#4a3a2e');
      for (let x = 10; x < W; x += 34) for (let y = 14; y < 44; y += 2) L.mid.rect(x + (y % 4 === 0 ? 0 : 0.5), y, 1, 1.5, '#6a6a72');
      floorTiles(L.floor, w, '#4a3a2e', '#2a201a', '#7a6a50', 16);
      break;
    }
    case 'sombras': {
      // A mystical forest: twisted trees, glowing mushrooms and fog.
      L.sky.bands(['#04100c', '#0c2a24', '#1a4038'], 0, FLOOR_Y, 6);
      L.sky.circle(w * 0.7, 34, 10, '#c8f0d8', 0.5);
      const tree = (a: Art, x: number, base: number, h: number, col: string, lean: number) => {
        for (let y = 0; y < h; y++) {
          const wd = 7 - (y / h) * 4;
          a.rect(x + Math.sin(y * 0.08) * 3 + lean * y * 0.05, base - y, wd, 1, col);
        }
        for (let b = 0; b < 6; b++) {
          const by = base - h * (0.4 + b * 0.1);
          const dirn = b % 2 ? 1 : -1;
          for (let l = 0; l < 14 + b; l++) a.rect(x + 3 + dirn * l + Math.sin(l * 0.4) * 2, by - l * 0.6, 1.5, 1.5, col);
        }
      };
      for (let i = 0; i < 9; i++) tree(L.far, i * (W / 8) + r() * 10, 150, 90 + r() * 30, '#0e2a22', r() - 0.5);
      L.far.haze('#2a5a4a', 0.35, 70, 160);
      for (let i = 0; i < 5; i++) tree(L.mid, i * (W / 4.5) + r() * 14, 158, 110 + r() * 20, '#081a14', r() - 0.5);
      for (let i = 0; i < 14; i++) {
        const x = r() * W;
        const s = 1 + r() * 1.5;
        L.near.rect(x + s, 156 - 3 * s, s, 3 * s, '#c8e0c8');
        L.near.circle(x + s * 1.5, 156 - 3 * s, 2.2 * s, r() < 0.5 ? '#5af0c8' : '#a87af0');
        L.near.circle(x + s * 1.5, 156 - 3 * s, 4 * s, '#5af0c8', 0.15);
      }
      ground(L.floor, w, '#2a4a34', '#1a3024', '#0e1a14', 11, '#3a6a44');
      break;
    }
    case 'abismo': {
      // The Abyss: a violet void, ruins floating on rocks, lava cracks.
      L.sky.bands(['#05020c', '#180a2e', '#3a0a3a', '#5a1030'], 0, FLOOR_Y, 8);
      for (let i = 0; i < 70; i++) L.sky.rect(r() * w, r() * 120, 0.5, 0.5, r() < 0.3 ? '#ffd0ff' : '#8a6ac0');
      // Nebula wisps.
      for (let i = 0; i < 300; i++) {
        const t = r() * Math.PI * 2;
        L.sky.rect(w * 0.55 + Math.cos(t) * r() * 70, 50 + Math.sin(t) * r() * 22, 1, 0.5, '#c84ac8', 0.25);
      }
      const island = (a: Art, x: number, y: number, s: number, ruin: boolean) => {
        a.poly([[x - 20 * s, y], [x + 20 * s, y], [x + 8 * s, y + 18 * s], [x - 4 * s, y + 24 * s], [x - 12 * s, y + 12 * s]], '#2a1a2e');
        a.rect(x - 20 * s, y, 40 * s, 1.5, '#6a3a6a');
        if (ruin) {
          for (const cxs of [-12, -2, 10]) a.column(x + cxs * s, y - 18 * s, 18 * s, 3 * s, '#5a4a6a', '#7a6a8a');
          a.rect(x - 14 * s, y - 21 * s, 18 * s, 2 * s, '#6a5a7a');
        }
      };
      island(L.far, W * 0.2, 70, 0.8, true);
      island(L.far, W * 0.75, 48, 0.6, false);
      island(L.mid, W * 0.85, 92, 1, true);
      island(L.mid, W * 0.1, 108, 0.7, false);
      L.near.ridge(150, 10, 0.04, 3.3, '#140818', '#4a1a3a', undefined, 2);
      ground(L.floor, w, '#3a1a34', '#1a0c1a', '#0a040a', 13);
      break;
    }
    case 'deserto': {
      // The Judean wilderness at dusk: dunes and the ruins of an old city.
      L.sky.bands(['#1a1438', '#6a2a4a', '#d8603a', '#f8c070'], 0, FLOOR_Y, 8);
      L.sky.circle(w * 0.7, 96, 15, '#ffe8a0');
      L.sky.rect(0, 96, w, 0.5, '#ffe8a0', 0.4);
      L.far.ridge(118, 12, 0.012, 1.7, '#8a4a3a', '#c8704a', '#6a3428');
      // Ruined arches and broken columns.
      for (const [x, h] of [
        [W * 0.12, 30],
        [W * 0.22, 18],
        [W * 0.62, 34],
        [W * 0.72, 24],
        [W * 0.88, 14],
      ] as const)
        L.mid.column(x, 140 - h, h, 6, '#c89a6a', '#d8aa78');
      L.mid.rect(W * 0.6, 102, 26, 4, '#c89a6a');
      L.mid.rect(W * 0.6, 102, 26, 1, '#f0c890');
      L.mid.ridge(142, 9, 0.02, 3.9, '#b8704a', '#e8a070', '#8a4a30');
      L.near.ridge(152, 6, 0.03, 5.5, '#c8885a', '#f0b880', '#a86a40');
      for (let i = 0; i < 6; i++) {
        const x = r() * W;
        L.near.poly([[x, 154], [x + 3, 148], [x + 8, 147], [x + 11, 154]], '#8a6a4a');
      }
      ground(L.floor, w, '#e0a870', '#c08850', '#9a6a3a', 17);
      break;
    }
  }
  return L;
}

// ------------------------------------------------------------------ cache, parallax and animation

interface Built {
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  near: HTMLCanvasElement;
  floor: HTMLCanvasElement;
}
const cache = new Map<string, Built>();
function built(id: StageId, w: number): Built {
  const key = `${id}|${w}`;
  let b = cache.get(key);
  if (!b) {
    const L = paint(id, w);
    b = { sky: L.sky.canvas(), far: L.far.canvas(), mid: L.mid.canvas(), near: L.near.canvas(), floor: L.floor.canvas() };
    if (cache.size > 10) cache.clear();
    cache.set(key, b);
  }
  return b;
}

/**
 * Draw a stage. `cam` (-1..1) is where the fighters are across the arena: the layers slide
 * against it at different speeds.
 */
export function drawStageHD(ctx: CanvasRenderingContext2D, w: number, id: StageId, t: number, cam = 0) {
  const b = built(id, w);
  const lay = (cv: HTMLCanvasElement, k: number) => ctx.drawImage(cv, Math.round((-PAD - cam * PAD * k) * R) / R, 0, w + PAD * 2, VH);
  ctx.drawImage(b.sky, 0, 0, w, VH);
  live(ctx, w, id, t, 'sky', cam);
  lay(b.far, 0.25);
  live(ctx, w, id, t, 'far', cam);
  lay(b.mid, 0.55);
  live(ctx, w, id, t, 'mid', cam);
  lay(b.near, 0.85);
  // Keep the fighters' band calm: darken the scenery behind them a little.
  const g = ctx.createLinearGradient(0, 70, 0, FLOOR_Y);
  g.addColorStop(0, 'rgba(10,6,20,0)');
  g.addColorStop(1, 'rgba(10,6,20,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 70, w, FLOOR_Y - 70);
  ctx.drawImage(b.floor, 0, 0, w, VH);
  live(ctx, w, id, t, 'floor', cam);
}

const px = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x * R) / R, Math.round(y * R) / R, s, s);
};
/** Pixel flame: a flickering stack of hot pixels with a glow. */
function flame(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 20 * s);
  g.addColorStop(0, 'rgba(255,190,90,0.35)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 20 * s, y - 20 * s, 40 * s, 40 * s);
  for (let i = 0; i < 10; i++) {
    const ph = (t * 2.2 + i * 0.137) % 1;
    const yy = y - ph * 9 * s;
    const xx = x + Math.sin(t * 9 + i * 2.1) * (1 - ph) * 2 * s;
    px(ctx, xx, yy, (1 - ph) * 2.2 * s + 0.5, ph < 0.3 ? '#fff4b0' : ph < 0.6 ? '#ffb040' : '#e8502a');
  }
}
/** Rising smoke column. */
function smoke(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, col = '#6a6070') {
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.25 + i / 9) % 1;
    ctx.globalAlpha = 0.45 * (1 - ph);
    px(ctx, x + Math.sin(ph * 5 + i) * 4 + ph * 10, y - ph * 50, 2 + ph * 5, col);
  }
  ctx.globalAlpha = 1;
}

function live(ctx: CanvasRenderingContext2D, w: number, id: StageId, t: number, layer: 'sky' | 'far' | 'mid' | 'floor', cam: number) {
  const ox = (k: number) => -cam * PAD * k;
  switch (id) {
    case 'ela':
      if (layer === 'sky')
        for (let i = 0; i < 4; i++) {
          const x = ((t * (3 + i) + i * 90) % (w + 60)) - 30;
          ctx.fillStyle = 'rgba(255,240,230,0.55)';
          ctx.fillRect(x, 20 + i * 9, 18 + i * 4, 2);
          ctx.fillRect(x + 4, 18 + i * 9, 10, 2);
        }
      if (layer === 'mid') {
        // Banners and campfire smoke.
        for (const [x, c] of [
          [30, '#e8dcc0'],
          [72, '#3a6ad0'],
          [w + PAD * 2 - 70, '#c83a2a'],
          [w + PAD * 2 - 30, '#e8b830'],
        ] as const) {
          const bx = x - PAD + ox(0.55);
          for (let k = 0; k < 8; k++) px(ctx, bx + k, 96 + Math.sin(t * 6 + k * 0.7) * 1.2, 1, c);
          for (let k = 0; k < 8; k++) px(ctx, bx + k, 97 + Math.sin(t * 6 + k * 0.7) * 1.2, 1, c);
          for (let k = 0; k < 7; k++) px(ctx, bx + k, 98 + Math.sin(t * 6 + k * 0.7) * 1.2, 1, c);
        }
        smoke(ctx, 50 - PAD + ox(0.55), 120, t);
        smoke(ctx, w + PAD - 60 + ox(0.55), 118, t + 0.4);
      }
      break;
    case 'egito':
      if (layer === 'mid') {
        // Light shafts from the windows.
        for (let i = 0; i < 3; i++) {
          const x = w * (0.2 + i * 0.3) + ox(0.4);
          ctx.globalAlpha = 0.08 + 0.03 * Math.sin(t + i);
          ctx.fillStyle = '#fff0c0';
          ctx.beginPath();
          ctx.moveTo(x, 30);
          ctx.lineTo(x + 14, 30);
          ctx.lineTo(x + 44, FLOOR_Y);
          ctx.lineTo(x + 18, FLOOR_Y);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        for (let x = 6 - PAD; x < w + PAD; x += 92) {
          const bx = x + 29 + ox(0.55);
          ctx.fillStyle = '#4a2a10';
          ctx.fillRect(bx - 3, 150, 6, 10);
          ctx.fillStyle = '#e8b830';
          ctx.fillRect(bx - 5, 148, 10, 2);
          flame(ctx, bx, 147, 1, t + x);
        }
      }
      if (layer === 'floor') for (let i = 0; i < 12; i++) px(ctx, ((t * 3 + i * 37) % w), 60 + ((i * 53) % 90) + Math.sin(t + i) * 4, 0.5, 'rgba(255,240,200,0.6)');
      break;
    case 'carmelo':
      if (layer === 'sky') {
        for (let i = 0; i < 5; i++) {
          const x = ((t * (4 + i) + i * 70) % (w + 80)) - 40;
          ctx.fillStyle = i % 2 ? 'rgba(40,24,60,0.7)' : 'rgba(70,40,80,0.6)';
          ctx.fillRect(x, 14 + i * 7, 40 + i * 6, 5);
          ctx.fillRect(x + 6, 11 + i * 7, 22, 4);
        }
        if (Math.sin(t * 0.7) > 0.992) {
          ctx.fillStyle = 'rgba(255,255,240,0.25)';
          ctx.fillRect(0, 0, w, VH);
        }
      }
      if (layer === 'far') flame(ctx, (w + PAD * 2) * 0.5 - PAD + ox(0.25), 40, 1.6, t);
      break;
    case 'jerusalem':
      if (layer === 'far')
        for (let i = 0; i < 16; i++) {
          if (Math.sin(t * 2 + i * 7.3) > 0.6) px(ctx, ((i * 47) % (w + PAD * 2)) - PAD + ox(0.25), 100 + ((i * 13) % 12), 0.5, '#ffe090');
        }
      if (layer === 'mid')
        for (let x = 20 - PAD; x < w + PAD; x += 80) {
          const bx = x + ox(0.55);
          ctx.fillStyle = '#3a2a14';
          ctx.fillRect(bx - 0.5, 64, 1, 14 + Math.sin(t * 1.5 + x) * 0.5);
          ctx.fillStyle = '#e8b830';
          ctx.fillRect(bx - 2, 78, 4, 5);
          flame(ctx, bx, 81, 0.6, t + x);
        }
      break;
    case 'babilonia':
      if (layer === 'far') {
        const fx = (w + PAD * 2) / 2 - PAD + ox(0.25);
        const g = ctx.createRadialGradient(fx, 136, 2, fx, 136, 40);
        g.addColorStop(0, `rgba(255,220,120,${0.7 + 0.1 * Math.sin(t * 8)})`);
        g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = g;
        ctx.fillRect(fx - 40, 96, 80, 64);
        ctx.fillStyle = '#2a0a04';
        ctx.fillRect(fx - 9, 128, 18, 12);
        flame(ctx, fx, 138, 1.3, t);
        smoke(ctx, fx, 110, t, '#4a2a2a');
      }
      if (layer === 'floor') for (let i = 0; i < 16; i++) px(ctx, ((i * 37 + t * 8) % w), VH - ((t * (14 + i) + i * 23) % VH), 0.5, i % 2 ? '#ffb040' : '#ff7030');
      break;
    case 'dagom':
      if (layer === 'far') {
        const ix = (w + PAD * 2) / 2 - PAD + ox(0.25);
        const a = 0.5 + 0.3 * Math.sin(t * 2);
        ctx.fillStyle = `rgba(255,60,40,${a})`;
        ctx.fillRect(ix - 5, 56, 2, 1.5);
        ctx.fillRect(ix + 3, 56, 2, 1.5);
      }
      if (layer === 'mid')
        for (const f of [0.1, 0.3, 0.7, 0.9]) {
          const x = (w + PAD * 2) * f - PAD + (f > 0.8 ? -14 : 0) + 7 + ox(0.55);
          flame(ctx, x, 70, 1, t + f * 10);
        }
      if (layer === 'floor')
        for (let i = 0; i < 14; i++) {
          ctx.globalAlpha = 0.35;
          px(ctx, ((i * 41 + t * 2) % w), 30 + ((i * 29 + t * 5) % 120), 0.5, '#e8d8b0');
          ctx.globalAlpha = 1;
        }
      break;
    case 'sombras':
      if (layer === 'mid') {
        // Drifting fog: thin soft bands, thicker in the middle.
        ctx.fillStyle = '#a8d8c8';
        for (let k = 0; k < 3; k++) {
          const x0 = ((t * (4 + k * 2) + k * 120) % (w + 220)) - 220;
          for (let j = 0; j < 10; j++) {
            ctx.globalAlpha = 0.05 * (1 - Math.abs(j - 4.5) / 5);
            ctx.fillRect(x0 + Math.sin(j) * 8, 116 + k * 12 + j * 0.8, 220, 0.5);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (layer === 'floor')
        for (let i = 0; i < 18; i++) {
          const a = 0.35 + 0.65 * (Math.sin(t * 3 + i) * 0.5 + 0.5);
          ctx.globalAlpha = a;
          px(ctx, ((i * 53) % w) + Math.sin(t * 0.7 + i) * 8, 60 + ((i * 37) % 90) + Math.cos(t * 0.9 + i) * 5, 1, '#d8ff8a');
          ctx.globalAlpha = 1;
        }
      break;
    case 'abismo':
      if (layer === 'sky' && Math.sin(t * 0.9) > 0.985) {
        ctx.strokeStyle = 'rgba(220,160,255,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        let x = w * 0.6;
        ctx.moveTo(x, 0);
        for (let y = 0; y < 100; y += 12) ctx.lineTo((x += Math.sin(y * 13.1) * 10), y);
        ctx.stroke();
      }
      if (layer === 'floor') {
        for (let x = 10; x < w; x += 46) {
          ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 2 + x);
          ctx.strokeStyle = '#ff3a5a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, FLOOR_Y + 4);
          ctx.lineTo(x + 7, FLOOR_Y + 8);
          ctx.lineTo(x + 5, FLOOR_Y + 13);
          ctx.lineTo(x + 14, FLOOR_Y + 17);
          ctx.moveTo(x + 7, FLOOR_Y + 8);
          ctx.lineTo(x + 16, FLOOR_Y + 7);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        for (let i = 0; i < 14; i++) px(ctx, ((i * 37 + t * 6) % w), VH - ((t * (10 + i) + i * 29) % VH), 0.5, '#c86aff');
      }
      break;
    case 'deserto':
      if (layer === 'floor')
        for (let i = 0; i < 26; i++) {
          ctx.globalAlpha = 0.5;
          px(ctx, ((t * (30 + (i % 5) * 6) + i * 41) % (w + 20)) - 10, 120 + ((i * 17) % 40) + Math.sin(t * 2 + i) * 2, 0.5, '#f8d8a0');
          ctx.globalAlpha = 1;
        }
      if (layer === 'sky') {
        ctx.fillStyle = 'rgba(30,20,40,0.6)';
        for (let i = 0; i < 3; i++) {
          const x = ((t * 6 + i * 120) % (w + 40)) - 20;
          const y = 40 + i * 12 + Math.sin(t * 2 + i) * 3;
          ctx.fillRect(x, y, 1, 0.5);
          ctx.fillRect(x - 1.5, y - 0.5 - (Math.sin(t * 9 + i) > 0 ? 0.5 : 0), 1.5, 0.5);
          ctx.fillRect(x + 1, y - 0.5 - (Math.sin(t * 9 + i) > 0 ? 0.5 : 0), 1.5, 0.5);
        }
      }
      break;
  }
}
