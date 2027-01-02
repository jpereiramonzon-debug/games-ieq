/** WebGL2 side of the arena: one canvas with scenery, fighters, effects, particles and the final grade. What to draw is decided in scene.ts. */
import { BLUR_FS, BONES, BRIGHT_FS, FINAL_FS, FX_FS, FX_VS, LIGHTS, PART_FS, PART_VS, QUAD_VS, SPRITE_FS, SPRITE_VS, STAGE_FS, STAGE_VS } from './shaders';
import type { Frame, Sheet3D } from './assets';
import { segments, swings, type Skel } from './morph';

type RGB = readonly [number, number, number];
export interface Light {
  x: number;
  y: number;
  r: number;
  k: number;
  c: RGB;
}
export interface Cam {
  x: number;
  y: number;
  z: number;
}
/** Kinds of procedural effect (see FX_FS). */
export const FX = { glow: 0, ring: 1, slash: 2, beam: 3, fire: 4, water: 5, smoke: 6, dark: 7, prop: 8, net: 9, dome: 10, crack: 11, dial: 12, star: 13, streak: 14, sun: 15, moon: 16, sound: 17 } as const;
export const PART = { spark: 0, dust: 1, debris: 2 } as const;

export interface Shot3D {
  sheet: Sheet3D;
  a: Frame;
  b?: Frame;
  mix?: number;
  x: number;
  y: number;
  face: number;
  size: number;
  alpha?: number;
  flash?: number;
  flashC?: RGB;
  tint?: RGB;
  rim?: RGB;
  blur?: [number, number];
  mode?: 0 | 1 | 2;
  sun?: [number, number];
  /** The pose to show: both pictures are bent into it along their bones. */
  pose?: Skel;
  /** Cloth and hair left behind by the movement: x (towards the face), y, size of the ripple and its phase. */
  sway?: readonly [number, number, number, number];
  /** How the body gives: push at the head, push at the hips (units, towards the face) and stretch (0.1 = a tenth taller). */
  bend?: [number, number, number];
}

const N_PART = 2600;
const FX_MAX = 220;
const FX_N = 16;
/** Squares on each side of the net that bends a picture. */
const NET = 40;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
interface Target {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export class ArenaGL {
  private g: WebGL2RenderingContext;
  private sprite!: Prog;
  private stage!: Prog;
  private fxp!: Prog;
  private part!: Prog;
  private bright!: Prog;
  private blur!: Prog;
  private final!: Prog;
  private quad!: WebGLVertexArrayObject;
  private net!: WebGLVertexArrayObject;
  private boneV = new Float32Array(BONES * 12);
  private heldV = new Float32Array(12);
  private fxVao!: WebGLVertexArrayObject;
  private fxBuf!: WebGLBuffer;
  private fxData = new Float32Array(FX_MAX * FX_N);
  private fxCount = 0;
  private partVao!: WebGLVertexArrayObject;
  private partBuf!: WebGLBuffer;
  private partData = new Float32Array(N_PART * 12);
  private partHead = 0;
  private partFrom = -1;
  private tex = new Map<object, WebGLTexture>();
  private scene: Target | null = null;
  private b1: Target | null = null;
  private b2: Target | null = null;
  private hdr = false;
  private camV = new Float32Array(4);
  private lp = new Float32Array(LIGHTS * 4);
  private lc = new Float32Array(LIGHTS * 3);
  /** Fraction of the screen's own pixels: goes down by itself on phones that cannot keep up. */
  private q = 1;
  private slow = 0;
  lost = false;
  t = 0;

  constructor(private cv: HTMLCanvasElement) {
    const g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('WebGL2');
    this.g = g;
    cv.addEventListener('webglcontextlost', this.onLost);
    cv.addEventListener('webglcontextrestored', this.onBack);
    this.setup();
  }
  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private onBack = () => {
    this.tex.clear();
    this.scene = this.b1 = this.b2 = null;
    this.setup();
    this.lost = false;
  };
  dispose() {
    this.cv.removeEventListener('webglcontextlost', this.onLost);
    this.cv.removeEventListener('webglcontextrestored', this.onBack);
    for (const t of this.tex.values()) this.g.deleteTexture(t);
    this.tex.clear();
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private program(vs: string, fs: string): Prog {
    const g = this.g;
    const p = g.createProgram()!;
    for (const [type, src] of [
      [g.VERTEX_SHADER, vs],
      [g.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s) ?? 'shader');
      g.attachShader(p, s);
    }
    g.bindAttribLocation(p, 0, 'aP');
    ['iBox', 'iRot', 'iCol', 'iPar'].forEach((n, i) => vs.includes(`in vec4 ${n}`) && !vs.includes('iTime') && g.bindAttribLocation(p, i + 1, n));
    if (vs.includes('iTime')) ['iPos', 'iTime', 'iCol'].forEach((n, i) => g.bindAttribLocation(p, i + 1, n));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) ?? 'link');
    const u: Prog['u'] = {};
    const n = (g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number) ?? 0;
    for (let i = 0; i < n; i++) {
      const name = g.getActiveUniform(p, i)!.name.replace('[0]', '');
      u[name] = g.getUniformLocation(p, name);
    }
    return { p, u };
  }

