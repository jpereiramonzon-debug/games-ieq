/**
 * GPU particles around the Guardian (WebGL2). Two transparent canvases share one clock: one behind
 * him and one in front, so dust really circles around him.
 *
 *  - air:    dust floating on the whole screen. Simulated on the GPU (transform feedback): a slow
 *            swirling flow, warm air rising, and a gust whenever he moves. It flows around his body.
 *  - ring:   golden dust climbing in a spiral over the rune circle, stronger as he grows surer.
 *  - sparks: thrown from a point on an impact; they fall, slow down and rest on the floor.
 *  - puff:   dust kicked off the floor by the same impact.
 *
 * Volumetric light: sunbeams come from a window at the upper left and scatter in drifting haze. The
 * outline of the picture on screen blocks them, so he casts a soft shadow through the air behind him.
 * It is computed on a small image (a sixteenth of the pixels) and only drawn behind him, so his own
 * colours never change.
 *
 * HDR glow: the metal of the picture (gold trims and buckle) and the bright grains spill light around
 * them. The spill is worked out once per picture, in linear light, at three widths, and added in front.
 * Pale things that do not shine (beard, hood, skin, parchment) are left out.
 *
 * Motion blur: each grain is drawn along the path it covers while a film shutter is open (1/48 s),
 * from its simulated velocity.
 *
 * Every particle is lit by the scene: the same sunbeams (and his shadow), the halo, and the buckle.
 * World units: 1 = his height; x right, y up from the floor, z towards the viewer; origin at his feet.
 */
const COMMON = `#version 300 es
precision highp float;
uniform float u_time;
vec3 flow(vec3 p, float t) {
  return vec3(sin(p.z * 2.7 + t * .23) + cos(p.y * 2.1 - t * .17), sin(p.x * 2.4 - t * .19) + cos(p.z * 3.1 + t * .13), sin(p.y * 2.9 + t * .21) + cos(p.x * 2.2 + t * .15));
}`;

/** The sunbeams, shared by the haze and the particles. The outline covers x -.8..8, y -.1..1.1. */
const LIGHT = `
uniform sampler2D u_shape;
const vec2 SUN = vec2(-1.5, 1.95);
float shape(vec2 p) { return texture(u_shape, vec2((p.x + .8) / 1.6, (p.y + .1) / 1.2)).r; }
float pane(float a, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, abs(a)); }
float shafts(vec2 p) {
  vec2 d = p - SUN; float a = atan(-d.y, d.x) - .872;               // angle from the middle of the window
  float w = u_time * .05, soft = .012 + .016 * length(d) * .6, s = 0.;  // edges blur with distance
  s += pane(a + .375 + .010 * sin(w * 1.7), .030, soft) * .8;
  s += pane(a + .235 + .008 * sin(w * 2.3 + 1.), .042, soft);
  s += pane(a + .085 + .008 * sin(w * 1.3 + 2.), .038, soft) * .9;
  s += pane(a - .075 + .008 * sin(w * 2.9 + 3.), .044, soft);
  s += pane(a - .235 + .010 * sin(w * 1.9 + 4.), .030, soft) * .75;
  return s * exp(-max(length(d) - 1.1, 0.) * .55);
}
float shade(vec2 p, float jitter) {                                 // light left after passing him
  vec2 to = normalize(SUN - p); float o = 0.;
  for (int i = 0; i < 9; i++) { float t = (float(i) + jitter) * .085; o += shape(p + to * t) * exp(-t * 2.2); }
  return mix(.10, 1., exp(-o * .95));
}`;

const QUAD = `#version 300 es
out vec2 v_uv;
void main() { v_uv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.; gl_Position = vec4(v_uv * 2. - 1., 0., 1.); }`;

