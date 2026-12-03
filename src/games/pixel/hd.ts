/**
 * HD display for the pixel-art canvases.
 *
 * The games draw at low resolution (about 180 px tall). Instead of stretching that image with
 * blocky nearest-neighbour scaling, every `canvas.pixelated` gets a display layer drawn at the
 * screen's real resolution (capped at 4K) through an xBR-lv2 upscaler: diagonal and curved edges
 * come out smooth while flat colours and outlines stay sharp. The game's own canvas stays in place
 * (transparent) so layout, input and coordinates are unchanged. A canvas can opt out with
 * `data-nohd`.
 */

const VS = `attribute vec2 p;
varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

// xBR level 2 (after Hyllian's public-domain shader), arbitrary output scale, with alpha.
const FS = `precision highp float;
uniform sampler2D tex;
uniform vec2 src;
uniform vec2 dst;
varying vec2 uv;
const vec4 Ao = vec4(1.0, -1.0, -1.0, 1.0);
const vec4 Bo = vec4(1.0, 1.0, -1.0, -1.0);
const vec4 Co = vec4(1.5, 0.5, -0.5, 0.5);
const vec4 Ax = vec4(1.0, -1.0, -1.0, 1.0);
const vec4 Bx = vec4(0.5, 2.0, -0.5, -2.0);
const vec4 Cx = vec4(1.0, 1.0, -0.5, 0.0);
const vec4 Ay = vec4(1.0, -1.0, -1.0, 1.0);
const vec4 By = vec4(2.0, 0.5, -2.0, -0.5);
const vec4 Cy = vec4(2.0, 0.0, -1.0, 0.5);
const vec4 Ci = vec4(0.25, 0.25, 0.25, 0.25);
const vec4 Y = vec4(0.2126, 0.7152, 0.0722, 0.6);
vec4 T(vec2 c) { return texture2D(tex, (floor(c) + 0.5) / src); }
float L(vec4 c) { return dot(c, Y) * 48.0; }
vec4 df(vec4 a, vec4 b) { return abs(a - b); }
vec4 eq(vec4 a, vec4 b) { return step(df(a, b), vec4(15.0)); }
vec4 ne(vec4 a, vec4 b) { return 1.0 - eq(a, b); }
vec4 wd(vec4 a, vec4 b, vec4 c, vec4 d, vec4 e, vec4 f, vec4 g, vec4 h) {
  return df(a, b) + df(a, c) + df(d, e) + df(d, f) + 4.0 * df(g, h);
}
float cdf(vec4 a, vec4 b) { vec4 d = abs(a - b); return d.r + d.g + d.b + d.a; }
void main() {
  vec2 pos = uv * src;
  vec2 fp = fract(pos);
  vec2 c = floor(pos);
  vec4 A1 = T(c + vec2(-1.0, -2.0)), B1 = T(c + vec2(0.0, -2.0)), C1 = T(c + vec2(1.0, -2.0));
  vec4 A0 = T(c + vec2(-2.0, -1.0)), A = T(c + vec2(-1.0, -1.0)), B = T(c + vec2(0.0, -1.0)), C = T(c + vec2(1.0, -1.0)), C4 = T(c + vec2(2.0, -1.0));
  vec4 D0 = T(c + vec2(-2.0, 0.0)), D = T(c + vec2(-1.0, 0.0)), E = T(c), F = T(c + vec2(1.0, 0.0)), F4 = T(c + vec2(2.0, 0.0));
  vec4 G0 = T(c + vec2(-2.0, 1.0)), G = T(c + vec2(-1.0, 1.0)), H = T(c + vec2(0.0, 1.0)), I = T(c + vec2(1.0, 1.0)), I4 = T(c + vec2(2.0, 1.0));
  vec4 G5 = T(c + vec2(-1.0, 2.0)), H5 = T(c + vec2(0.0, 2.0)), I5 = T(c + vec2(1.0, 2.0));
  vec4 b = vec4(L(B), L(D), L(H), L(F));
  vec4 cc = vec4(L(C), L(A), L(G), L(I));
  vec4 e = vec4(L(E));
  vec4 d = b.yzwx, f = b.wxyz, g = cc.zwxy, h = b.zwxy, i = cc.wxyz;
  vec4 i4 = vec4(L(I4), L(C1), L(A0), L(G5));
  vec4 i5 = vec4(L(I5), L(C4), L(A1), L(G0));
  vec4 h5 = vec4(L(H5), L(F4), L(B1), L(D0));
  vec4 f4 = h5.yzwx;
  vec4 fx = Ao * fp.y + Bo * fp.x;
  vec4 fxl = Ax * fp.y + Bx * fp.x;
  vec4 fxu = Ay * fp.y + By * fp.x;
  vec2 sc = dst / src;
  vec4 delta = vec4(1.0 / sc.x, 1.0 / sc.y, 1.0 / sc.x, 1.0 / sc.y) * 0.5;
  vec4 deltaL = vec4(0.5 / sc.x, 1.0 / sc.y, 0.5 / sc.x, 1.0 / sc.y) * 0.5;
  vec4 deltaU = deltaL.yxwz;
  vec4 r0 = ne(e, f) * ne(e, h);
  vec4 r1 = r0 * clamp(ne(f, b) * ne(h, d) + eq(e, i) * ne(f, i4) * ne(h, i5) + eq(e, g) + eq(e, cc), 0.0, 1.0);
  vec4 r2l = ne(e, g) * ne(d, g);
  vec4 r2u = ne(e, cc) * ne(b, cc);
  vec4 fx45i = clamp((fx + delta - Co - Ci) / (2.0 * delta), 0.0, 1.0);
  vec4 fx45 = clamp((fx + delta - Co) / (2.0 * delta), 0.0, 1.0);
  vec4 fx30 = clamp((fxl + deltaL - Cx) / (2.0 * deltaL), 0.0, 1.0);
  vec4 fx60 = clamp((fxu + deltaU - Cy) / (2.0 * deltaU), 0.0, 1.0);
  vec4 wd1 = wd(e, cc, g, i, h5, f4, h, f);
  vec4 wd2 = wd(h, d, i5, f, i4, b, e, i);
  vec4 edri = step(wd1, wd2) * r0;
  vec4 edr = step(wd1 + 0.1, wd2) * r1;
  vec4 edrl = step(2.0 * df(f, g), df(h, cc)) * r2l * edr;
  vec4 edru = step(2.0 * df(h, cc), df(f, g)) * r2u * edr;
  fx45 *= edr; fx30 *= edrl; fx60 *= edru; fx45i *= edri;
  vec4 px = step(df(e, f), df(e, h));
  vec4 m = max(max(fx30, fx60), max(fx45, fx45i));
  vec4 res1 = mix(E, mix(H, F, px.x), m.x);
  res1 = mix(res1, mix(B, D, px.z), m.z);
  vec4 res2 = mix(E, mix(F, B, px.y), m.y);
  res2 = mix(res2, mix(D, H, px.w), m.w);
  gl_FragColor = mix(res1, res2, step(cdf(E, res1), cdf(E, res2)));
}`;

/** 4K cap: at most 3840×2160 worth of output pixels per canvas. */
const MAX_PX = 3840 * 2160;

interface Layer {
  src: HTMLCanvasElement;
  out: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

let gl: WebGLRenderingContext | null = null;
let glc: HTMLCanvasElement;
let tex: WebGLTexture | null = null;
let uSrc: WebGLUniformLocation | null = null;
let uDst: WebGLUniformLocation | null = null;
const layers = new Map<HTMLCanvasElement, Layer>();
/** Output resolution factor: drops (down to the game's own size) when frames run slow. */
let quality = 1;
let slow = 0;
let lastT = 0;

function initGL(): boolean {
  glc = document.createElement('canvas');
  gl = glc.getContext('webgl', { premultipliedAlpha: false, antialias: false, alpha: true });
  if (!gl) return false;
  const sh = (type: number, s: string) => {
    const o = gl!.createShader(type)!;
    gl!.shaderSource(o, s);
    gl!.compileShader(o);
    if (!gl!.getShaderParameter(o, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(o) ?? 'shader');
    return o;
  };
  try {
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    uSrc = gl.getUniformLocation(pr, 'src');
    uDst = gl.getUniformLocation(pr, 'dst');
    return true;
  } catch {
    gl = null;
    return false;
  }
}

function attach(src: HTMLCanvasElement) {
  if (!gl || layers.has(src) || src.dataset.nohd !== undefined || src.dataset.hdLayer !== undefined || !src.parentNode) return;
  const out = document.createElement('canvas');
  out.setAttribute('aria-hidden', 'true');
  out.dataset.hdLayer = '';
  src.after(out);
  layers.set(src, { src, out, ctx: out.getContext('2d')! });
  src.style.opacity = '0';
}

function detach(l: Layer) {
  l.out.remove();
  layers.delete(l.src);
}

/** Copy the canvas's box (after object-fit: contain) onto the display layer. */
function place(l: Layer): { w: number; h: number } | null {
  const { src, out } = l;
  const bw = src.offsetWidth;
  const bh = src.offsetHeight;
  if (!bw || !bh || !src.width || !src.height) return null;
  const k = Math.min(bw / src.width, bh / src.height);
  const contain = getComputedStyle(src).objectFit === 'contain';
  const w = contain ? src.width * k : bw;
  const h = contain ? src.height * k : bh;
  const x = src.offsetLeft + (bw - w) / 2;
  const y = src.offsetTop + (bh - h) / 2;
  if (out.className !== src.className) out.className = src.className;
  const s = out.style;
  const css = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;right:auto;bottom:auto;margin:0;pointer-events:none;max-width:none;max-height:none;min-height:0`;
  if (out.dataset.css !== css) {
    s.cssText = css;
    out.dataset.css = css;
  }
  const dpr = (window.devicePixelRatio || 1) * quality;
  let ow = Math.round(w * dpr);
  let oh = Math.round(h * dpr);
  const over = Math.sqrt((ow * oh) / MAX_PX);
  if (over > 1) {
    ow = Math.round(ow / over);
    oh = Math.round(oh / over);
  }
  // Never below the game's own resolution.
  ow = Math.max(ow, src.width);
  oh = Math.max(oh, src.height);
  return { w: ow, h: oh };
}

