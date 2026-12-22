// GLSL for the hero sea. Everything is shaded in linear light and written to
// a floating-point target; the last pass adds the camera (glare, tone curve,
// grain) and is the only one that writes display colour.

import { WAVES_PER_CASCADE } from "./waves";

const NOISE = /* glsl */ `
float seaHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float seaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(seaHash(i), seaHash(i + vec2(1.0, 0.0)), f.x),
    mix(seaHash(i + vec2(0.0, 1.0)), seaHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float seaFbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * seaNoise(p);
    p = p * 2.03 + 17.3;
    a *= 0.5;
  }
  return s;
}
`;

const SKY = /* glsl */ `
uniform vec3 uMoon;
uniform float uCloudTime;

const vec3 MOONLIGHT = vec3(0.78, 0.87, 1.0);
const float MOON_RADIUS = 0.0175;

// detail = 1 draws the clouds, the stars and the face of the moon; the water
// only needs the broad light, so it asks for 0.
vec3 skyColor(vec3 d, float detail) {
  float h = max(d.y, 0.0);
  float mdot = dot(d, uMoon);
  float md = max(mdot, 0.0);

  // Night sky: blue-black overhead, a breath of cold haze on the horizon.
  vec3 c = mix(vec3(0.0135, 0.0185, 0.027), vec3(0.0013, 0.0017, 0.0025), pow(h, 0.34));

  // Halo around the moon.
  c += MOONLIGHT * (0.017 * pow(md, 3.0) + 0.018 * pow(md, 90.0) + 0.07 * pow(md, 2500.0));
  c += MOONLIGHT * 0.012 * exp(-h * 9.0) * pow(md, 14.0);

  if (detail > 0.5) {
    // Torn cloud, stretched along the horizon, silvered where it nears the moon.
    vec2 cp = d.xz / (d.y + 0.14) + uCloudTime * vec2(0.006, 0.0015);
    float cl = seaFbm(cp * vec2(0.55, 1.5) + vec2(3.7, 1.9));
    float wisp = seaFbm(cp * vec2(1.9, 5.5) + vec2(8.1, 4.4));
    cl = cl * 0.82 + wisp * 0.18;
    float cover = smoothstep(0.45, 0.72, cl) * (1.0 - 0.75 * pow(md, 260.0));

    // A few stars in the gaps, away from the glare.
    vec3 sd = d * 190.0;
    vec3 cell = floor(sd);
    float pick = seaHash(cell.xy + cell.z * 13.7);
    float star = step(0.9972, pick) * smoothstep(0.42, 0.05, length(fract(sd) - 0.5));
    c += vec3(0.9, 0.95, 1.0) * star * 0.05 * fract(pick * 91.7) * (1.0 - cover) * smoothstep(0.03, 0.3, h) * (1.0 - pow(md, 6.0));

    vec3 lit = c * 0.3 + MOONLIGHT * (0.012 * pow(md, 10.0) + 0.05 * pow(md, 120.0)) * smoothstep(0.45, 0.6, cl);
    c = mix(c, lit, cover * 0.85);

    // The moon: a sharp disc with its dark seas and a slightly dimmer rim.
    vec3 right = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, uMoon);
    vec2 q = vec2(dot(d, right), dot(d, up)) / MOON_RADIUS;
    float r2 = dot(q, q);
    float disc = (1.0 - smoothstep(0.93, 1.0, r2)) * step(0.0, mdot);
    float seas = smoothstep(0.36, 0.62, seaFbm(q * 1.55 + vec2(5.2, 1.3)));
    float craters = seaFbm(q * 6.0 + 9.0);
    float albedo = mix(0.5, 1.0, seas) * (0.86 + 0.28 * craters);
    float rim = 0.72 + 0.28 * sqrt(max(1.0 - r2, 0.0));
    c = mix(c, vec3(1.0, 0.975, 0.92) * 1.15 * albedo * rim, disc * (1.0 - cover * 0.5));
  }
  return c;
}
`;

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // always behind everything
}
`;

export const skyFragment = /* glsl */ `
varying vec3 vDir;
uniform float uGlow;
${NOISE}
${SKY}
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyColor(d, 1.0) * uGlow;
  // Below the horizon the sphere is only seen by the environment map.
  if (d.y < 0.0) c = skyColor(vec3(d.x, -d.y, d.z), 0.0) * mix(1.0, 0.25, smoothstep(0.0, -0.25, d.y)) * uGlow;
  gl_FragColor = vec4(c, 1.0);
}
`;

// ---------------------------------------------------------------------------
// The letters: brushed steel, lit by the same sky the water mirrors. Reading
// the sky straight from its formula, instead of from a prefiltered
// environment map, keeps start-up free of the long shader builds that map
// needs.
// ---------------------------------------------------------------------------

export const letterVertex = /* glsl */ `
centroid varying vec3 vN;
centroid varying vec3 vW;
centroid varying vec3 vO;
void main() {
  vO = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const letterFragment = /* glsl */ `
uniform float uFlip; // -1 while drawing the mirror image in the water
centroid varying vec3 vN;
centroid varying vec3 vW;
centroid varying vec3 vO;
${NOISE}
${SKY}

vec3 surround(vec3 r) {
  r.y *= uFlip;
  vec3 c = skyColor(vec3(r.x, abs(r.y), r.z), 0.0) * 2.0;
  // Below the horizon the steel mirrors the sea, which is darker than the sky.
  c *= mix(0.3, 1.0, smoothstep(-0.1, 0.06, r.y));
  // Faint cool skylight from behind the viewer, so that the faces turned
  // away from the moon still read as metal.
  c += vec3(0.16, 0.175, 0.21) * 0.085 * pow(max(dot(r, normalize(vec3(-0.45, 0.42, 0.79))), 0.0), 3.0);
  return c * 4.0;
}

vec3 highlight(vec3 N, vec3 V, vec3 L, vec3 F, float a, float nv) {
  vec3 H = normalize(V + L);
  float nh = max(dot(N, H), 0.0);
  float d = nh * nh * (a * a - 1.0) + 1.0;
  float D = a * a / (3.14159 * d * d);
  return F * D * smoothstep(0.0, 0.12, dot(N, L)) / (4.0 * max(nv, 0.25));
}

void main() {
  vec3 V = normalize(cameraPosition - vW);

  // Horizontal brushing: long streaks that vary quickly up the face.
  float grain = seaNoise(vec2(vO.x * 6.0, vO.y * 1400.0)) * 0.6 + seaNoise(vec2(vO.x * 2.0, vO.y * 420.0 + 7.0)) * 0.4;
  float rough = 0.4 + 0.12 * grain;
  // The lowest metre is wet: a film of water makes it mirror-smooth.
  float wet = 1.0 - smoothstep(0.05, 0.15, vO.y + 0.05 * seaNoise(vO.xz * vec2(9.0, 30.0) + 3.0) + 0.02 * seaNoise(vec2(vO.x * 40.0, 1.0)));
  rough = mix(rough, 0.13, wet);
  vec3 N = normalize(vN + vec3(0.0, (grain - 0.5) * 0.035, 0.0));

  float nv = max(dot(N, V), 0.001);
  vec3 F0 = vec3(0.56, 0.565, 0.58);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - nv, 5.0);

  // A rough mirror sees a blur of its surroundings.
  vec3 R = reflect(-V, N);
  vec3 env = mix(surround(R), surround(normalize(R + N * 1.3)), rough);

  float a = rough * rough;
  vec3 moonDir = vec3(uMoon.x, uMoon.y * uFlip, uMoon.z);
  vec3 fillDir = normalize(vec3(-0.37, 0.56 * uFlip, 0.74));
  vec3 col = env * F;
  // Sides seen almost edge-on are thinner than a pixel, so whether a sample
  // hits them is a coin toss. Unbounded, their moonlight would burn single
  // pixels white and break the edge into dashes: fade it there, and cap it.
  vec3 rim = MOONLIGHT * 7.0 * highlight(N, V, moonDir, F, a, nv) * smoothstep(0.02, 0.3, nv);
  col += rim / (1.0 + max(rim.r, max(rim.g, rim.b)) / 0.45);
  col += vec3(0.75, 0.82, 1.0) * 0.06 * highlight(N, V, fillDir, F, a, nv);

  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Wave patches. One pass per cascade writes two textures:
//   0: displacement (x, height, z)
//   1: slope (dh/dx, dh/dz), sideways pinch (divergence), slope squared
// Mip-mapping the second one is what keeps the distance honest: the averaged
// slope is the normal a far pixel should use, and whatever the average lost
// (mean of squares minus square of mean) becomes roughness.
// ---------------------------------------------------------------------------

export const waveVertex = /* glsl */ `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const waveFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform vec4 uWave[${WAVES_PER_CASCADE}]; // kx, kz, amplitude, angular frequency
uniform float uPhase[${WAVES_PER_CASCADE}];
uniform float uTime;
uniform float uSize;
uniform float uChop;
layout(location = 0) out vec4 oDisp;
layout(location = 1) out vec4 oSlope;

void main() {
  vec2 x = vUv * uSize;
  vec3 d = vec3(0.0);
  vec2 s = vec2(0.0);
  float div = 0.0;
  for (int i = 0; i < ${WAVES_PER_CASCADE}; i++) {
    vec4 w = uWave[i];
    float kl = length(w.xy);
    float th = dot(w.xy, x) - w.w * uTime + uPhase[i];
    float c = cos(th);
    float sn = sin(th);
    d.y += w.z * c;
    d.xz -= uChop * (w.xy / kl) * w.z * sn;
    s -= w.xy * w.z * sn;
    div -= uChop * kl * w.z * c;
  }
  oDisp = vec4(d, 1.0);
  oSlope = vec4(s, div, dot(s, s));
}
`;

const WATER_COMMON = /* glsl */ `
uniform vec4 uPatch; // 1 / patch size, per cascade
uniform sampler2D tRipple;
uniform vec4 uRippleRect; // centre.xz, 1 / size
uniform float uRippleOn;
varying vec2 vP0;
varying vec3 vWorld;
`;

export const waterVertex = /* glsl */ `
uniform sampler2D tDisp0;
uniform sampler2D tDisp1;
uniform sampler2D tDisp2;
uniform float uTexels;
${WATER_COMMON}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 p = wp.xz;
  vP0 = p;

  // Spacing of the mesh at this distance; read each patch at the detail
  // the mesh can actually carry.
  float cell = length(position.xz) * 0.024 * uTexels;
  vec3 o = textureLod(tDisp0, p * uPatch.x, log2(max(cell * uPatch.x, 1.0))).xyz;
  o += textureLod(tDisp1, p * uPatch.y, log2(max(cell * uPatch.y, 1.0))).xyz;
  o += textureLod(tDisp2, p * uPatch.z, log2(max(cell * uPatch.z, 1.0))).xyz;

  vec2 ruv = (p - uRippleRect.xy) * uRippleRect.zw + 0.5;
  o.y += uRippleOn * texture2D(tRipple, ruv).r;

  wp.xyz += o;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const waterFragment = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform sampler2D tSlope0;
uniform sampler2D tSlope1;
uniform sampler2D tSlope2;
uniform sampler2D tSlope3;
uniform sampler2D tReflect;
uniform float uRippleTexel;
uniform vec4 uHull[2]; // centre.xz, half length, half thickness
uniform vec2 uHullYaw; // cos, sin
uniform float uHullWork[2];
${WATER_COMMON}
${NOISE}
${SKY}

float glint(vec2 q) {
  float n = seaNoise(q + vec2(uTime * 0.9, -uTime * 0.6));
  float m = seaNoise(q * 1.7 - vec2(uTime * 0.5, uTime * 1.1) + 31.0);
  return pow(n * m * 1.9, 3.0) * 7.5;
}

// Distance to a letter's footprint on the water.
float hullDistance(vec2 w, vec4 hull) {
  vec2 d = w - hull.xy;
  vec2 q = vec2(d.x * uHullYaw.x - d.y * uHullYaw.y, d.x * uHullYaw.y + d.y * uHullYaw.x);
  vec2 e = abs(q) - hull.zw;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
}

void main() {
  vec2 p = vP0;
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  float fp = max(length(dFdx(p)), length(dFdy(p)));

  // Slopes of the four patches. Their mip chains hand back both the slope
  // this pixel can resolve and the variance of everything it cannot.
  vec4 a0 = texture2D(tSlope0, p * uPatch.x);
  vec4 a1 = texture2D(tSlope1, p * uPatch.y);
  vec4 a2 = texture2D(tSlope2, p * uPatch.z);
  vec4 a3 = texture2D(tSlope3, p * uPatch.w);
  vec2 s = a0.xy + a1.xy + a2.xy + a3.xy;
  float div = a0.z + a1.z + a2.z;
  float var =
    max(a0.w - dot(a0.xy, a0.xy), 0.0) +
    max(a1.w - dot(a1.xy, a1.xy), 0.0) +
    max(a2.w - dot(a2.xy, a2.xy), 0.0) +
    max(a3.w - dot(a3.xy, a3.xy), 0.0);

  // Pinched crests are steeper than their height field alone says.
  s /= clamp(1.0 + 0.6 * div, 0.45, 1.6);

  // Rings left by the cursor and by the letters.
  vec2 ruv = (p - uRippleRect.xy) * uRippleRect.zw + 0.5;
  float e = uRippleTexel;
  float rx = texture2D(tRipple, ruv + vec2(e, 0.0)).r - texture2D(tRipple, ruv - vec2(e, 0.0)).r;
  float rz = texture2D(tRipple, ruv + vec2(0.0, e)).r - texture2D(tRipple, ruv - vec2(0.0, e)).r;
  float rfd = 1.0 - smoothstep(0.3, 1.2, fp * uRippleRect.z / e * 0.25);
  s += uRippleOn * rfd * vec2(rx, rz) * uRippleRect.z / (2.0 * e);

  vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
  // Ripples below a texel, plus the width of the moon itself.
  float v = var + 0.0007;

  // Fresnel. A rough patch never goes fully mirror-like at the horizon.
  float nv = max(max(dot(N, V), 0.0), 0.55 * sqrt(v));
  float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);

  // Mirror image of the sky; a rough surface looks a little higher up.
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + 0.004 + v * 1.4;
  R = normalize(R);
  vec3 refl = skyColor(R, 0.0);

  // Mirror image of the letters, bent by the surface.
  vec2 suv = gl_FragCoord.xy / uRes;
  float bend = 1.0 / (1.0 + dist * 0.012);
  vec4 obj = texture2D(tReflect, suv + N.xz * vec2(0.05, 0.16) * bend);
  refl = mix(refl, min(obj.rgb, vec3(0.5)), obj.a);

  // Moonlight. Facets tilted just right flash; the share of them in this
  // pixel is the Gaussian of slopes evaluated at the mirror slope.
  vec3 H = normalize(V + uMoon);
  vec2 hs = -H.xz / max(H.y, 0.05);
  vec2 dl = hs - s;
  float prob = exp(-dot(dl, dl) / v) / (3.14159 * v);
  float fh = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  float spec = fh * prob / (4.0 * pow(max(H.y, 0.05), 4.0) * max(V.y, 0.07));

  // Where the sparkle is unresolved it breaks into separate glints.
  float lv = log2(max(fp, 0.004) * 9.0);
  float lf = floor(lv);
  float gl = mix(glint(p / exp2(lf)), glint(p / exp2(lf + 1.0)), lv - lf);
  spec *= mix(1.0, gl, clamp(var * 140.0, 0.0, 0.65));
  vec3 moon = MOONLIGHT * 0.0075 * min(spec, 4000.0);

  // Light scattered back out of the water: cold green in the thin crests
  // that stand against the moon.
  vec3 deep = vec3(0.001, 0.0026, 0.0034);
  float back = pow(max(dot(V, -normalize(vec3(uMoon.x, 0.0, uMoon.z))), 0.0), 3.0);
  deep += vec3(0.16, 0.5, 0.52) * 0.011 * back * max(vWorld.y + 0.6, 0.0);

  // Troughs see less of the sky than crests do.
  float open = mix(0.7, 1.0, smoothstep(-1.6, 0.9, vWorld.y));
  vec3 col = mix(deep, refl * open, fres) + moon * (1.0 - obj.a);

  // Broken water where the crests pinch shut, lit grey by the moon.
  float churn = seaFbm(p * 0.7 + vec2(uTime * 0.1, 0.0)) * 0.6 + seaFbm(p * 4.1 - vec2(0.0, uTime * 0.25)) * 0.4;
  float fold = 1.0 - smoothstep(0.42, 0.84, 1.0 + div);
  float foam = fold * smoothstep(0.3, 0.55, churn + fold * 0.25);
  // Older foam drifts in streaks behind the big crests.
  float streak = seaFbm(p * vec2(0.9, 0.22) + vec2(uTime * 0.05, uTime * 0.02));
  foam = max(foam, 0.45 * smoothstep(-0.04, -0.3, a0.z) * smoothstep(0.5, 0.72, streak * 0.6 + churn * 0.5));
  foam *= 1.0 - smoothstep(0.6, 3.5, fp);

  // Water working against the steel: a collar of foam around each letter,
  // thickest where the hull is moving hardest against the sea.
  float h0 = hullDistance(vWorld.xz, uHull[0]);
  float h1 = hullDistance(vWorld.xz, uHull[1]);
  float hd = min(h0, h1);
  float work = h0 < h1 ? uHullWork[0] : uHullWork[1];
  float lace = seaFbm(vWorld.xz * 2.6 + vec2(uTime * 0.35, -uTime * 0.22)) * 0.65 + seaNoise(vWorld.xz * 11.0 - uTime * 0.6) * 0.35;
  float collar = pow(1.0 - smoothstep(0.0, 0.4 + 1.0 * work, hd), 1.6);
  foam = max(foam, collar * smoothstep(0.46, 0.7, lace + 0.3 * collar * work) * (0.3 + 0.6 * work));
  vec3 foamCol = MOONLIGHT * (0.03 + 0.11 * max(dot(N, uMoon), 0.0) + 0.035 * back);
  col = mix(col, foamCol, foam * 0.9);

  // Aerial haze towards the horizon.
  vec3 hz = skyColor(normalize(vec3(-V.x, 0.004, -V.z)), 0.0);
  col = mix(col, hz, 1.0 - exp(-dist * 0.00055));

  gl_FragColor = vec4(col, 1.0);
}
`;

export const simVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Height-field ripples: r = height now, g = height one step ago.
export const simFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tPrev;
uniform float uTexel;
uniform float uC2;
uniform vec4 uSeg[4]; // a.xy, b.xy in uv
uniform vec2 uDrop[4]; // radius in uv, strength in metres

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
  return length(p - a - ab * t);
}

void main() {
  vec4 s = texture2D(tPrev, vUv);
  float sum =
    texture2D(tPrev, vUv + vec2(uTexel, 0.0)).r +
    texture2D(tPrev, vUv - vec2(uTexel, 0.0)).r +
    texture2D(tPrev, vUv + vec2(0.0, uTexel)).r +
    texture2D(tPrev, vUv - vec2(0.0, uTexel)).r;
  float h = 2.0 * s.r - s.g + uC2 * (sum - 4.0 * s.r);
  h = mix(h, sum * 0.25, 0.004);
  h *= 0.9955;

  // A push moves the surface without giving it speed, so it is added to
  // both time levels.
  float push = 0.0;
  for (int i = 0; i < 4; i++) {
    float d = segDist(vUv, uSeg[i].xy, uSeg[i].zw) / max(uDrop[i].x, 1e-5);
    push += uDrop[i].y * exp(-d * d);
  }

  vec2 border = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.05, min(border.x, border.y));
  gl_FragColor = vec4((h + push) * edge, (s.r + push) * edge, 0.0, 1.0);
}
`;