  private setup() {
    const g = this.g;
    this.hdr = !!g.getExtension('EXT_color_buffer_float') || !!g.getExtension('EXT_color_buffer_half_float');
    this.sprite = this.program(SPRITE_VS, SPRITE_FS);
    this.stage = this.program(STAGE_VS, STAGE_FS);
    this.fxp = this.program(FX_VS, FX_FS);
    this.part = this.program(PART_VS, PART_FS);
    this.bright = this.program(QUAD_VS, BRIGHT_FS);
    this.blur = this.program(QUAD_VS, BLUR_FS);
    this.final = this.program(QUAD_VS, FINAL_FS);
    const corner = g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER, corner);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    const vao = (buf: WebGLBuffer | null, attrs: number) => {
      const v = g.createVertexArray()!;
      g.bindVertexArray(v);
      g.bindBuffer(g.ARRAY_BUFFER, corner);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      if (buf) {
        g.bindBuffer(g.ARRAY_BUFFER, buf);
        for (let i = 0; i < attrs; i++) {
          g.enableVertexAttribArray(i + 1);
          g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, attrs * 16, i * 16);
          g.vertexAttribDivisor(i + 1, 1);
        }
      }
      g.bindVertexArray(null);
      return v;
    };
    this.quad = vao(null, 0);
    const dots = new Float32Array((NET + 1) ** 2 * 2);
    for (let i = 0; i < dots.length / 2; i++) {
      dots[i * 2] = (i % (NET + 1)) / NET;
      dots[i * 2 + 1] = Math.floor(i / (NET + 1)) / NET;
    }
    const tri = new Uint16Array(NET * NET * 6);
    for (let i = 0; i < NET * NET; i++) {
      const k = Math.floor(i / NET) * (NET + 1) + (i % NET);
      tri.set([k, k + 1, k + NET + 1, k + 1, k + NET + 2, k + NET + 1], i * 6);
    }
    this.net = g.createVertexArray()!;
    g.bindVertexArray(this.net);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, dots, g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, tri, g.STATIC_DRAW);
    g.bindVertexArray(null);
    this.fxBuf = g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER, this.fxBuf);
    g.bufferData(g.ARRAY_BUFFER, this.fxData.byteLength, g.DYNAMIC_DRAW);
    this.fxVao = vao(this.fxBuf, 4);
    this.partBuf = g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER, this.partBuf);
    this.partData.fill(0);
    for (let i = 0; i < N_PART; i++) this.partData[i * 12 + 4] = -99;
    for (let i = 0; i < N_PART; i++) this.partData[i * 12 + 5] = 1;
    g.bufferData(g.ARRAY_BUFFER, this.partData, g.DYNAMIC_DRAW);
    this.partVao = vao(this.partBuf, 3);
    g.disable(g.DEPTH_TEST);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }

  /** Pictures that may be drawn out of focus. */
  readonly soft = new Set<ImageBitmap>();

  /** Texture of a picture, uploaded the first time it is drawn. */
  private texture(img: ImageBitmap): WebGLTexture {
    let t = this.tex.get(img);
    if (!t) {
      const g = this.g;
      t = g.createTexture()!;
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, img);
      for (const [k, v] of [
        [g.TEXTURE_MIN_FILTER, this.soft.has(img) ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR],
        [g.TEXTURE_MAG_FILTER, g.LINEAR],
        [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
        [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
      ])
        g.texParameteri(g.TEXTURE_2D, k, v);
      if (this.soft.has(img)) g.generateMipmap(g.TEXTURE_2D);
      this.tex.set(img, t);
    }
    return t;
  }
  /** Uploads pictures before they are needed, one per call, so the first blow does not stutter. */
  preload(list: ImageBitmap[]) {
    const next = list.find((i) => !this.tex.has(i));
    if (next) this.texture(next);
    return !next;
  }
  private bind(unit: number, t: WebGLTexture) {
    this.g.activeTexture(this.g.TEXTURE0 + unit);
    this.g.bindTexture(this.g.TEXTURE_2D, t);
  }
  private target(w: number, h: number): Target {
    const g = this.g;
    const tex = g.createTexture()!;
    g.bindTexture(g.TEXTURE_2D, tex);
    if (this.hdr) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null);
    else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    const fb = g.createFramebuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
    if (this.hdr && g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) {
      this.hdr = false;
      g.deleteTexture(tex);
      g.deleteFramebuffer(fb);
      return this.target(w, h);
    }
    return { fb, tex, w, h };
  }
  private drop(t: Target | null) {
    if (!t) return;
    this.g.deleteTexture(t.tex);
    this.g.deleteFramebuffer(t.fb);
  }

  /** `w`: width of the world on screen; `ms`: how long the last frame took. */
  begin(w: number, cam: Cam, lights: Light[], t: number, ms: number) {
    const g = this.g;
    this.t = t;
    // Two seconds of slow frames: draw fewer pixels.
    this.slow = ms > 24 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 90 && this.q > 0.5) {
      this.q -= 0.2;
      this.slow = 0;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.q;
    const W = Math.max(2, Math.round(this.cv.clientWidth * dpr));
    const H = Math.max(2, Math.round(this.cv.clientHeight * dpr));
    if (this.cv.width !== W || this.cv.height !== H || !this.scene) {
      this.cv.width = W;
      this.cv.height = H;
      this.drop(this.scene);
      this.drop(this.b1);
      this.drop(this.b2);
      this.scene = this.target(W, H);
      this.b1 = this.target(Math.max(1, W >> 2), Math.max(1, H >> 2));
      this.b2 = this.target(Math.max(1, W >> 2), Math.max(1, H >> 2));
    }
    this.camV.set([cam.x, cam.y, (2 * cam.z) / w, (2 * cam.z) / 180]);
    this.lp.fill(0);
    this.lc.fill(0);
    [...lights]
      .sort((a, b) => b.k * b.r - a.k * a.r)
      .slice(0, LIGHTS)
      .forEach((l, i) => {
        this.lp.set([l.x, l.y, l.r, l.k], i * 4);
        this.lc.set(l.c, i * 3);
      });
    g.bindFramebuffer(g.FRAMEBUFFER, this.scene.fb);
    g.viewport(0, 0, W, H);
    g.clearColor(0, 0, 0, 1);
    g.clear(g.COLOR_BUFFER_BIT);
    g.enable(g.BLEND);
  }
  private use(p: Prog, lights = false) {
    const g = this.g;
    g.useProgram(p.p);
    g.uniform4fv(p.u.uCam, this.camV);
    if (lights) {
      g.uniform4fv(p.u.uL, this.lp);
      g.uniform3fv(p.u.uLc, this.lc);
    }
  }

  layer(img: ImageBitmap, x0: number, y0: number, x1: number, y1: number, o: { dim?: number; gray?: number; heat?: number; tint?: RGB; lit?: number; soft?: number } = {}) {
    const g = this.g;
    const p = this.stage;
    this.use(p, true);
    this.bind(0, this.texture(img));
    g.uniform1i(p.u.uC, 0);
    g.uniform4f(p.u.uBox, x0, y0, x1, y1);
    g.uniform1f(p.u.uDim, o.dim ?? 0);
    g.uniform1f(p.u.uGray, o.gray ?? 0);
    g.uniform1f(p.u.uHeat, o.heat ?? 0);
    g.uniform1f(p.u.uLit, o.lit ?? 1.6);
    g.uniform1f(p.u.uSoft, this.soft.has(img) ? (o.soft ?? 0) : 0);
    g.uniform1f(p.u.uT, this.t);
    g.uniform3fv(p.u.uTint, (o.tint ?? [1, 1, 1]) as unknown as Float32List);
    g.bindVertexArray(this.quad);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }

  body(s: Shot3D) {
    const g = this.g;
    const p = this.sprite;
    const { sheet, a } = s;
    const b = s.mix ? s.b : undefined;
    // Some frames are kept finer than others (see pack.py).
    const off = (f: Frame) => {
      const k = s.size / (f[7] ?? sheet.ppu);
      return [f[5] * k, f[6] * k, f[3] * k, f[4] * k] as const;
    };
    const uv = (f: Frame) => {
      const [W, H] = sheet.size[f[0]];
      return [f[1] / W, f[2] / H, f[3] / W, f[4] / H] as const;
    };
    const oa = off(a);
    const ob = b ? off(b) : oa;
    const bend = s.bend ?? [0, 0, 0];
    const ba = s.pose && sheet.bones?.get(a);
    const bb = ba && b ? sheet.bones!.get(b) : ba;
    const morph = s.pose && ba && bb;
    const sway = s.sway ?? [0, 0, 0, 0];
    const pad = 1 + (morph ? 5 + Math.abs(sway[0]) + Math.abs(sway[1]) : 0) + (s.mode === 1 ? 5 : 0) + (Math.abs(bend[0]) + Math.abs(bend[1])) * 1.6 + Math.abs(bend[2]) * 70;
    const bl = s.blur ?? [0, 0];
    let x0 = Math.min(oa[0], ob[0]);
    let y0 = Math.min(oa[1], ob[1]);
    let x1 = Math.max(oa[0] + oa[2], ob[0] + ob[2]);
    let y1 = Math.max(oa[1] + oa[3], ob[1] + ob[3]);
    if (morph) {
      // A limb may swing out of both pictures on its way from one to the other.
      const q = s.pose!;
      for (let i = 0; i < q.length; i += 2) {
        x0 = Math.min(x0, q[i] * s.size);
        x1 = Math.max(x1, q[i] * s.size);
        y0 = Math.min(y0, q[i + 1] * s.size);
        y1 = Math.max(y1, q[i + 1] * s.size);
      }
      segments(q, s.size, this.boneV, 0);
      segments(ba, s.size, this.boneV, BONES * 4);
      segments(bb, s.size, this.boneV, BONES * 8);
    }
    x0 -= pad + Math.abs(bl[0]);
    x1 += pad + Math.abs(bl[0]);
    y0 -= pad + Math.abs(bl[1]);
    y1 += pad + Math.abs(bl[1]);
    this.use(p, true);
    this.bind(0, this.texture(sheet.color[a[0]]));
    this.bind(1, this.texture(sheet.normal[a[0]]));
    this.bind(2, this.texture(sheet.color[(b ?? a)[0]]));
    this.bind(3, this.texture(sheet.normal[(b ?? a)[0]]));
    g.uniform1i(p.u.uC, 0);
    g.uniform1i(p.u.uN, 1);
    g.uniform1i(p.u.uC2, 2);
    g.uniform1i(p.u.uN2, 3);
    g.uniform4f(p.u.uBox, x0, y0, x1, y1);
    g.uniform4f(p.u.uAt, s.x, s.y, s.face, 160);
    g.uniform1i(p.u.uMode, s.mode ?? 0);
    g.uniform2fv(p.u.uSun, s.sun ?? [0.35, 0.12]);
    g.uniform4fv(p.u.uF, uv(a));
    g.uniform4fv(p.u.uO, oa);
    g.uniform4fv(p.u.uF2, uv(b ?? a));
    g.uniform4fv(p.u.uO2, ob);
    g.uniform1f(p.u.uMix, b ? (s.mix ?? 0) : 0);
    g.uniform1f(p.u.uAlpha, s.alpha ?? 1);
    g.uniform1f(p.u.uFlash, s.flash ?? 0);
    g.uniform3fv(p.u.uFlashC, (s.flashC ?? [1, 1, 1]) as unknown as Float32List);
    g.uniform1f(p.u.uExpo, 1);
    g.uniform2fv(p.u.uBlur, bl);
    g.uniform4f(p.u.uBend, bend[0], bend[1], bend[2], 74 * s.size);
    g.uniform3fv(p.u.uTint, (s.tint ?? [1, 1, 1]) as unknown as Float32List);
    g.uniform3fv(p.u.uRim, (s.rim ?? [0, 0, 0]) as unknown as Float32List);
    const arm = morph ? swings(ba, bb, s.pose!) : 0;
    g.uniform1f(p.u.uMorph, morph ? 1 : 0);
    g.uniform1f(p.u.uArm, arm);
    if (arm > 0) {
      for (let i = 0; i < 3; i++) this.heldV.set(this.boneV.subarray(BONES * 4 * (i + 1) - 4, BONES * 4 * (i + 1)), i * 4);
      g.uniform4fv(p.u.uHeld, this.heldV);
    }
    if (morph) {
      g.uniform4fv(p.u.uBone, this.boneV);
      g.uniform1fv(p.u.uReach, sheet.reach);
      g.uniform1fv(p.u.uSoft, sheet.soft);
      g.uniform4f(p.u.uSway, sway[0], sway[1], sway[2], sway[3]);
      g.bindVertexArray(this.net);
      g.drawElements(g.TRIANGLES, NET * NET * 6, g.UNSIGNED_SHORT, 0);
      return;
    }
    g.bindVertexArray(this.quad);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }

  /** Queue an effect: centre, half sizes, colour (may go above 1), strength, turn and up to four parameters. */
  fx(kind: number, x: number, y: number, hw: number, hh: number, c: RGB, a: number, rot = 0, par: readonly number[] = [], seed = 0) {
    if (a <= 0.003 || this.fxCount >= FX_MAX) return;
    const d = this.fxData;
    const i = this.fxCount++ * FX_N;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = hw;
    d[i + 3] = hh;
    d[i + 4] = rot;
    d[i + 5] = kind;
    d[i + 6] = seed;
    d[i + 7] = 0;
    d[i + 8] = c[0];
    d[i + 9] = c[1];
    d[i + 10] = c[2];
    d[i + 11] = a;
    for (let k = 0; k < 4; k++) d[i + 12 + k] = par[k] ?? 0;
  }
  /** Draw what is queued, over what is already there. */
  flush(props: ImageBitmap | null) {
    if (!this.fxCount) return;
    const g = this.g;
    this.use(this.fxp);
    if (props) this.bind(0, this.texture(props));
    g.uniform1i(this.fxp.u.uC, 0);
    g.uniform1f(this.fxp.u.uT, this.t);
    g.bindBuffer(g.ARRAY_BUFFER, this.fxBuf);
    g.bufferData(g.ARRAY_BUFFER, this.fxData.byteLength, g.DYNAMIC_DRAW);
    g.bufferSubData(g.ARRAY_BUFFER, 0, this.fxData, 0, this.fxCount * FX_N);
    g.bindVertexArray(this.fxVao);
    g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.fxCount);
    this.fxCount = 0;
  }

  /** One particle, moved by the GPU from now on. */
  spawn(kind: number, x: number, y: number, vx: number, vy: number, life: number, size: number, c: RGB, a = 1, delay = 0) {
    const i = this.partHead * 12;
    this.partData.set([x, y, vx, vy, this.t + delay, life, size, kind, c[0], c[1], c[2], a], i);
    if (this.partFrom < 0) this.partFrom = this.partHead;
    this.partHead = (this.partHead + 1) % N_PART;
  }
  particles() {
    const g = this.g;
    if (this.partFrom >= 0) {
      g.bindBuffer(g.ARRAY_BUFFER, this.partBuf);
      const send = (a: number, b: number) => b > a && g.bufferSubData(g.ARRAY_BUFFER, a * 48, this.partData, a * 12, (b - a) * 12);
      if (this.partHead > this.partFrom) send(this.partFrom, this.partHead);
      else {
        send(this.partFrom, N_PART);
        send(0, this.partHead);
      }
      this.partFrom = -1;
    }
    this.use(this.part);
    g.uniform1f(this.part.u.uT, this.t);
    g.bindVertexArray(this.partVao);
    g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, N_PART);
  }

  end(o: { punch: number; ctr: [number, number]; flash: number; flashC: RGB; bloom?: number }) {
    const g = this.g;
    const s = this.scene!;
    const b1 = this.b1!;
    const b2 = this.b2!;
    g.disable(g.BLEND);
    g.bindVertexArray(this.quad);
    const pass = (p: Prog, src: Target, dst: Target | null, dx: number, dy: number) => {
      g.bindFramebuffer(g.FRAMEBUFFER, dst ? dst.fb : null);
      g.viewport(0, 0, dst ? dst.w : this.cv.width, dst ? dst.h : this.cv.height);
      g.useProgram(p.p);
      this.bind(0, src.tex);
      g.uniform1i(p.u.uC, 0);
      if (p.u.uD) g.uniform2f(p.u.uD, dx, dy);
    };
    g.useProgram(this.bright.p);
    g.uniform1f(this.bright.u.uKnee, this.hdr ? 0.95 : 0.8);
    pass(this.bright, s, b1, 1 / s.w, 1 / s.h);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    for (const k of [1, 2.2]) {
      pass(this.blur, b1, b2, k / b1.w, 0);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      pass(this.blur, b2, b1, 0, k / b1.h);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
    const f = this.final;
    pass(f, s, null, 0, 0);
    this.bind(1, b1.tex);
    g.uniform1i(f.u.uB, 1);
    g.uniform1f(f.u.uBloom, o.bloom ?? 0.75);
    g.uniform1f(f.u.uVig, 0.55);
    g.uniform1f(f.u.uPunch, o.punch);
    g.uniform2f(f.u.uCtr, o.ctr[0], o.ctr[1]);
    g.uniform1f(f.u.uFlash, o.flash);
    g.uniform3fv(f.u.uFlashC, o.flashC as unknown as Float32List);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
}
