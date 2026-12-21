// GLSL for the hero sea. Wave parameters are baked in as constants so the
// CPU (floating letters) and the GPU (water surface) agree on the same sea.

export type Wave = {
  dx: number;
  dz: number;
  k: number; // wavenumber, 2π / wavelength
  a: number; // amplitude in metres
  w: number; // angular frequency
  q: number; // Gerstner steepness
  len: number; // wavelength in metres
};

const G = 9.81;
const TAU = Math.PI * 2;

// Long swells. They move the geometry and the floating letters.
// [wavelength m, amplitude m, heading rad (0 = towards the viewer)]
const SWELL: [number, number, number][] = [
  [41, 0.3, 0.32],
  [26, 0.19, -0.58],
  [16, 0.11, 0.86],
  [9.4, 0.062, -1.02],
  [5.7, 0.036, 0.21],
  [3.4, 0.02, 1.37],
];

export const SWELLS: Wave[] = SWELL.map(([len, a, ang]) => {
  const k = TAU / len;
  return {
    dx: Math.sin(ang),
    dz: Math.cos(ang),
    k,
    a,
    w: Math.sqrt(G * k),
    q: 0.62 / (k * a * SWELL.length),
    len,
  };
});

// Short wind ripples. Normals only. Constant slope per octave, so together
// they add up to the slope variance of a sea under a light breeze.
const DETAIL_COUNT = 16;
export const DETAILS: Wave[] = Array.from({ length: DETAIL_COUNT }, (_, i) => {
  const len = 2.3 * Math.pow(0.79, i);
  const k = TAU / len;
  const ang = -0.2 + 2.7 * (((i * 0.61803398875 + 0.37) % 1) - 0.5);
  return {
    dx: Math.sin(ang),
    dz: Math.cos(ang),
    k,
    a: 0.047 / k,
    w: Math.sqrt(G * k) * (0.9 + 0.25 * ((i * 0.37) % 1)),
    q: 0,
    len,
  };
});

/** Height of the swell at a world position. Used to float the letters. */
export function swellHeight(x: number, z: number, t: number): number {
  let h = 0;
  for (const s of SWELLS) {
    h += s.a * Math.sin(s.k * (s.dx * x + s.dz * z) - s.w * t);
  }
  return h;
}

