/**
 * Sky, parallax scenery and light for the side-view stages and the
 * cinematic transitions. Each (theme, time of day) pair is painted once into
 * wide strips that scroll at different speeds; time changes crossfade.
 */
import type { ThemeId, TimeOfDay } from './level';
import { bush, CLOUD_DAWN, CLOUD_DAY, CLOUD_DUSK, CLOUD_STORM, cloudBank, cypress, LEAF, LEAF_NIGHT, LEAF_OLIVE, orb, palm, skyBands, sparkle, tree } from '../pixel/art';

export interface Sky {
  top: string;
  bottom: string;
  /** Sun or moon: x, y as fractions of the view, radius, colour. */
  orb: [number, number, number, string] | null;
  stars: number;
  /** Darkness 0..1 (torches and the hero carry light). */
  dark: number;
  /** Colour cast over the scenery. */
  cast: string;
  rain?: boolean;
}

export const SKIES: Record<TimeOfDay, Sky> = {
  dawn: { top: '#5a6ad0', bottom: '#ffc89a', orb: [0.18, 0.62, 14, '#fff0c8'], stars: 0.2, dark: 0.12, cast: '#f0a080' },
  day: { top: '#1e8ee8', bottom: '#b4e2ff', orb: [0.78, 0.16, 12, '#fff8d8'], stars: 0, dark: 0, cast: '#ffffff' },
  sunset: { top: '#3e2e86', bottom: '#ff9a50', orb: [0.82, 0.6, 18, '#ffb060'], stars: 0.1, dark: 0.22, cast: '#ff9a60' },
  night: { top: '#080c26', bottom: '#28305e', orb: [0.75, 0.18, 9, '#f0f0e0'], stars: 1, dark: 0.58, cast: '#4a5a9a' },
  storm: { top: '#1e2430', bottom: '#4a5260', orb: null, stars: 0, dark: 0.38, cast: '#6a7a8a', rain: true },
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c: RGB) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
export const mixHex = (a: string, b: string, k: number) => {
  const x = hex(a);
  const y = hex(b);
  return css([x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]);
};
const toHex = (c: string) => {
  if (c.startsWith('#')) return c;
  const m = c.match(/\d+/g)!.map(Number);
  return (
    '#' +
    m
      .slice(0, 3)
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
};

/** Base colours of the far and middle layers for each theme. */
const LAYERS: Record<ThemeId, { far: string; mid: string; kind: 'hills' | 'dunes' | 'columns' | 'rock' | 'sea' | 'town' | 'persian' | 'garden' | 'apadana' }> = {
  village: { far: '#6a9a8a', mid: '#4a8a3a', kind: 'hills' },
  desert: { far: '#d8a060', mid: '#c8843a', kind: 'dunes' },
  egypt: { far: '#d8a868', mid: '#b8803a', kind: 'dunes' },
  palace: { far: '#a87a6a', mid: '#8a7a96', kind: 'columns' },
  temple: { far: '#9a9a6a', mid: '#d8ccb0', kind: 'columns' },
  cave: { far: '#3a3026', mid: '#4a3e32', kind: 'rock' },
  shore: { far: '#5a8a6a', mid: '#3a6a9a', kind: 'sea' },
  night: { far: '#3a4a6a', mid: '#2a3448', kind: 'town' },
  persia: { far: '#9a8aa0', mid: '#c8a070', kind: 'persian' },
  garden: { far: '#8aa8a0', mid: '#2e6a3a', kind: 'garden' },
  susa: { far: '#5a3a58', mid: '#d8c8a8', kind: 'apadana' },
};

const strips = new Map<string, { distant: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement }>();
const SW = 960;

/** Hash of an integer lattice point, 0..1. */
const hash1 = (i: number, seed: number) => {
  let h = (i * 374761393 + seed * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Fractal noise along a strip, 0..1, seamless over SW so the strip tiles. */
function fbm(x: number, seed: number, oct = 5) {
  let v = 0;
  let a = 1;
  let tot = 0;
  for (let o = 0; o < oct; o++) {
    const cells = 4 << o;
    const fx = (x / SW) * cells;
    const i = Math.floor(fx);
    const s = (1 - Math.cos((fx - i) * Math.PI)) / 2;
    const a0 = hash1((((i % cells) + cells) % cells) + o * 977, seed);
    const a1 = hash1(((((i + 1) % cells) + cells) % cells) + o * 977, seed);
    v += (a0 + (a1 - a0) * s) * a;
    tot += a;
    a *= 0.5;
  }
  return v / tot;
}

type RidgeShape = 'soft' | 'peaks' | 'mesa' | 'dunes';
/**
 * A range of hills or mountains: a fractal ridgeline, faces lit or shaded by their slope (light
 * from the left), stepped bands of shade toward the foot, a bright rim and a dark top line.
 * Returns the ridge height per column so landmarks can stand on it.
 */
function range(g: CanvasRenderingContext2D, base: number, amp: number, col: string, seed: number, shape: RidgeShape, snow?: string) {
  const ys = new Array<number>(SW + 1);
  for (let x = 0; x <= SW; x++) {
    let n = fbm(x, seed, shape === 'dunes' ? 3 : 5);
    if (shape === 'peaks') n = Math.pow(1 - Math.abs(2 * n - 1), 1.6);
    else if (shape === 'mesa') n = Math.min(0.62, n) / 0.62;
    else if (shape === 'dunes') n = Math.pow(n, 1.4);
    ys[x] = Math.round(base - amp * n);
  }
  const line = toHex(mixHex(col, '#0a1420', 0.5));
  const lit = toHex(mixHex(col, '#fff4dc', 0.2));
  const shadow = toHex(mixHex(col, '#141a30', 0.22));
  const band = toHex(mixHex(col, '#141a30', 0.1));
  const top = Math.min(...ys);
  for (let x = 0; x < SW; x++) {
    const y = ys[x];
    const slope = ys[Math.min(SW, x + 6)] - ys[(x + SW - 6) % SW];
    // Face toward the light (rising to the right) or away from it, down to the shaded foot.
    g.fillStyle = slope < -3 ? lit : slope > 3 ? shadow : col;
    g.fillRect(x, y, 1, 200 - y);
    // Stepped bands of shade toward the foot, with a dithered edge.
    g.fillStyle = band;
    const b = y + 18 + ((x >> 2) % 2);
    g.fillRect(x, b, 1, 200 - b);
    if (x % 2 === 0) g.fillRect(x, b - 1, 1, 1);
    // Texture: scattered scrub or stones, denser toward the foot.
    for (let k = 0; k < 3; k++) {
      const yy = y + 4 + Math.floor(hash1(x * 3 + k, seed + 5) * (200 - y - 4));
      if (hash1(x + k * 1000, seed + 9) < 0.18) {
        g.fillStyle = k === 0 ? toHex(mixHex(col, '#fff4dc', 0.12)) : toHex(mixHex(col, '#0a1420', 0.2));
        g.fillRect(x, yy, 1, 1);
      }
    }
    if (snow && y < top + amp * 0.18) {
      g.fillStyle = snow;
      g.fillRect(x, y, 1, Math.max(1, Math.round(top + amp * 0.18 - y) + ((x * 7) % 3)));
    }
    g.fillStyle = line;
    g.fillRect(x, y, 1, 1);
    if (slope < -3) {
      g.fillStyle = toHex(mixHex(col, '#ffffff', 0.32));
      g.fillRect(x, y + 1, 1, 1);
    }
  }
  return ys;
}

/** A walled city on the horizon: walls with merlons, towers, houses and, for a temple, a dome. */
function city(g: CanvasRenderingContext2D, x0: number, ground: number, w: number, stone: string, roof: string, windows: string | null, temple: boolean, seed: number) {
  const dark = toHex(mixHex(stone, '#141a30', 0.3));
  const lit = toHex(mixHex(stone, '#fff4dc', 0.25));
  // Houses behind the wall, stacked up the hill.
  for (let i = 0; i < w / 9; i++) {
    const hx = x0 + 4 + ((i * 37 + seed) % (w - 12));
    const hh = 8 + ((i * 13 + seed) % 14);
    const hw = 7 + (i % 3) * 3;
    g.fillStyle = i % 2 ? stone : lit;
    g.fillRect(hx, ground - 10 - hh, hw, hh + 10);
    g.fillStyle = dark;
    g.fillRect(hx + hw - 2, ground - 10 - hh, 2, hh + 10);
    if (windows) {
      g.fillStyle = windows;
      if ((i + seed) % 2 === 0) g.fillRect(hx + 2, ground - 6 - hh, 2, 2);
    }
  }
  if (temple) {
    const tx = x0 + w * 0.55;
    g.fillStyle = lit;
    g.fillRect(tx - 18, ground - 44, 36, 34);
    g.fillStyle = dark;
    for (let k = -14; k <= 14; k += 7) g.fillRect(tx + k, ground - 40, 2, 26);
    g.fillStyle = roof;
    g.beginPath();
    g.arc(tx, ground - 44, 12, Math.PI, 0);
    g.fill();
    g.fillStyle = toHex(mixHex(roof, '#ffffff', 0.4));
    g.fillRect(tx - 6, ground - 54, 3, 2);
  }
  // City wall with merlons and towers.
  g.fillStyle = stone;
  g.fillRect(x0, ground - 12, w, 14);
  for (let k = 0; k < w; k += 5) g.fillRect(x0 + k, ground - 15, 3, 3);
  g.fillStyle = dark;
  g.fillRect(x0, ground - 4, w, 2);
  for (const tx of [x0, x0 + w * 0.33, x0 + w * 0.7, x0 + w - 8]) {
    g.fillStyle = stone;
    g.fillRect(Math.round(tx), ground - 24, 9, 26);
    for (let k = 0; k < 9; k += 3) g.fillRect(Math.round(tx) + k, ground - 27, 2, 3);
    g.fillStyle = dark;
    g.fillRect(Math.round(tx) + 6, ground - 24, 3, 26);
    if (windows) {
      g.fillStyle = windows;
      g.fillRect(Math.round(tx) + 3, ground - 18, 2, 3);
    }
  }
  // Gate.
  g.fillStyle = dark;
  g.fillRect(x0 + w * 0.5 - 3, ground - 8, 6, 10);
}

/** Thin haze of the horizon colour over a layer: the farther, the paler (aerial perspective). */
function haze(g: CanvasRenderingContext2D, col: string, k: number) {
  const gr = g.createLinearGradient(0, 40, 0, 200);
  gr.addColorStop(0, `rgba(${hex(col).join(',')},${k * 0.4})`);
  gr.addColorStop(1, `rgba(${hex(col).join(',')},${k})`);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = gr;
  g.fillRect(0, 0, SW, 200);
  g.restore();
}

/** Paint (once) the far and middle scenery strips for a theme at a time of day. */
function stripsFor(theme: ThemeId, time: TimeOfDay) {
  const key = `${theme}|${time}`;
  const hit = strips.get(key);
  if (hit) return hit;
  const sky = SKIES[time];
  const L = LAYERS[theme];
  const tone = (c: string, k: number) => toHex(mixHex(toHex(mixHex(c, sky.cast, 0.25)), sky.bottom, k));
  const shadeDark = (c: string) => toHex(mixHex(c, '#0a0c18', sky.dark * 0.8));
  const farCol = shadeDark(tone(L.far, 0.1));
  const midCol = shadeDark(tone(L.mid, 0.04));
  const make = (h: number) => {
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = h;
    return c;
  };
  const distant = make(200);
  const far = make(200);
  const mid = make(200);
  const d = distant.getContext('2d')!;
  const f = far.getContext('2d')!;
  const m = mid.getContext('2d')!;
  const seed = [...theme].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 1000;
  const horizon = sky.bottom;
  // Distant: a high range (snow-capped where it is cool), or low mesas in the desert, and the
  // cities of the story on the horizon.
  if (L.kind !== 'rock' && L.kind !== 'apadana') {
    const dry = L.kind === 'dunes' || theme === 'persia';
    const dCol = shadeDark(tone(dry ? '#d09a68' : '#5a78a8', 0.22));
    const ys = range(d, dry ? 128 : 120, dry ? 34 : 70, dCol, seed, dry ? 'mesa' : 'peaks', dry || time === 'night' ? undefined : shadeDark(tone('#f4f4ff', 0.3)));
    void ys;
    haze(d, horizon, 0.2);
  }
  const leaf = time === 'night' ? LEAF_NIGHT : sky.dark > 0.2 ? LEAF_OLIVE : LEAF;
  // Far: mountains / dunes / sea horizon.
  if (L.kind === 'sea') {
    range(f, 122, 12, farCol, seed + 1, 'soft');
    f.fillStyle = shadeDark(tone('#3a7ab8', 0.1));
    f.fillRect(0, 128, SW, 72);
    f.fillStyle = shadeDark(tone('#8ac0e8', 0.2));
    for (let i = 0; i < 60; i++) f.fillRect((i * 97) % SW, 132 + ((i * 37) % 60), 6 + (i % 3) * 3, 1);
  } else if (L.kind === 'apadana') {
    // Inner wall of the palace hall with tall arched windows open to the sky.
    f.fillStyle = farCol;
    f.fillRect(0, 0, SW, 200);
    for (let x = 40; x < SW; x += 160) {
      f.clearRect(x, 40, 34, 70);
      f.save();
      f.globalCompositeOperation = 'destination-out';
      f.beginPath();
      f.arc(x + 17, 40, 17, Math.PI, 0);
      f.fill();
      f.restore();
      f.fillStyle = toHex(mixHex(farCol, '#e8b830', 0.35));
      f.fillRect(x - 3, 108, 40, 4);
      f.fillRect(x + 16, 24, 2, 86);
      f.fillStyle = farCol;
    }
    for (let x = 0; x < SW; x += 6) {
      f.fillStyle = toHex(mixHex(farCol, ['#3a5ab0', '#e8b830', '#ffffff'][(x / 6) % 3], 0.3));
      f.fillRect(x, 150, 4, 4);
    }
  } else {
    const ys = range(f, 124, L.kind === 'dunes' ? 26 : 40, farCol, seed + 1, L.kind === 'dunes' ? 'dunes' : 'soft');
    // The cities of the story, standing on the far hills.
    const stone = shadeDark(tone(L.kind === 'town' ? '#5a6488' : '#e0d0a8', 0.2));
    const roof = shadeDark(tone('#e8b830', 0.15));
    const lights = time === 'night' || sky.dark > 0.3 ? '#f0c060' : null;
    const on = (x: number, w: number) => Math.max(...ys.slice(x, x + w)) + 4;
    if (theme === 'temple' || theme === 'palace' || theme === 'night') city(f, 400, on(400, 160), 160, stone, roof, lights, true, seed);
    else if (theme === 'village') city(f, 700, on(700, 90), 90, stone, roof, lights, false, seed);
    else if (theme === 'persia') city(f, 120, on(120, 130), 130, stone, shadeDark(tone('#3a6ab8', 0.15)), lights, true, seed);
  }
  if (L.kind !== 'apadana') haze(f, horizon, 0.1);
  if (theme === 'egypt')
    for (const [px, s] of [
      [150, 54],
      [260, 36],
      [640, 70],
      [760, 40],
    ]) {
      f.fillStyle = toHex(mixHex(farCol, '#ffffff', 0.12));
      f.beginPath();
      f.moveTo(px - s, 128);
      f.lineTo(px, 128 - s);
      f.lineTo(px + s, 128);
      f.fill();
      f.fillStyle = toHex(mixHex(farCol, '#000000', 0.12));
      f.beginPath();
      f.moveTo(px, 128 - s);
      f.lineTo(px + s, 128);
      f.lineTo(px, 128);
      f.fill();
    }
  // Middle: silhouettes with detail.
  if (L.kind === 'hills') {
    range(m, 152, 26, midCol, seed + 2, 'soft');
    for (let i = 0; i < 9; i++) {
      const x = (i * 113) % SW;
      if (x > 500 && x < 630) continue;
      const y = 150 - (i % 3) * 5;
      if (i % 3 === 2) bush(m, x + 7, y + 4, 18 + (i % 2) * 6, i, leaf);
      else tree(m, x + 7, y + 4, 22 + (i % 4) * 5, i, leaf);
    }
    // A walled town on the hill.
    m.fillStyle = shadeDark(tone('#d8c49a', 0.2));
    for (const [x, w, h] of [
      [520, 30, 22],
      [548, 22, 30],
      [568, 36, 18],
      [602, 18, 26],
    ]) {
      m.fillRect(x, 140 - h, w, h + 20);
      m.fillStyle = shadeDark(tone('#3a2a1a', 0.1));
      m.fillRect(x + w / 2 - 2, 146 - h + 6, 4, 5);
      m.fillStyle = shadeDark(tone('#d8c49a', 0.2));
    }
  } else if (L.kind === 'dunes') {
    range(m, 158, 20, midCol, seed + 2, 'dunes');
    for (const [i, x] of [90, 330, 560, 820].entries()) palm(m, x, 158, 34 + (i % 2) * 8, i);
  } else if (L.kind === 'persian') {
    // Susa: terraces, stepped battlements, arched gates and palms.
    const brick = shadeDark(tone('#d8b888', 0.15));
    const glaze = shadeDark(tone('#2a5ab0', 0.1));
    const gold = shadeDark(tone('#e8b830', 0.1));
    for (let x = 0; x < SW; x += 70) {
      const h = 34 + ((x * 37) % 46);
      const w = 52 + ((x * 13) % 18);
      m.fillStyle = brick;
      m.fillRect(x, 168 - h, w, h + 40);
      // Stepped merlons.
      for (let k = 0; k < w; k += 8) {
        m.fillRect(x + k, 164 - h, 5, 4);
        m.fillRect(x + k + 1, 161 - h, 3, 3);
      }
      m.fillStyle = glaze;
      m.fillRect(x, 176 - h, w, 4);
      m.fillStyle = gold;
      for (let k = 3; k < w; k += 8) m.fillRect(x + k, 177 - h, 2, 2);
      m.fillStyle = shadeDark('#2a1a14');
      m.fillRect(x + w / 2 - 5, 182 - h + h * 0.4, 10, 30);
      m.beginPath();
      m.arc(x + w / 2, 182 - h + h * 0.4, 5, Math.PI, 0);
      m.fill();
    }
    // Palace on its terrace.
    m.fillStyle = shadeDark(tone('#e8d8b8', 0.1));
    m.fillRect(380, 80, 200, 120);
    for (let x = 390; x < 580; x += 16) {
      m.fillStyle = shadeDark(tone('#f4ecd8', 0.1));
      m.fillRect(x, 60, 6, 40);
      m.fillStyle = gold;
      m.fillRect(x - 2, 58, 10, 3);
    }
    m.fillStyle = shadeDark(tone('#8a2a5a', 0.1));
    m.fillRect(380, 54, 200, 5);
    for (const [i, x] of [60, 300, 640, 880].entries()) palm(m, x, 182, 48 + (i % 2) * 8, i + 5);
  } else if (L.kind === 'garden') {
    range(m, 178, 8, shadeDark(tone('#3a7a3a', 0.1)), seed + 2, 'soft');
    // Pavilion with a dome and slender columns.
    const stone = shadeDark(tone('#ece0c8', 0.1));
    for (const px of [240, 700]) {
      m.fillStyle = stone;
      m.fillRect(px, 96, 80, 6);
      for (let k = 0; k < 5; k++) m.fillRect(px + 4 + k * 17, 102, 5, 60);
      m.beginPath();
      m.arc(px + 40, 96, 26, Math.PI, 0);
      m.fill();
      m.fillStyle = shadeDark(tone('#2a5ab0', 0.15));
      m.fillRect(px + 2, 92, 76, 3);
      m.fillStyle = shadeDark(tone('#e8b830', 0.1));
      m.fillRect(px + 39, 64, 2, 8);
    }
    // Cypresses and round shrubs.
    for (let i = 0; i < 16; i++) {
      const x = (i * 61 + 20) % SW;
      if ((x > 230 && x < 330) || (x > 690 && x < 790)) continue;
      const h = 50 + ((i * 17) % 30);
      if (i % 3 === 1) bush(m, x, 178, 22, i, leaf);
      else cypress(m, x, 178, h, i, leaf);
    }
    // Fountain.
    m.fillStyle = stone;
    m.fillRect(470, 160, 50, 8);
    m.fillRect(490, 140, 10, 20);
    m.fillStyle = shadeDark(tone('#7ac0e8', 0.1));
    m.fillRect(474, 158, 42, 3);
    m.fillRect(494, 132, 2, 10);
  } else if (L.kind === 'apadana') {
    // Hall of columns with bull capitals and the hangings of Esther 1:6.
    const stone = midCol;
    for (let x = 20; x < SW; x += 110) {
      m.fillStyle = stone;
      m.fillRect(x, 30, 14, 170);
      m.fillStyle = toHex(mixHex(stone, '#000000', 0.22));
      m.fillRect(x + 10, 30, 4, 170);
      for (let y = 40; y < 190; y += 8) m.fillRect(x + 4, y, 1, 5);
      // Double-bull capital.
      m.fillStyle = shadeDark(tone('#8a6a4a', 0.1));
      m.fillRect(x - 10, 22, 34, 9);
      m.fillRect(x - 13, 26, 5, 6);
      m.fillRect(x + 22, 26, 5, 6);
      m.fillStyle = shadeDark(tone('#e8b830', 0.1));
      m.fillRect(x - 10, 20, 34, 2);
      // Hangings: white, green and blue on purple cords.
      const cols = ['#f0ece0', '#3a8a5a', '#2a5ab0'];
      for (let k = 0; k < 3; k++) {
        m.fillStyle = shadeDark(tone(cols[k], 0.15));
        m.beginPath();
        m.moveTo(x + 14 + k * 30, 34);
        m.quadraticCurveTo(x + 29 + k * 30, 58, x + 44 + k * 30, 34);
        m.lineTo(x + 44 + k * 30, 40);
        m.quadraticCurveTo(x + 29 + k * 30, 64, x + 14 + k * 30, 40);
        m.fill();
      }
      m.fillStyle = shadeDark(tone('#7a2a8a', 0.1));
      m.fillRect(x + 14, 33, 96, 2);
    }
  } else if (L.kind === 'columns') {
    range(m, 172, 8, midCol, seed + 2, 'soft');
    for (let x = 30; x < SW; x += 120) {
      m.fillStyle = midCol;
      m.fillRect(x, 70, 16, 110);
      m.fillStyle = toHex(mixHex(midCol, '#000000', 0.2));
      m.fillRect(x + 11, 70, 5, 110);
      m.fillStyle = toHex(mixHex(midCol, '#ffffff', 0.15));
      m.fillRect(x - 4, 64, 24, 7);
    }
  } else if (L.kind === 'rock') {
    range(m, 162, 34, midCol, seed + 2, 'peaks');
    m.fillStyle = midCol;
    for (let x = 0; x < SW; x += 40) m.fillRect(x, 0, 18 + ((x * 7) % 14), 18 + ((x * 13) % 30));
  } else if (L.kind === 'sea') {
    for (const x of [200, 640]) {
      m.fillStyle = shadeDark('#5a3a1e');
      m.fillRect(x, 138, 40, 8);
      m.fillRect(x + 18, 100, 2, 38);
      m.fillStyle = shadeDark(tone('#e8e0c8', 0.1));
      m.beginPath();
      m.moveTo(x + 20, 102);
      m.lineTo(x + 38, 132);
      m.lineTo(x + 20, 132);
      m.fill();
    }
  } else {
    // Night town.
    for (let x = 0; x < SW; x += 34) {
      const h = 30 + ((x * 31) % 40);
      m.fillStyle = midCol;
      m.fillRect(x, 170 - h, 30, h + 30);
      m.fillStyle = '#f0c060';
      if ((x / 34) % 2 === 0) m.fillRect(x + 10, 178 - h, 4, 4);
    }
  }
  const out = { distant, far, mid };
  strips.set(key, out);
  return out;
}

/** Paint the sky (gradient, sun or moon, stars) for a time of day. */
export function drawSkyOnly(ctx: CanvasRenderingContext2D, w: number, h: number, time: TimeOfDay, t: number, alpha = 1) {
  const s = SKIES[time];
  ctx.globalAlpha = alpha;
  skyBands(ctx, w, h, s.top, s.bottom, 10);
  if (s.stars)
    for (let i = 0; i < 70; i++) {
      const x = (i * 137) % w;
      const y = (i * 53) % Math.round(h * 0.6);
      ctx.globalAlpha = alpha * s.stars * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7));
      if (i % 9 === 0) sparkle(ctx, x, y, 1 + (i % 2), t * 2 + i, '#fff8d0');
      else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  ctx.globalAlpha = alpha;
  if (s.orb) {
    const [fx, fy, r, c] = s.orb;
    const x = fx * w;
    const y = fy * h;
    orb(ctx, x, y, r, c, time === 'night' ? 'rgba(240,240,224,0.25)' : 'rgba(255,248,210,0.45)');
    if (time === 'night') orb(ctx, x + r * 0.45, y - r * 0.2, r * 0.85, mixHex(s.top, s.bottom, fy * 0.8), null);
  }
  const pal = time === 'storm' ? CLOUD_STORM : time === 'sunset' ? CLOUD_DUSK : time === 'dawn' ? CLOUD_DAWN : time === 'day' ? CLOUD_DAY : null;
  if (pal) cloudBank(ctx, w, t, { y: Math.round(h * 0.3), count: Math.max(3, Math.round(w / 90)), pal, speed: time === 'storm' ? 8 : 2.5 });
  ctx.globalAlpha = 1;
}

/** Sky plus the two scrolling scenery layers. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeId, time: TimeOfDay, t: number, camX: number, camY = 0, alpha = 1) {
  drawSkyOnly(ctx, w, h, time, t, alpha);
  const { distant, far, mid } = stripsFor(theme, time);
  ctx.globalAlpha = alpha;
  const draw = (img: HTMLCanvasElement, k: number, dy: number) => {
    const off = ((-camX * k) % SW) - SW;
    for (let x = off; x < w; x += SW) ctx.drawImage(img, Math.round(x), Math.round(dy));
  };
  draw(distant, 0.05, h - 200 - camY * 0.04 - 6);
  draw(far, 0.15, h - 200 - camY * 0.1 + 10);
  draw(mid, 0.4, h - 200 - camY * 0.25 + 20);
  ctx.globalAlpha = 1;
}

/** Darkness with holes of light (torches, the hero). Uses a reusable offscreen canvas. */
let lightCv: HTMLCanvasElement | null = null;
export function drawLights(ctx: CanvasRenderingContext2D, w: number, h: number, dark: number, lights: [number, number, number][], tint = '#0a0c24') {
  if (dark <= 0.01) return;
  if (!lightCv) lightCv = document.createElement('canvas');
  if (lightCv.width !== w || lightCv.height !== h) {
    lightCv.width = w;
    lightCv.height = h;
  }
  const l = lightCv.getContext('2d')!;
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, w, h);
  l.fillStyle = tint;
  l.globalAlpha = dark;
  l.fillRect(0, 0, w, h);
  l.globalAlpha = 1;
  l.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of lights) {
    if (x < -r || x > w + r || y < -r || y > h + r) continue;
    const g = l.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = g;
    l.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.drawImage(lightCv, 0, 0);
}

/** Default time of day for a theme. */
export const themeTime = (theme: ThemeId): TimeOfDay => (theme === 'night' ? 'night' : theme === 'cave' ? 'night' : theme === 'palace' || theme === 'susa' ? 'sunset' : 'day');