/** Haze lit by the sunbeams, written at a third of its strength's range to keep the steps small. */
const HAZE = `${COMMON}
${LIGHT}
in vec2 v_uv; out vec4 o; uniform vec4 u_view; uniform float u_glow;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main() {
  vec2 p = mix(u_view.xz, u_view.yw, v_uv);
  float smoke = .55 * noise(p * 2.6 + vec2(u_time * .035, -u_time * .02)) + .3 * noise(p * 6. - vec2(u_time * .05, u_time * .03)) + .15 * noise(p * 13. + u_time * .06);
  float s = shafts(p), l = shade(p, hash(gl_FragCoord.xy));
  float ground = smoothstep(-.42, .02, p.y);
  vec3 c = mix(vec3(1., .76, .38), vec3(1., .62, .28), clamp((1.2 - p.y) * .6, 0., 1.)) * s * l * (.35 + 1.5 * smoke * smoke) * 1.9;
  c += vec3(.34, .30, .42) * .10 * smoke * l;                       // light scattered again, everywhere
  c += vec3(1., .74, .40) * exp(-pow((p.x - .10) / .42, 2.) - pow((p.y + .015) / .055, 2.)) * .55 * mix(.6, 1., l);   // where the beams land
  o = vec4(c * ground * mix(.72, 1.1, u_glow) * .9, 1.);
}`;