const f = (n: number) => {
  const s = n.toPrecision(7);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

const swellArgs = (s: Wave) =>
  `vec2(${f(s.dx)}, ${f(s.dz)}), ${f(s.k)}, ${f(s.a)}, ${f(s.w)}, ${f(s.q)}, ${f(s.len)}`;

const SKY = /* glsl */ `
uniform vec3 uMoon;

vec3 skyColor(vec3 d, float disc) {
  float h = max(d.y, 0.0);
  float md = max(dot(d, uMoon), 0.0);
  vec3 amber = vec3(1.0, 0.56, 0.24);

  // Night sky: almost black overhead, a breath of haze on the horizon.
  vec3 c = mix(vec3(0.011, 0.0118, 0.0135), vec3(0.0011, 0.0012, 0.0015), pow(h, 0.36));

  // Warm haze around the low moon.
  float haze = exp(-h * 9.0);
  c += amber * (0.006 * pow(md, 5.0) + 0.045 * pow(md, 70.0) + 0.4 * pow(md, 2500.0));
  c += amber * 0.03 * haze * pow(md, 14.0);

  // The moon itself, dimmed and reddened by the haze it sits in.
  float mdot = dot(d, uMoon);
  float edge = smoothstep(0.999915, 0.999952, mdot);
  float limb = 0.55 + 0.45 * smoothstep(0.99992, 0.99999, mdot);
  c += disc * edge * limb * vec3(1.0, 0.4, 0.115) * 1.05;
  return c;
}
`;

const DITHER = /* glsl */ `
float seaHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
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
${SKY}
${DITHER}
void main() {
  vec3 d = normalize(vDir);
  vec3 c = skyColor(d, 1.0) * uGlow;
  // Below the horizon the sphere is only seen by the environment map.
  if (d.y < 0.0) c = skyColor(vec3(d.x, -d.y, d.z), 0.0) * mix(1.0, 0.25, smoothstep(0.0, -0.25, d.y)) * uGlow;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (seaHash(gl_FragCoord.xy) - 0.5) / 255.0;
}
`;

export const waterVertex = /* glsl */ `
uniform float uTime;
uniform sampler2D tRipple;
uniform vec4 uRippleRect; // centre.xz, 1 / size
uniform float uRippleOn;
varying vec2 vP0;
varying vec3 vWorld;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 p = wp.xz;
  vP0 = p;

  // Spacing of the mesh at this distance. Waves shorter than a few cells
  // are left to the fragment shader.
  float cell = length(position.xz) * 0.03;
  vec3 o = vec3(0.0);
  #define SW(D, K, A, O, Q, LEN) { float th = K * dot(D, p) - O * uTime; float fd = smoothstep(2.0, 5.0, LEN / cell); o.xz += fd * Q * A * D * cos(th); o.y += fd * A * sin(th); }
${SWELLS.map((s) => `  SW(${swellArgs(s)})`).join("\n")}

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
uniform sampler2D tRipple;
uniform sampler2D tReflect;
uniform vec4 uRippleRect;
uniform float uRippleTexel;
uniform float uRippleOn;
varying vec2 vP0;
varying vec3 vWorld;
${SKY}
${DITHER}

void main() {
  vec2 p = vP0;
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;

  // Size of this pixel on the water. A wave that no longer fits in it
  // stops bending the normal and widens the highlight instead.
  float fp = max(length(dFdx(p)), length(dFdy(p)));
  vec3 n = vec3(0.0, 1.0, 0.0);
  float lost = 0.0;

  #define SWN(D, K, A, O, Q, LEN) { float th = K * dot(D, p) - O * uTime; float fd = 1.0 - smoothstep(0.2, 0.7, fp / LEN); float ka = K * A; n.xz -= fd * D * ka * cos(th); n.y -= fd * Q * ka * sin(th); lost += 0.5 * ka * ka * (1.0 - fd * fd); }
${SWELLS.map((s) => `  SWN(${swellArgs(s)})`).join("\n")}

  // Wind ripples, slightly bent so that they never line up into a grid.
  vec2 pw = p + 0.55 * vec2(sin(p.y * 0.21 + uTime * 0.11), cos(p.x * 0.17 - uTime * 0.09));
  #define DN(D, K, A, O, LEN) { float th = K * dot(D, pw) - O * uTime; float fd = 1.0 - smoothstep(0.2, 0.7, fp / LEN); float ka = K * A; n.xz -= fd * D * ka * cos(th); lost += 0.5 * ka * ka * (1.0 - fd * fd); }
${DETAILS.map((s) => `  DN(vec2(${f(s.dx)}, ${f(s.dz)}), ${f(s.k)}, ${f(s.a)}, ${f(s.w)}, ${f(s.len)})`).join("\n")}

  // Rings left by the cursor and by the letters.
  vec2 ruv = (p - uRippleRect.xy) * uRippleRect.zw + 0.5;
  float e = uRippleTexel;
  float rx = texture2D(tRipple, ruv + vec2(e, 0.0)).r - texture2D(tRipple, ruv - vec2(e, 0.0)).r;
  float rz = texture2D(tRipple, ruv + vec2(0.0, e)).r - texture2D(tRipple, ruv - vec2(0.0, e)).r;
  float rfd = 1.0 - smoothstep(0.3, 1.2, fp * uRippleRect.z / e * 0.25);
  n.xz -= uRippleOn * rfd * vec2(rx, rz) * uRippleRect.z / (2.0 * e);

  vec3 N = normalize(n);
  float nv = max(dot(N, V), 0.0);

  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + 0.002;
  R = normalize(R);

  // Fresnel, softened in the distance where a pixel averages many facets.
  float rough = clamp(lost * 14.0, 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  fres = mix(fres, 0.02 + 0.98 * pow(1.0 - max(V.y, 0.0), 4.2), rough * 0.75);

  // Mirror image of the sky.
  vec3 refl = skyColor(R, 0.0);

  // Mirror image of the letters, bent by the surface.
  vec2 suv = gl_FragCoord.xy / uRes;
  float bend = 1.0 / (1.0 + dist * 0.012);
  vec4 obj = texture2D(tReflect, suv + N.xz * vec2(0.05, 0.16) * bend);
  refl = mix(refl, obj.rgb, obj.a);

  // Moonlight on the water. The lobe widens with everything the pixel
  // could not resolve, which is what draws the long glitter path.
  float rl = max(dot(R, uMoon), 0.0);
  float var = 0.00016 + 2.6 * lost;
  float lobe = exp(-(1.0 - rl) * 2.0 / var) / (6.2832 * var);
  vec3 moon = vec3(1.0, 0.54, 0.22) * 0.13 * lobe;

  // Light scattered back out of the water itself.
  vec3 deep = vec3(0.0009, 0.0022, 0.0029);
  float back = pow(max(dot(V, -normalize(vec3(uMoon.x, 0.0, uMoon.z))), 0.0), 3.0);
  deep += vec3(0.9, 0.5, 0.2) * 0.012 * back * max(vWorld.y + 0.25, 0.0);

  vec3 col = mix(deep, refl + moon * (1.0 - obj.a), fres);

  // Aerial haze towards the horizon.
  vec3 hz = skyColor(normalize(vec3(-V.x, 0.004, -V.z)), 0.0);
  col = mix(col, hz, 1.0 - exp(-dist * 0.00055));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (seaHash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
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