function render(l: Layer) {
  const size = place(l);
  if (!size || !gl) return;
  const { out, ctx, src } = l;
  if (out.width !== size.w || out.height !== size.h) {
    out.width = size.w;
    out.height = size.h;
  }
  if (glc.width !== size.w || glc.height !== size.h) {
    glc.width = size.w;
    glc.height = size.h;
  }
  gl.viewport(0, 0, size.w, size.h);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.uniform2f(uSrc, src.width, src.height);
  gl.uniform2f(uDst, size.w, size.h);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.clearRect(0, 0, size.w, size.h);
  ctx.drawImage(glc, 0, 0);
}

function frame(now: number) {
  requestAnimationFrame(frame);
  // Slow device: >24 ms frames for about a second → render at 75% of the current resolution.
  const dt = lastT ? now - lastT : 16;
  lastT = now;
  if (layers.size && document.visibilityState === 'visible' && dt < 250) {
    slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && quality > 0.3) {
      quality *= 0.75;
      slow = 0;
    }
  }
  for (const l of [...layers.values()]) {
    if (!l.src.isConnected) {
      detach(l);
      continue;
    }
    if (l.out.previousSibling !== l.src) l.src.after(l.out);
    try {
      render(l);
    } catch {
      /* a canvas that is mid-resize; next frame */
    }
  }
}

function scan(root: ParentNode) {
  root.querySelectorAll<HTMLCanvasElement>('canvas.pixelated').forEach(attach);
}

export function setupHD() {
  if (typeof window === 'undefined' || !initGL()) return;
  scan(document);
  new MutationObserver((muts) => {
    for (const m of muts)
      for (const n of m.addedNodes) {
        if (n instanceof HTMLCanvasElement && n.classList.contains('pixelated')) attach(n);
        else if (n instanceof Element) scan(n);
      }
  }).observe(document.body, { childList: true, subtree: true });
  glc.addEventListener('webglcontextlost', () => {
    // Fall back to the plain canvases.
    for (const l of [...layers.values()]) {
      l.src.style.opacity = '';
      detach(l);
    }
    gl = null;
  });
  requestAnimationFrame(frame);
}