// ---------------------------------------------------------------------------
// The camera: lens glare, tone curve, grain.
// ---------------------------------------------------------------------------

// Halve the image with a soft 13-tap kernel that does not flicker on glints.
export const bloomDownFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;

vec3 tap(vec2 o) {
  vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
  // On the first step, weigh down single very bright pixels (fireflies).
  return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.25) : c;
}

void main() {
  vec3 c = tap(vec2(0.0)) * 0.125;
  c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
  c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
  c += (tap(vec2(-2.0, -2.0)) + tap(vec2(2.0, -2.0)) + tap(vec2(-2.0, 2.0)) + tap(vec2(2.0, 2.0))) * 0.03125;
  gl_FragColor = vec4(c, 1.0);
}
`;

// Grow the blurred image back up, folding in the sharper level each step.
export const bloomUpFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 uTexel;

void main() {
  vec3 c = texture2D(tLow, vUv).rgb * 4.0;
  c += (texture2D(tLow, vUv + vec2(uTexel.x, 0.0)).rgb + texture2D(tLow, vUv - vec2(uTexel.x, 0.0)).rgb +
        texture2D(tLow, vUv + vec2(0.0, uTexel.y)).rgb + texture2D(tLow, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  c += texture2D(tLow, vUv + uTexel).rgb + texture2D(tLow, vUv - uTexel).rgb +
       texture2D(tLow, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tLow, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  c /= 16.0;
  gl_FragColor = vec4(mix(texture2D(tHigh, vUv).rgb, c, 0.62), 1.0);
}
`;

export const finalFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform float uTime;
uniform float uBloom;
${NOISE}

// ACES filmic curve (Stephen Hill's fit), as three.js applies it.
vec3 rrtOdt(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}

vec3 filmic(vec3 c) {
  const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = inM * (c / 0.6);
  c = rrtOdt(c);
  return clamp(outM * c, 0.0, 1.0);
}

void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  vec3 glare = texture2D(tBloom, vUv).rgb;
  c = mix(c, glare, uBloom);

  // The corners of a lens are a touch darker.
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.22 * dot(q, q);

  c = filmic(c);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));

  // Film grain; it also hides banding in the dark sky.
  float g = seaHash(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5;
  c += g * (2.2 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}
`;