const SHOW = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 o; uniform sampler2D u_haze;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { o = vec4(max(texture(u_haze, v_uv).rgb * .40 + (hash(gl_FragCoord.xy) - .5) / 200., 0.), 0.); }`;

/** The spill of light from his gold, in front of him. A slow glint travels over it. */
const GLOW = `${COMMON}
in vec2 v_uv; out vec4 o; uniform sampler2D u_spill; uniform vec4 u_view; uniform float u_glow, u_lamp;
void main() {
  vec2 p = mix(u_view.xz, u_view.yw, v_uv), t = vec2((p.x + .8) / 1.6, (p.y + .1) / 1.2);
  if (t.x < 0. || t.y < 0. || t.x > 1. || t.y > 1.) discard;
  vec2 e = min(t, 1. - t); vec3 c = texture(u_spill, t).rgb;
  float glint = exp(-pow((fract((p.x * .5 + p.y) * .45 - u_time * .085) - .5) * 7., 2.));
  c *= mix(.45, 1., u_glow) + .7 * glint + u_lamp * (.55 + .15 * sin(u_time * 4.2));
  c = c / (1. + c * .9);                                            // rolls off: never a flat white patch
  o = vec4(c * smoothstep(0., .06, min(e.x, e.y)) * .62, 0.);
}`;

const SIM = `${COMMON}
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_vel; layout(location=2) in vec4 a_seed;
uniform float u_dt; uniform vec4 u_box; uniform vec4 u_gust; // gust: direction xy, push, radial
out vec3 v_pos; out vec3 v_vel;
void main() {
  vec3 p = a_pos, v = a_vel;
  vec3 want = (flow(p, u_time) + .5 * flow(p * 2.3 + 7., u_time * 1.6)) * .016;
  want.y += .012 + .03 * exp(-dot(p.xz, p.xz) * 5.);              // warm air rises near him
  want.y -= a_seed.x * .014;                                       // heavier grains sink
  vec3 d = p - vec3(0., .5, 0.);
  float near = exp(-dot(d, d) * 2.2);
  vec3 out3 = normalize(d + vec3(.001));
  v += (vec3(u_gust.xy, .2) * u_gust.z + out3 * u_gust.w + cross(vec3(0., 1., 0.), out3) * u_gust.z * .6) * near * u_dt;
  float r = length(p.xz);                                          // the air parts around his body
  if (p.y > 0. && p.y < 1. && r < .2) v.xz += p.xz / max(r, .02) * (.2 - r) * 3. * u_dt;
  v += (want - v) * (1. - exp(-u_dt * mix(2.6, 1.2, a_seed.x)));
  p += v * u_dt;
  vec2 s = u_box.yw - u_box.xz;
  p.xy = u_box.xz + mod(p.xy - u_box.xz, s);
  p.z = mod(p.z + 1., 2.) - 1.;
  v_pos = p; v_vel = v;
}`;

const DRAW = `${COMMON}
${LIGHT}
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_vel; layout(location=2) in vec4 a_seed;
uniform int u_kind; uniform float u_side;      // -1 behind him, +1 in front
uniform vec2 u_size; uniform vec3 u_feet;      // canvas size; feet x, y and his height (canvas pixels)
uniform float u_glow, u_spin, u_age, u_still; uniform vec3 u_buckle, u_from;
out vec4 v_col; out float v_soft; out float v_hot; out vec4 v_move; // blur direction, half its length, scale of the round part
const float TAU = 6.2831853;
void main() {
  vec4 s = a_seed; vec3 p = a_pos, vel = vec3(0.); float size, a = 1., soft = 0.; vec3 tint = vec3(1., .86, .62);
  if (u_kind == 0) {
    size = mix(.0035, .009, s.y * s.y); vel = a_vel;
    float tumble = pow(abs(sin(u_time * mix(.4, 1.7, s.z) + s.w * TAU)), 6.);  // flakes flash as they turn
    a = .4 + 1. * tumble;
    if (s.w > .94) { size = mix(.025, .055, s.y); a = .10; soft = 1.; }         // out of focus, close to the lens
  } else if (u_kind == 1) {
    float k = fract(s.w + u_spin * mix(.05, .11, s.y));
    float an = s.x * TAU + u_spin * mix(.35, .6, s.z) + k * 2.;
    float r = mix(.36, .22, k) * mix(.82, 1.12, s.z);
    p = vec3(cos(an) * r, k * k * .62 + .01, sin(an) * r) + flow(vec3(s.xyz * 9.), u_time * 2.) * .008;
    size = mix(.004, .0095, s.y); a = smoothstep(0., .08, k) * (1. - smoothstep(.5, 1., k)) * mix(.35, 1.5, u_glow);
    a *= .65 + .6 * sin(u_time * 3. + s.w * 40.) ; tint = vec3(1., .74, .30);
  } else if (u_kind == 2) {
    float life = mix(.8, 1.9, s.y), t = u_age; if (t > life) { gl_Position = vec4(2.); gl_PointSize = 0.; return; }
    float an = s.x * TAU, up = mix(-.35, 1., s.z), q = sqrt(1. - up * up * .8), drag = (1. - exp(-t * 2.6)) / 2.6;
    vec3 dir = vec3(cos(an) * q, up + .35, sin(an) * q);
    p = u_from + dir * mix(.7, 2., s.w) * drag; p.y -= .42 * t * t;
    vel = dir * mix(.7, 2., s.w) * exp(-t * 2.6); vel.y -= .84 * t;
    if (p.y < .006) { p.y = .006; vel.y = 0.; }
    size = mix(.005, .012, s.y) * (1. - .6 * t / life); a = 2.6 * (1. - t / life); tint = mix(vec3(1., .55, .16), vec3(1., .93, .7), exp(-t * 2.5));
  } else {
    float life = mix(.9, 1.8, s.y), t = u_age; if (t > life) { gl_Position = vec4(2.); gl_PointSize = 0.; return; }
    float an = s.x * TAU, k = 1. - exp(-t * 2.8), r = mix(.1, .2, s.z) + k * mix(.15, .42, s.w);
    p = vec3(cos(an) * r, .015 + k * mix(.01, .09, s.y), sin(an) * r);
    size = mix(.05, .11, s.w) * (1. + 1.4 * k); a = .055 * (1. - t / life) * smoothstep(0., .08, t); soft = 1.; tint = vec3(.86, .72, .55);
  }
  if (p.z * u_side < 0. ) { gl_Position = vec4(2.); gl_PointSize = 0.; return; }
  float beam = shafts(p.xy) * (u_side < 0. ? shade(p.xy, .5) : 1.);
  vec3 h = p - vec3(0., .58, -.3), b = p - vec3(u_buckle.xy, .16);
  vec3 light = vec3(.11, .10, .12) + vec3(1., .80, .50) * beam * 1.25 + vec3(1., .74, .36) * exp(-dot(h, h) * 2.4) * (.25 + .7 * u_glow) + vec3(1., .85, .5) * exp(-dot(b, b) * 11.) * u_buckle.z * 2.2;
  if (u_kind == 2) light = vec3(1.);
  float lens = 1. / (1. - p.z * .22);
  vec2 px = u_feet.xy + vec2(p.x, p.y - p.z * .30) * lens * u_feet.z * vec2(1., 1.);
  gl_Position = vec4(px / u_size * 2. - 1., 0., 1.);
  float d = size * u_feet.z * lens * 2.;
  v_hot = u_kind == 2 ? 1. : u_kind == 1 ? .55 * u_glow : 0.;       // hot grains get a wide halo
  a *= min(1., d * d / 2.56); float core = max(d, 1.6), whole = core * (v_hot > 0. ? 4. : 1.);
  vec2 trail = vec2(vel.x, vel.y - vel.z * .30) * lens * u_feet.z / 48.;   // path on the screen while the shutter is open
  float len = min(length(trail), core * 9.); if (len < .5) len = 0.;
  gl_PointSize = whole + len; v_move = vec4(len > 0. ? normalize(trail) * vec2(1., -1.) : vec2(1., 0.), len / (whole + len), (whole + len) / whole);
  a *= pow(1. + len / core, -.6);                                   // the same light over a longer mark          // tiny grains get dimmer, not jagged
  v_col = vec4(tint * light * a, a); v_soft = soft;
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec4 v_col; in float v_soft, v_hot; in vec4 v_move; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float at = clamp(dot(q, v_move.xy), -v_move.z, v_move.z); q -= v_move.xy * at; q *= v_move.w; float r = dot(q, q); if (r > 1.) discard;
  float m = mix(exp(-r * 3.2) * (1. - r), (1. - r) * (1. - r), v_soft);
  if (v_hot > 0.) { float k = r * 16.; m = exp(-k * 3.2) + v_hot * (.16 * exp(-r * 9.) + .05 * exp(-r * 3.)) * (1. - r); }
  at = at / max(v_move.z, 1e-4); m *= 1. - .85 * at * at * min(1., v_move.z * 3.);   // the ends of a trail fade out
  o = vec4(v_col.rgb * m, 0.);                                      // alpha 0 = added light
}`;

type Layer = { cv: HTMLCanvasElement; gl: WebGL2RenderingContext; side: number; n: number[]; sim: WebGLProgram; draw: WebGLProgram; vao: WebGLVertexArrayObject[]; tf: WebGLTransformFeedback[]; us: Record<string, WebGLUniformLocation | null>; ud: Record<string, WebGLUniformLocation | null>; flip: number; haze?: Haze; glow?: Glow };
type Glow = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; vao: WebGLVertexArrayObject };
type Haze = { draw: WebGLProgram; show: WebGLProgram; ud: Record<string, WebGLUniformLocation | null>; us: Record<string, WebGLUniformLocation | null>; tex: WebGLTexture; fb: WebGLFramebuffer; vao: WebGLVertexArrayObject; w: number; h: number };

function program(gl: WebGL2RenderingContext, vs: string, fs: string, out?: string[]) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  if (out) gl.transformFeedbackVaryings(p, out, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`particles: ${gl.getProgramInfoLog(p) ?? 'link'}`);
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i)!.name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return [p, u] as const;
}

function build(cv: HTMLCanvasElement, side: number, n: number[]): Layer {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('particles: no WebGL2');
  const [sim, us] = program(gl, SIM, '#version 300 es\nprecision mediump float;out vec4 o;void main(){o=vec4(0.);}', ['v_pos', 'v_vel']);
  const [draw, ud] = program(gl, DRAW, FRAG);
  const total = Math.max(...n);
  const seeds = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: total * 4 }, rng(7)), gl.STATIC_DRAW);
  // Air starts spread over a wide box; the first step wraps it into the real screen.
  const start = new Float32Array(total * 6);
  const r = rng(side + 40);
  for (let i = 0; i < total; i++) start.set([r() * 40, r() * 40, r() * 2 - 1, 0, 0, 0], i * 6);
  const vao: WebGLVertexArrayObject[] = [];
  const tf: WebGLTransformFeedback[] = [];
  for (let k = 0; k < 2; k++) {
    const b = gl.createBuffer();
    vao[k] = gl.createVertexArray()!;
    gl.bindVertexArray(vao[k]);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, start, gl.DYNAMIC_COPY);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    tf[k] = gl.createTransformFeedback()!;
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf[k]);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
  }
  // Texture unit 0: his outline. Unit 1: the haze.
  const smooth = (unit: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  let haze: Haze | undefined;
  if (side < 0) {
    const [hd, hud] = program(gl, QUAD, HAZE);
    const [hs, hus] = program(gl, QUAD, SHOW);
    const tex = smooth(1);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    haze = { draw: hd, show: hs, ud: hud, us: hus, tex, fb, vao: gl.createVertexArray()!, w: 0, h: 0 };
  }
  let glow: Glow | undefined;
  if (side > 0) {
    const [p, u] = program(gl, QUAD, GLOW);
    smooth(1);
    glow = { p, u, vao: gl.createVertexArray()! };
  }
  smooth(0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  return { cv, gl, side, n, sim, draw, vao, tf, us, ud, flip: 0, haze, glow };
}

const GW = 128;
const GH = 96;

/**
 * The light that spills from the shining parts of a picture (already placed on a GW x GH canvas).
 * Gold is told from skin by its yellower hue and from parchment by its deeper colour; the brighter the metal, the more it spills.
 */
function spillOf(g: CanvasRenderingContext2D) {
  const im = g.getImageData(0, 0, GW, GH);
  const d = im.data;
  const src = new Float32Array(GW * GH * 3);
  for (let i = 0; i < GW * GH; i++) {
    const [r, gr, b, a] = [d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, d[i * 4 + 3] / 255];
    const mx = Math.max(r, gr, b);
    const mn = Math.min(r, gr, b);
    if (mx < 0.35 || r < mx) continue;
    const hue = (60 * (gr - b)) / (mx - mn + 1e-4);
    const ramp = (x: number, lo: number, hi: number) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
    const gold = ramp((mx - mn) / mx, 0.52, 0.66) * ramp(hue, 28, 33) * ramp(62 - hue, 0, 6) * a;
    const hot = gold * (0.35 + 2.4 * mx ** 4);
    src[i * 3] = hot;
    src[i * 3 + 1] = hot * 0.72;
    src[i * 3 + 2] = hot * 0.3;
  }
  const sum = new Float32Array(src.length);
  // Three widths, each three box blurs (close to a Gaussian).
  for (const [radius, weight] of [[1, 0.34], [3, 0.5], [9, 0.75]]) {
    let a = src.slice();
    let b = new Float32Array(src.length);
    for (let pass = 0; pass < 6; pass++) {
      const [step, n, lines, jump] = pass % 2 ? [GW, GH, GW, 1] : [1, GW, GH, GW];
      for (let l = 0; l < lines; l++)
        for (let c = 0; c < 3; c++) {
          let acc = 0;
          const at = (k: number) => (k < 0 || k >= n ? 0 : a[(l * jump + k * step) * 3 + c]);
          for (let k = -radius; k < radius; k++) acc += at(k);
          for (let k = 0; k < n; k++) {
            acc += at(k + radius);
            b[(l * jump + k * step) * 3 + c] = acc / (2 * radius + 1);
            acc -= at(k - radius);
          }
        }
      [a, b] = [b, a];
    }
    for (let i = 0; i < sum.length; i++) sum[i] += a[i] * weight;
  }
  for (let i = 0; i < GW * GH; i++) {
    for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, sum[i * 3 + c] * 255);
    d[i * 4 + 3] = 255;
  }
  const out = document.createElement('canvas');
  out.width = GW;
  out.height = GH;
  out.getContext('2d')!.putImageData(im, 0, 0);
  return out;
}

/** Same numbers in both canvases, so a ring grain leaves one exactly when it enters the other. */
function rng(seed: number) {
  let s = seed * 7919 + 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

export type Particles = {
  /** How sure he is, 0..1. */
  glow: (v: number) => void;
  /** He changed to this picture: a puff of air pushes the dust, and his shadow in the light follows. */
  pose: (src: string) => void;
  /** Sparks and floor dust from a point (world units). */
  burst: (x: number, y: number) => void;
  /** Light on the buckle, or null when it is off. */
  buckle: (at: [number, number] | null) => void;
  stop: () => void;
};

/** Counts per layer: air, ring, sparks, puff (ring, sparks and puff are split between the layers by depth). */
const BACK = [800, 260, 130, 150];
const FRONT = [240, 260, 130, 150];

/** Starts the particles, or returns null where WebGL2 is not available. `figure` is the box he stands in. */
export function startParticles(back: HTMLCanvasElement, front: HTMLCanvasElement, figure: HTMLElement): Particles | null {
  let layers: Layer[];
  const make = () => [build(back, -1, BACK), build(front, 1, FRONT)];
  try {
    layers = make();
  } catch (e) {
    console.warn(e);
    return null;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let last = 0;
  let clock = 20;
  let spin = 0;
  let glow = 0.25;
  let glowTo = 0.25;
  let age = 99;
  let from = [0, 0.5];
  let gust = [0, 0, 0, 0];
  let side = 1;
  let lamp = 0;
  let lampOn = false;
  let lampAt = [0, 0.46];
  let quality = 1;
  let slow = 0;
  let frames = 0;
  let feet = [0, 0, 1];
  let css = [1, 1];

  // Two small pictures of him, faded from one pose to the next: his outline (it blocks the sunbeams
  // behind him) and the light his gold spills (drawn in front of him).
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = GW;
    c.height = GH;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    return { c, g };
  };
  const now = [sheet(), sheet()];
  for (const { g } of now) g.fillRect(0, 0, GW, GH);
  const ready = new Map<string, HTMLCanvasElement[]>();
  let next: HTMLCanvasElement[] | undefined;
  let fade = 1; // 1 = up to date
  let sent = false;
  const upload = () => {
    if (next && fade < 1) {
      fade = still ? 1 : Math.min(1, fade + 0.08);
      now.forEach(({ g }, i) => {
        g.globalAlpha = fade === 1 ? 1 : 0.3;
        g.drawImage(next![i], 0, 0);
      });
    } else if (sent) return;
    sent = true;
    for (const { gl, side: s } of layers) {
      if (gl.isContextLost()) continue;
      const put = (unit: number, c: HTMLCanvasElement) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      };
      put(0, now[0].c);
      if (s > 0) put(1, now[1].c);
    }
  };
  let wanted = '';
  const show = (src: string) => {
    next = ready.get(src);
    fade = 0;
    if (still) render(0);
  };
  const setPicture = (src: string) => {
    if (src === wanted) return;
    wanted = src;
    if (ready.has(src)) return show(src);
    const im = new Image();
    im.onload = () => {
      const { c, g } = sheet();
      // Same fit as the picture on the page: feet at the bottom centre, 1 unit = the box height.
      const box = figure.getBoundingClientRect();
      const k = Math.min(1, box.width / box.height / (im.width / im.height) || 1);
      const w = ((im.width / im.height) * k * GW) / 1.6;
      const h = (k * GH) / 1.2;
      g.drawImage(im, GW / 2 - w / 2, GH * (1.1 / 1.2) - h, w, h);
      const spill = spillOf(g);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, GW, GH);
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = '#000';
      g.fillRect(0, 0, GW, GH);
      ready.set(src, [c, spill]);
      if (src === wanted) show(src);
    };
    im.src = src;
  };

  const measure = () => {
    const c = back.getBoundingClientRect();
    const f = figure.getBoundingClientRect();
    if (!c.width || !f.height) return;
    css = [c.width, c.height];
    feet = [f.left - c.left + f.width / 2, c.bottom - f.bottom, f.height];
    // Sharp enough for fine dust, never more than about a million pixels per canvas.
    const k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1e6 / (c.width * c.height))) * (quality < 1 ? 0.7 : 1);
    for (const l of layers) {
      const w = Math.round(c.width * k);
      const h = Math.round(c.height * k);
      if (l.cv.width !== w) l.cv.width = w;
      if (l.cv.height !== h) l.cv.height = h;
    }
  };
  const ro = new ResizeObserver(() => {
    measure();
    if (still) render(0);
  });
  ro.observe(back);
  ro.observe(figure);

  const drawHaze = (gl: WebGL2RenderingContext, z: Haze, view: number[], w: number, h: number, cv: HTMLCanvasElement) => {
    const zw = Math.ceil(w / 4);
    const zh = Math.ceil(h / 4);
    gl.activeTexture(gl.TEXTURE1);
    if (z.w !== zw || z.h !== zh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, zw, zh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      z.w = zw;
      z.h = zh;
    }
    gl.bindVertexArray(z.vao);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, z.fb);
    gl.viewport(0, 0, zw, zh);
    gl.useProgram(z.draw);
    gl.uniform1i(z.ud.u_shape, 0);
    gl.uniform1f(z.ud.u_time, clock);
    gl.uniform1f(z.ud.u_glow, glow);
    gl.uniform4f(z.ud.u_view, view[0], view[1], view[2], view[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.useProgram(z.show);
    gl.uniform1i(z.us.u_haze, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const render = (dt: number) => {
    const [w, h] = css;
    const [fx, fy, fh] = feet;
    const m = 0.35; // a margin, so grains wrap out of sight even with perspective
    const box = [-fx / fh - m, (w - fx) / fh + m, -fy / fh - m, (h - fy) / fh + m];
    upload();
    for (const l of layers) {
      const { gl, us, ud } = l;
      if (gl.isContextLost()) continue;
      const count = l.n.map((x) => Math.round(x * quality));
      const step = (d: number) => {
        gl.useProgram(l.sim);
        gl.uniform1f(us.u_time, clock);
        gl.uniform1f(us.u_dt, d);
        gl.uniform4f(us.u_box, box[0], box[1], box[2], box[3]);
        gl.uniform4f(us.u_gust, gust[0], gust[1], gust[2], gust[3]);
        gl.bindVertexArray(l.vao[l.flip]);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, l.tf[1 - l.flip]);
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, count[0]);
        gl.endTransformFeedback();
        gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        l.flip = 1 - l.flip;
      };
      step(dt);
      const k = l.cv.width / w;
      gl.viewport(0, 0, l.cv.width, l.cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (l.haze) drawHaze(gl, l.haze, [-fx / fh, (w - fx) / fh, -fy / fh, (h - fy) / fh], w, h, l.cv);
      gl.useProgram(l.draw);
      gl.bindVertexArray(l.vao[l.flip]);
      gl.uniform1f(ud.u_time, clock);
      gl.uniform1f(ud.u_side, l.side);
      gl.uniform2f(ud.u_size, l.cv.width, l.cv.height);
      gl.uniform3f(ud.u_feet, fx * k, fy * k, fh * k);
      gl.uniform1f(ud.u_glow, glow);
      gl.uniform1f(ud.u_spin, spin);
      gl.uniform1f(ud.u_age, age);
      gl.uniform3f(ud.u_buckle, lampAt[0], lampAt[1], lamp * (0.85 + 0.15 * Math.sin(clock * 4.2)));
      gl.uniform3f(ud.u_from, from[0], from[1], 0.12);
      for (let kind = 0; kind < 4; kind++) {
        if (kind > 1 && age > 2) break;
        gl.uniform1i(ud.u_kind, kind);
        gl.drawArrays(gl.POINTS, 0, count[kind]);
      }
      if (l.glow) {
        const { p, u, vao } = l.glow;
        gl.useProgram(p);
        gl.bindVertexArray(vao);
        gl.uniform1i(u.u_spill, 1);
        gl.uniform1f(u.u_time, clock);
        gl.uniform1f(u.u_glow, glow);
        gl.uniform1f(u.u_lamp, lamp);
        gl.uniform4f(u.u_view, -fx / fh, (w - fx) / fh, -fy / fh, (h - fy) / fh);
        gl.enable(gl.SCISSOR_TEST); // only where he stands
        gl.scissor((fx - 0.8 * fh) * k, (fy - 0.1 * fh) * k, 1.6 * fh * k, 1.2 * fh * k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      }
      gl.bindVertexArray(null);
    }
  };

  const tick = (t: number) => {
    raf = requestAnimationFrame(tick);
    const real = last ? (t - last) / 1000 : 1 / 60;
    last = t;
    const dt = Math.min(real, 1 / 20);
    clock += dt;
    glow += (glowTo - glow) * (1 - Math.exp(-dt * 2.5));
    lamp += ((lampOn ? 1 : 0) - lamp) * (1 - Math.exp(-dt * 5));
    spin += dt * (0.6 + glow * 0.9 + lamp * 1.6);
    age += dt;
    gust = [gust[0], gust[1], gust[2] * Math.exp(-dt * 4), gust[3] * Math.exp(-dt * 5)];
    render(dt);
    // Slow device: fewer grains and pixels, in up to two steps.
    if (real < 0.2) {
      slow += real;
      if (++frames === 90) {
        if (slow / 90 > 1 / 34 && quality > 0.3) {
          quality *= 0.5;
          measure();
        }
        slow = frames = 0;
      }
    }
  };
  const lost = (e: Event) => e.preventDefault();
  const back2 = () => {
    if (layers.some((l) => l.gl.isContextLost())) return;
    try {
      layers = make();
      sent = false;
      measure();
      if (still) render(0);
    } catch (e) {
      console.warn(e);
    }
  };
  for (const c of [back, front]) {
    c.addEventListener('webglcontextlost', lost);
    c.addEventListener('webglcontextrestored', back2);
  }
  measure();
  if (still) render(0);
  else raf = requestAnimationFrame(tick);

  return {
    glow: (v) => {
      glowTo = v;
      if (still) {
        glow = v;
        render(0);
      }
    },
    pose: (src) => {
      setPicture(src);
      side = -side;
      gust = [side * 1, 0.25, 2.4, 0.8];
    },
    burst: (x, y) => {
      if (still) return;
      from = [x, y];
      age = 0;
      gust = [0, 0.3, 0.6, 7];
    },
    buckle: (at) => {
      lampOn = !!at;
      if (at) lampAt = at;
      if (still) {
        lamp = at ? 1 : 0;
        render(0);
      }
    },
    stop: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      for (const l of layers) {
        l.cv.removeEventListener('webglcontextlost', lost);
        l.cv.removeEventListener('webglcontextrestored', back2);
        // Free the graphics memory once the canvas is really gone (not when React only re-runs the effect).
        setTimeout(() => !l.cv.isConnected && l.gl.getExtension('WEBGL_lose_context')?.loseContext(), 500);
      }
    },
  };
}
