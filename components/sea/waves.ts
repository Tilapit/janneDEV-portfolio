// The sea state. The surface is the sum of a few hundred wave trains taken
// from a wind-sea spectrum and grouped into four tiling patches ("cascades"),
// from the long swell down to centimetre ripples. Every wave vector fits a
// whole number of times into its patch, so each patch tiles without a seam.
// The GPU draws the patches; the CPU reads the largest one to float the
// letters on exactly the same water.

export type WaveTrain = {
  kx: number; // wave vector, rad / m
  kz: number;
  a: number; // amplitude, m
  w: number; // angular frequency, rad / s
  ph: number; // phase, rad
};

export type Cascade = {
  size: number; // patch edge, m
  chop: number; // how far crests are pinched sideways (Gerstner)
  waves: WaveTrain[];
};

const G = 9.81;
const TAU = Math.PI * 2;
/** Heading the wind sea runs towards; 0 is straight at the viewer. */
const WIND = 0.32;

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type CascadeSpec = {
  size: number;
  nMin: number; // shortest and longest wave, in wavelengths per patch
  nMax: number;
  spread: number; // directional spread, rad
  power: number; // amplitude ∝ wavelength ^ power
  height?: number; // target rms elevation, m
  slope?: number; // target mean square slope
  chop: number;
};

function buildCascade(spec: CascadeSpec, count: number, rnd: () => number): Cascade {
  const seen = new Set<string>();
  const waves: WaveTrain[] = [];
  let guard = 0;
  while (waves.length < count && guard++ < count * 60) {
    const mag = spec.nMin * Math.pow(spec.nMax / spec.nMin, rnd());
    // Two uniform draws make a soft bell around the wind heading.
    const ang = WIND + spec.spread * (rnd() + rnd() - 1) * 1.3;
    const n = Math.round(mag * Math.sin(ang));
    const m = Math.round(mag * Math.cos(ang));
    const key = `${n},${m}`;
    if ((n === 0 && m === 0) || seen.has(key)) continue;
    seen.add(key);
    const kx = (TAU * n) / spec.size;
    const kz = (TAU * m) / spec.size;
    const k = Math.hypot(kx, kz);
    waves.push({
      kx,
      kz,
      a: Math.pow(TAU / k, spec.power),
      w: Math.sqrt(G * k),
      ph: rnd() * TAU,
    });
  }

  // Scale the whole patch to the sea state asked for.
  let height = 0;
  let slope = 0;
  for (const w of waves) {
    height += (w.a * w.a) / 2;
    slope += ((w.kx * w.kx + w.kz * w.kz) * w.a * w.a) / 2;
  }
  const scale =
    spec.height !== undefined
      ? spec.height / Math.sqrt(height)
      : Math.sqrt((spec.slope ?? 0.008) / slope);
  for (const w of waves) w.a *= scale;

  return { size: spec.size, chop: spec.chop, waves };
}

/** Number of wave trains per cascade. Fixed, because it sizes shader arrays. */
export const WAVES_PER_CASCADE = 48;

const SPECS: CascadeSpec[] = [
  // Wind sea: steep, short-crested waves 12 to 48 m long, about two and a
  // half metres from trough to crest. Steep enough that the crests break.
  { size: 240, nMin: 5, nMax: 20, spread: 0.55, power: 1.2, height: 0.62, chop: 0.9 },
  // Chop: 3 to 12 m.
  { size: 37, nMin: 3, nMax: 12, spread: 0.8, power: 1.1, slope: 0.02, chop: 0.85 },
  // Wavelets: 0.6 to 3.6 m.
  { size: 7.3, nMin: 2, nMax: 12, spread: 1.1, power: 1, slope: 0.014, chop: 0.6 },
  // Capillary ripples: 13 to 65 cm. These make the glitter.
  { size: 1.31, nMin: 2, nMax: 10, spread: 1.5, power: 1, slope: 0.012, chop: 0 },
];

export const CASCADES: Cascade[] = (() => {
  const rnd = mulberry32(20261221);
  return SPECS.map((s) => buildCascade(s, WAVES_PER_CASCADE, rnd));
})();

/** Height of the long waves at a point. Used to float the letters and the viewer. */
export function swellHeight(x: number, z: number, t: number): number {
  let h = 0;
  for (const w of CASCADES[0].waves) {
    h += w.a * Math.cos(w.kx * x + w.kz * z - w.w * t + w.ph);
  }
  return h;
}
