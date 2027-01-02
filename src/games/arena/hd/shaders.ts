/** Shaders of the arena: scenery, fighters (normal-mapped, lit by the blows), procedural effects, GPU particles, bloom and the final grade. */

const HEAD = `#version 300 es
precision highp float;
`;
/** Arena units to the screen: camera centre and zoom. */
const CAM = `
uniform vec4 uCam; // cx, cy, 2z/w, 2z/180
vec4 toClip(vec2 p) { return vec4((p.x - uCam.x) * uCam.z, (uCam.y - p.y) * uCam.w, 0., 1.); }
`;
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
`;
export const LIGHTS = 6;
/** Bones of a fighter (see morph.ts). */
export const BONES = 13;
const LIGHT = `
uniform vec4 uL[${LIGHTS}];  // x, y, radius, strength
uniform vec3 uLc[${LIGHTS}];
`;

export const SPRITE_VS = `${HEAD}${CAM}
in vec2 aP;
uniform vec4 uBox;   // x0, y0, x1, y1 around the foot point, arena units
uniform vec4 uAt;    // foot x, y, face, floor line
uniform highp int uMode;   // 0 body, 1 shadow on the floor, 2 reflection
uniform vec2 uSun;   // shadow: lean and flattening
uniform vec4 uBend;  // push at the head, at the hips, stretch, height of the body
uniform vec4 uBone[${BONES * 3}]; // joint to joint: as shown, then in the first and in the second picture
uniform float uReach[${BONES}]; // how far the body goes around each bone
uniform float uSoft[${BONES}]; // and how loosely it follows it
uniform float uMorph; // 1 when the pictures have bones
uniform float uArm;  // 1 when the weapon swings wide: it is then drawn apart, over the body
uniform vec4 uSway;  // what cloth and hair still feel of the movement: x, y; ripple: size and phase
out vec2 vL; out vec2 vW; out vec2 vA; out vec2 vB; out vec2 vP; out vec4 vSound;
float away = 0., legs = 0.; // from the nearest limb; how much of a point belongs to the legs and what hangs around them
// Where a point of the bent body was before it bent: the feet stay, the rest gives way.
vec2 rest(vec2 p) {
  float h = clamp(-p.y / uBend.w, 0., 1.15);
  p.x -= uBend.x * h * h + uBend.y * sin(min(h, 1.) * 3.1416);
  return vec2(p.x * (1. + uBend.z * .6), p.y / (1. + uBend.z));
}
vec2 along(vec4 s, float c, float e, float v) {
  vec2 d = s.zw - s.xy; d /= max(length(d), .01);
  return mix(s.xy, s.zw, c) + d * e + vec2(-d.y, d.x) * v;
}
// Each point goes where the bones around it say it was when the picture was taken.
vec4 follow(vec2 p) {
  vec2 a = vec2(0.), b = vec2(0.); float sum = 1e-6; away = 1e3; legs = 0.;
  for (int i = 0; i < ${BONES}; i++) {
    vec4 s = uBone[i]; vec2 d = s.zw - s.xy; float l = length(d);
    if (l < .5) continue;
    d /= l; vec2 r = p - s.xy; float u = dot(r, d), v = d.x * r.y - d.y * r.x, c = clamp(u, 0., l);
    float n = length(vec2(u - c, v)), near = max(0., n - uReach[i] * .7), w = smoothstep(.5, 4., l) * (i < 2 ? 2.5 : 1.) / pow(uSoft[i] + near * near, 1.6);
    if (i == 12) w *= (1. - smoothstep(2., 6., n)) * (1. - uArm); // a weapon carries nothing but itself
    away = min(away, n - uReach[i]); sum += w; if (i > 5 && i < 12) legs += w;
    a += w * (along(uBone[i + ${BONES}], c / l, u - c, v) - p);
    b += w * (along(uBone[i + ${BONES * 2}], c / l, u - c, v) - p);
  }
  legs /= sum;
  // Away from the bones there is cloth, hair or wing: it comes a beat late, in waves.
  vec2 late = (uSway.xy + uSway.z * sin(uSway.w + p.y * .16 + p.x * .1) * vec2(1., .25)) * smoothstep(0., 12., away);
  return vec4(p + a / sum - late, p + b / sum - late);
}
// A limb that goes far folds the picture over itself, and its old place would show as a second limb: how whole it still is.
float sound(vec2 dx, vec2 dy) { return max(.004, smoothstep(.1, .6, dx.x * dy.y - dx.y * dy.x) * smoothstep(3., 1.6, max(length(dx), length(dy)))); }
void main() {
  vL = mix(uBox.xy, uBox.zw, aP);
  vec2 p = rest(vL); vA = vB = vP = p; vSound = vec4(1.);
  if (uMorph > 0.) {
    vec4 x = follow(p + vec2(1., 0.)), y = follow(p + vec2(0., 1.)), c = follow(p); x -= c; y -= c;
    vA = c.xy; vB = c.zw; float in_ = 1. - smoothstep(-1., 2., away);
    vSound = vec4(sound(x.xy, y.xy), sound(x.zw, y.zw), max(in_, smoothstep(.45, .7, legs)), in_);
  }
  vec2 w = vec2(uAt.x + vL.x * uAt.z, uAt.y + vL.y);
  if (uMode == 1) { float h = uAt.w - w.y; w = vec2(w.x + h * uSun.x, uAt.w + 1.5 - h * uSun.y); }
  if (uMode == 2) w.y = 2. * uAt.w - w.y + 1.;
  vW = w; gl_Position = toClip(w);
}`;
export const SPRITE_FS = `${HEAD}${LIGHT}
in vec2 vL; in vec2 vW; in vec2 vA; in vec2 vB; in vec2 vP; in vec4 vSound; out vec4 o;
uniform sampler2D uC, uN, uC2, uN2;
uniform vec4 uF, uF2; // frame in the page (0..1)
uniform vec4 uO, uO2; // where it sits, arena units
uniform vec4 uAt;
uniform float uMix, uAlpha, uFlash, uExpo;
uniform vec2 uBlur;
uniform vec3 uTint, uRim, uFlashC;
uniform highp int uMode;
vec4 at(sampler2D s, vec4 f, vec4 b, vec2 p) {
  vec2 q = (p - b.xy) / b.zw;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec4(0.);
  return textureLod(s, f.xy + q * f.zw, 0.);
}
uniform float uArm;
uniform vec4 uHeld[3]; // the weapon from end to end: as shown, in the first and in the second picture
float off(vec2 p, vec4 s) { vec2 d = s.zw - s.xy, r = p - s.xy; return length(r - d * clamp(dot(r, d) / max(dot(d, d), .01), -.03, 1.03)); }
vec2 held(vec2 p, vec4 s) { // where a point of the weapon was in a picture
  vec2 d = uHeld[0].zw - uHeld[0].xy, e = s.zw - s.xy, r = p - uHeld[0].xy; float l = max(length(d), .01); d /= l;
  float u = dot(r, d), c = clamp(u, 0., l); e /= max(length(e), .01);
  return mix(s.xy, s.zw, c / l) + e * (u - c) + vec2(-e.y, e.x) * (d.x * r.y - d.y * r.x);
}
float gMix; // how much of the second picture here: where one is folded, the other shows
vec4 col(vec2 d) { vec4 a = at(uC, uF, uO, vA + d); return uMix > 0. ? mix(a, at(uC2, uF2, uO2, vB + d), gMix) : a; }
void main() {
  float kA = (1. - uMix) * vSound.x, kB = uMix * vSound.y;
  float bare = 1.;
  if (uArm > 0.) { // the body is taken from the picture where no weapon covers it
    float a = smoothstep(1.5, 2.8, off(vA, uHeld[1])), b = smoothstep(1.5, 2.8, off(vB, uHeld[2]));
    kA *= max(.004, a); kB *= max(.004, b); bare = max(vSound.w, mix(a, b, kB / max(1e-5, kA + kB)));
  } gMix = kB / max(1e-5, kA + kB);
  float whole = bare * max(vSound.z, smoothstep(.004, .1, kA + kB)); // outside the body, what is folded in both is not there
  if (uMode == 1) { // soft planar shadow
    float a = 0.; float h = clamp(-vL.y / 80., 0., 1.); float s = .7 + h * 3.2;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) a += col(vec2(i, j) * s).a;
    o = vec4(0., 0., 0., a / 9. * uAlpha * (1. - h * .75)); return;
  }
  vec4 c = col(vec2(0.));
  if (uArm > 0.) {
    float k = uArm * (1. - smoothstep(1.6, 2.6, off(vP, uHeld[0])));
    if (k > 0.) { vec4 w = mix(at(uC, uF, uO, held(vP, uHeld[1])), at(uC2, uF2, uO2, held(vP, uHeld[2])), step(.5, uMix)) * k; c = w + c * (1. - w.a); whole = max(whole, w.a); }
  }
  if (dot(uBlur, uBlur) > .01) { // motion blur along the movement
    vec4 s = c * 1.5; float w = 1.5;
    for (int i = 1; i < 7; i++) { float k = float(i) / 6.; float g = 1. - k * .8; s += col(uBlur * k) * g; w += g; }
    c = mix(c, s / w, .75);
    c += (s / w) * (1. - c.a) * .55;
  }
  if (c.a < .004) discard;
  if (uMode == 2) { float h = clamp(-vL.y / 74., 0., 1.); o = c * uAlpha * (1. - h) * (1. - h); return; }
  vec4 n = gMix > .5 ? at(uN2, uF2, uO2, vB) : at(uN, uF, uO, vA);
  vec3 N = vec3((n.x * 2. - 1.) * uAt.z, n.y * 2. - 1., 0.); N.z = sqrt(max(.05, 1. - dot(N.xy, N.xy))); N = normalize(N);
  float gloss = n.z;
  vec3 base = c.rgb / max(c.a, .001); base *= base; // to linear, roughly
  vec3 lit = base * uTint;
  vec3 spec = vec3(0.);
  for (int i = 0; i < ${LIGHTS}; i++) {
    if (uL[i].w <= 0.) continue;
    vec3 d = vec3(uL[i].x - vW.x, vW.y - uL[i].y, uL[i].z * .22);
    float r = length(d); vec3 L = d / r; float f = max(0., 1. - r / uL[i].z); f *= f * uL[i].w;
    lit += base * uLc[i] * max(0., dot(N, L) * .8 + .2) * f * 2.4;
    spec += uLc[i] * pow(max(0., dot(N, normalize(L + vec3(0, 0, 1)))), 8. + gloss * 60.) * f * gloss * 1.6;
  }
  // Light of the place along the edges, and what glows by itself (eyes, flames, gems).
  float edge = pow(1. - N.z, 2.5);
  // Dark hair has normals pointing everywhere: it takes only a hint of that light, or it would turn pale.
  float take = mix(.025, 1., smoothstep(.05, .3, dot(base, vec3(.3, .55, .15))));
  lit += uRim * edge * .9 * take + base * smoothstep(.9, 1., n.z) * 2.2;
  lit += spec * mix(.16, 1., take);
  lit = mix(lit * uExpo, uFlashC * 1.6, uFlash);
  o = vec4(lit, 1.) * c.a * uAlpha * whole;
}`;

export const STAGE_VS = `${HEAD}${CAM}
in vec2 aP; uniform vec4 uBox; out vec2 vU; out vec2 vW;
void main() { vU = aP; vW = mix(uBox.xy, uBox.zw, aP); gl_Position = toClip(vW); }`;
export const STAGE_FS = `${HEAD}${LIGHT}${NOISE}
in vec2 vU; in vec2 vW; out vec4 o;
uniform sampler2D uC; uniform float uDim, uT, uHeat, uGray; uniform vec3 uTint; uniform float uLit, uSoft;
void main() {
  vec2 u = vU;
  if (uHeat > 0.) u += (vec2(noise(vW * .12 + vec2(0, uT * 1.6)), noise(vW * .12 + 9.)) - .5) * .0035 * uHeat;
  vec4 c = uSoft > 0. ? textureLod(uC, u, uSoft) : texture(uC, u); vec3 b = c.rgb / max(c.a, .001); b *= b;
  vec3 l = uTint * (1. - uDim);
  for (int i = 0; i < ${LIGHTS}; i++) { if (uL[i].w <= 0.) continue; vec2 d = uL[i].xy - vW; float f = max(0., 1. - length(d * vec2(1., 1.15)) / (uL[i].z * 1.25)); l += uLc[i] * f * f * uL[i].w * uLit; }
  b = mix(b, vec3(dot(b, vec3(.3, .55, .15))), uGray);
  o = vec4(b * l, 1.) * c.a;
}`;

export const FX_VS = `${HEAD}${CAM}
in vec2 aP; in vec4 iBox; in vec4 iRot; in vec4 iCol; in vec4 iPar;
out vec2 vU; out vec4 vCol; out vec4 vPar; flat out int vKind; out vec2 vW; flat out vec2 vS; flat out float vSeed;
void main() {
  vU = aP * 2. - 1.; vec2 q = vU * iBox.zw; float c = cos(iRot.x), s = sin(iRot.x);
  vW = iBox.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  vCol = iCol; vPar = iPar; vKind = int(iRot.y + .5); vS = iBox.zw; vSeed = iRot.z; gl_Position = toClip(vW);
}`;
/** Every effect ends in premultiplied colour: alpha 0 adds light, alpha 1 covers. */
export const FX_FS = `${HEAD}${NOISE}
in vec2 vU; in vec4 vCol; in vec4 vPar; flat in int vKind; in vec2 vW; flat in vec2 vS; flat in float vSeed; out vec4 o;
uniform sampler2D uC; uniform float uT;
void main() {
  vec2 u = vU; float r = length(u); vec3 c = vCol.rgb; float A = vCol.a;
  if (vKind == 0) { float g = max(0., 1. - r); o = vec4(c * A * (g * g + pow(g, 6.) * 1.5), 0.); }
  else if (vKind == 1) { // shockwave
    float w = vPar.x; float d = abs(r - (1. - w)) / w; float g = max(0., 1. - d); o = vec4(c * A * g * g * (1. + .4 * noise(u * 9.)), 0.); }
  else if (vKind == 2) { // slash: a crescent that sweeps
    float a = atan(u.y, u.x * vPar.y); float k = (a + 1.45) / 2.9; float head = vPar.x * 1.5;
    float t = smoothstep(head - .8, head - .08, k) * smoothstep(head, head - .08, k) * smoothstep(0., .2, k) * smoothstep(1., .72, k);
    float body = smoothstep(.52, .93, r) * smoothstep(1., .95, r); float edge = smoothstep(.84, .94, r) * smoothstep(1., .96, r);
    float n = .65 + .5 * noise(vec2(a * 5. + vSeed, r * 26.));
    o = vec4((c * body * n + vec3(1.) * edge * 1.6) * t * A, body * t * A * .12); }
  else if (vKind == 3) { // column of light with dust in it
    float x = abs(u.x); float core = exp(-x * x * 22.); float soft = exp(-x * x * 4.5) - .011; float n = fbm(vec2(u.x * 3. + vSeed, u.y * vS.y * .03 - uT * 1.2));
    float foot = smoothstep(1., .6, u.y); float top = smoothstep(-1., -.55, u.y); soft *= top; core *= top; soft *= smoothstep(1., .9, u.y); core *= smoothstep(1., .9, u.y); o = vec4((c * soft * (.45 + n) + vec3(1.) * core * vPar.x) * A * (.75 + .25 * foot), core * A * vPar.y); }
  else if (vKind == 4) { // fire
    float y = (1. - u.y) * .5; vec2 q = vec2(u.x * vS.x * .09, y * vS.y * .07); float n = fbm(q + vec2(vSeed, -uT * 2.6)); float n2 = fbm(q * 2.1 + vec2(vSeed + 4., -uT * 4.2));
    float shape = 1. - abs(u.x) * (1. + y * 1.1); float d = shape * 1.25 + (n - .5) * 1.5 - y * (1.15 + n2 * .6); d *= smoothstep(-.02, .06, y) ;
    float h = clamp(d, 0., 1.); vec3 f = mix(vec3(.75, .06, .0), vec3(1., .42, .06), smoothstep(.05, .45, h)); f = mix(f, vec3(1., .86, .42), smoothstep(.4, .85, h)); f = mix(f, vec3(1., .97, .85), smoothstep(.85, 1., h));
    float a = smoothstep(.02, .3, h) * A; o = vec4(mix(f, f * c * 1.6, vPar.x) * a * 1.7, a * .35); }
  else if (vKind == 5) { // wall of water: leans with vPar.x, crest foam, light through it
    float y = (1. - u.y) * .5; float crest = .86 + .09 * sin(u.x * 5. + uT * 5. + vSeed) + .05 * noise(vec2(u.x * 7. - uT * 3., vSeed));
    float x = u.x * vPar.x; float side = vPar.z > 0. ? smoothstep(1., .90, abs(u.x) + .34 * noise(vec2(y * 4. - uT * 2.4, vSeed)) + .12 * noise(vec2(y * 15. - uT * 6., vSeed + 3.))) : 1.;
    float body = smoothstep(crest + .01, crest - .02, y) * smoothstep(0., .14, y + .05 * noise(vec2(u.x * 9., uT * 3.))) * side * smoothstep(-1.05, -.6, x + (1. - y) * 1.6 + vPar.y);
    vec2 q = vec2(u.x * vS.x * .05 , y * vS.y * .035); float n = fbm(q * vec2(1.6, .55) + vec2(fbm(q * 1.5 + uT * .4) * 1.4, uT * 1.7)); float streak = pow(noise(vec2(q.x * 7., q.y * 1.2 + uT * 3.5)), 3.);
    float foam = smoothstep(crest - .16, crest - .02, y + .13 * noise(vec2(u.x * 16., uT * 6.))) + smoothstep(.12, .0, y) * .6 + (1. - side) * 1.1 + smoothstep(.62, .86, n) * .9;
    vec3 w = mix(vec3(.010, .075, .17), vec3(.06, .34, .52), y * .7 + n * .5); w += vec3(.25, .65, .75) * pow(n, 3.) * 1.1 + streak * .22; w = mix(w * (c * .6 + .7), vec3(.80, .93, 1.), clamp(foam, 0., 1.) * .75);
    float a = body * A * .93; o = vec4(w * a, a); }
  else if (vKind == 6) { // smoke, dust
    float n = fbm(u * 1.7 + vec2(vSeed, vSeed * 1.7 - uT * .35)); float d = smoothstep(1., .1, r + (n - .5) * 1.1); float a = min(1., d * A); vec3 k = c * (.7 + .55 * n - u.y * .22); o = vec4(k * a, a); }
  else if (vKind == 7) { // column of darkness
    float x = abs(u.x + (fbm(vec2(u.y * 4., uT * 2. + vSeed)) - .5) * .5); float n = fbm(vec2(u.x * 4., u.y * vS.y * .05 + uT * 3.)); float a = smoothstep(1., .2, x + n * .35) * A; float e = smoothstep(.95, .5, x) * smoothstep(.2, .6, x); float t = smoothstep(-1., -.5, u.y + (n - .5) * .5); o = vec4(vec3(.02, .0, .035) * a + c * e * n * A * 1.6, a * .92) * t; }
  else if (vKind == 8) { // photographed prop
    vec4 t = texture(uC, vPar.xy + (u * .5 + .5) * vPar.zw); vec3 b = t.rgb / max(t.a, .001); o = vec4(b * b * c, 1.) * t.a * A; }
  else if (vKind == 9) { // fishing net, bulging
    u.x *= 1. + .55 * max(0., -u.y); float an = atan(u.y, u.x); r = length(u) * (1.04 + .05 * sin(an * 5. + uT * 3.) + .04 * sin(an * 8. - uT * 2.));
    vec2 q = u * (1. + .3 * r * r) + .03 * sin(u.yx * 7. + uT * 4.); float bag = smoothstep(1., .96, r); vec2 g = abs(fract(vec2(q.x + q.y, q.x - q.y) * 3.6) - .5); float line = smoothstep(.075, .03, min(g.x, g.y)); float knot = smoothstep(.13, .06, length(g)); float rim = smoothstep(.93, .96, r) * bag * (.6 + .6 * step(.5, fract(an * 3.5)));
    float a = clamp(max(line * bag, max(knot * bag, rim)), 0., 1.) * A; o = vec4(vec3(.62, .48, .28) * (.55 + .5 * (1. - r) + .25 * -u.y) * a, a); }
  else if (vKind == 10) { // dome of protection
    float f = pow(clamp(r, 0., 1.), 5.) * smoothstep(1., .97, r); float hx = noise(u * 7. + uT); o = vec4(c * A * (f * 1.6 + .10 * smoothstep(1., .5, r) + f * hx), 0.); }
  else if (vKind == 11) { // glowing cracks on the floor
    vec2 q = vec2(u.x * vS.x, u.y * vS.y * 3.2) * .11; float n = abs(noise(q + vSeed) - .5) + abs(noise(q * 2.3 + vSeed) - .5) * .4; float k = smoothstep(.11, .02, n) * smoothstep(1., .3, r); o = vec4(c * k * A * 1.8, k * .5 * A * (1. - vPar.x)); }
  else if (vKind == 12) { // dial of time
    float a = atan(u.y, u.x); float ring = smoothstep(.018, .006, abs(r - .95)) + smoothstep(.012, .004, abs(r - .80)); float tick = smoothstep(.10, .04, abs(fract(a * 12. / 6.2832) - .5) - .0) ; tick = smoothstep(.46, .5, abs(fract(a * 12. / 6.2832) - .5)) * step(.82, r) * step(r, .93);
    float ha = vPar.x; vec2 d = vec2(sin(ha), -cos(ha)); vec2 d2 = vec2(sin(ha * .083 + 2.), -cos(ha * .083 + 2.)); float h1 = smoothstep(.016, .006, abs(u.x * d.y - u.y * d.x)) * step(0., dot(u, d)) * step(dot(u, d), .74); float h2 = smoothstep(.024, .01, abs(u.x * d2.y - u.y * d2.x)) * step(0., dot(u, d2)) * step(dot(u, d2), .48);
    float haze = max(0., 1. - r) * .16; o = vec4(c * A * (ring + tick + h1 + h2 + haze), 0.); }
  else if (vKind == 13) { // star
    float g = max(0., 1. - r); float ray = max(0., 1. - abs(u.x * u.y) * 60.) * g; o = vec4(mix(c, vec3(1.), .4) * A * (pow(g, 5.) * 2.6 + ray * ray * 1.1), 0.); }
  else if (vKind == 14) { // streak: bright head at +x
    float k = (u.x + 1.) * .5; float g = exp(-u.y * u.y * 9. / (.05 + k)) * k * k * smoothstep(1., .93, k); o = vec4((c + vec3(1.) * pow(k, 8.)) * g * A, 0.); }
  else if (vKind == 15) { // sun: disc and corona
    float a = atan(u.y, u.x); float cor = pow(max(0., 1. - r), 2.) * (.8 + .5 * noise(vec2(a * 5., uT))); float disc = smoothstep(.36, .33, r) * vPar.x; o = vec4((c * (cor * 1.2 + disc * 1.5) + c * pow(max(0., 1. - r), 7.) * .8) * A, min(1., disc * A * .6)); }
  else if (vKind == 16) { // moon
    float d = length(u) / .62; float disc = smoothstep(1., .97, d); float n = fbm(u * 5. + 3.); vec3 m = vec3(.80, .85, .95) * (.55 + .5 * n) * (1. - .55 * smoothstep(.2, 1., length(u - vec2(-.2, -.2)) / .62)); o = vec4(m * disc * A * 1.3 + c * pow(max(0., 1. - r), 2.) * .5 * A, disc * A); }
  else { // trumpet blast, breath of the lion: arcs of pressure
    float a = abs(atan(u.y, u.x * vPar.y)); float w = fract(r * 2.2 - uT * 3.); float g = smoothstep(.0, .3, w) * smoothstep(.7, .3, w) * smoothstep(1.05, .5, a) * smoothstep(1., .7, r) * smoothstep(.1, .3, r); o = vec4(c * g * A, 0.); }
}`;

/** Particles live entirely on the GPU: each is written once, when it is born. */
export const PART_VS = `${HEAD}${CAM}
in vec2 aP; in vec4 iPos; in vec4 iTime; in vec4 iCol;
uniform float uT; out vec2 vU; out vec4 vCol; flat out float vK;
void main() {
  float a = uT - iTime.x; float k = a / iTime.y; vK = iTime.w;
  if (k < 0. || k > 1.) { gl_Position = vec4(9.); return; }
  float g = iTime.w > .5 && iTime.w < 1.5 ? -14. : iTime.w > 1.5 ? 420. : 210.; float drag = iTime.w > .5 && iTime.w < 1.5 ? 2.6 : .7;
  float e = (1. - exp(-drag * a)) / drag; vec2 v = iPos.zw; vec2 p = iPos.xy + v * e + vec2(0., .5 * g * a * a); vec2 vel = v * exp(-drag * a) + vec2(0., g * a);
  if (p.y > 163. && iTime.w > 1.5) p.y = 163.;
  float s = iTime.z * (iTime.w > .5 && iTime.w < 1.5 ? 1. + k * 2.6 : iTime.w > 1.5 ? 1. : 1. - k * .55);
  vU = aP * 2. - 1.; vec2 d = length(vel) > 1. ? normalize(vel) : vec2(1., 0.); float st = iTime.w < .5 ? 1.2 + length(vel) * .026 : 1.; if (iTime.w < .5) s *= .72;
  if (iTime.w > 1.5) { float r = a * 9. + iTime.x * 40.; d = vec2(cos(r), sin(r)); }
  vec2 q = d * vU.x * s * st + vec2(-d.y, d.x) * vU.y * s; vCol = iCol; vCol.a *= iTime.w > .5 && iTime.w < 1.5 ? (1. - k) * min(1., k * 8.) : min(1., (1. - k) * 2.5);
  gl_Position = toClip(p + q);
}`;
export const PART_FS = `${HEAD}
in vec2 vU; in vec4 vCol; flat in float vK; out vec4 o;
void main() { float r = length(vU);
  if (vK < .5) { float g = max(0., 1. - r); o = vec4(vCol.rgb * vCol.a * (g * 1.4 + pow(g, 4.) * 3.), 0.); }
  else if (vK < 1.5) { float a = smoothstep(1., 0., r) * vCol.a; o = vec4(vCol.rgb * a, a); }
  else { float a = step(abs(vU.x) + abs(vU.y) * 1.3, .9) * vCol.a; o = vec4(vCol.rgb * (.6 + .5 * (vU.x - vU.y)) * a, a); } }`;

export const QUAD_VS = `${HEAD}
in vec2 aP; out vec2 vU; void main() { vU = aP; gl_Position = vec4(aP * 2. - 1., 0., 1.); }`;
/** Bloom: keep what is brighter than white, then blur it twice at a quarter of the size. */
export const BRIGHT_FS = `${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D uC; uniform vec2 uD; uniform float uKnee;
void main() { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1) * 2. - 1., float(i >> 1) * 2. - 1.); s += texture(uC, vU + d * uD).rgb; } s *= .25; float l = max(s.r, max(s.g, s.b)); o = vec4(s * max(0., l - uKnee) / max(l, .001), 1.); }`;
export const BLUR_FS = `${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D uC; uniform vec2 uD;
void main() { vec3 s = texture(uC, vU).rgb * .227; s += (texture(uC, vU + uD * 1.385).rgb + texture(uC, vU - uD * 1.385).rgb) * .316; s += (texture(uC, vU + uD * 3.231).rgb + texture(uC, vU - uD * 3.231).rgb) * .0703; o = vec4(s, 1.); }`;
/** Final grade: bloom, film curve, vignette, shaken colours at an impact and a zoom blur for the heaviest. */
export const FINAL_FS = `${HEAD}
in vec2 vU; out vec4 o; uniform sampler2D uC, uB; uniform float uPunch, uVig, uBloom; uniform vec2 uCtr; uniform vec3 uFlashC; uniform float uFlash;
vec3 film(vec3 x) { x *= 1.05; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 d = vU - uCtr; vec3 c;
  if (uPunch > .01) { c = vec3(0.); for (int i = 0; i < 10; i++) { float k = 1. - (float(i) + fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5)) * .0042 * uPunch; c += vec3(texture(uC, uCtr + d * k * (1. + .004 * uPunch)).r, texture(uC, uCtr + d * k).g, texture(uC, uCtr + d * k * (1. - .004 * uPunch)).b); } c *= .1; }
  else c = texture(uC, vU).rgb;
  c += texture(uB, vU).rgb * uBloom;
  vec2 v = vU - .5; c *= 1. - dot(v, v) * uVig;
  c = film(c); c = sqrt(c); c = mix(c, uFlashC, uFlash);
  o = vec4(c, 1.);
}`;
