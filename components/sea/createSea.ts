import * as THREE from "three";
import {
  bloomDownFragment,
  bloomUpFragment,
  finalFragment,
  letterFragment,
  letterVertex,
  simFragment,
  simVertex,
  skyFragment,
  skyVertex,
  waterFragment,
  waterVertex,
  waveFragment,
  waveVertex,
} from "./shaders";
import { CASCADES, swellHeight } from "./waves";

export type SeaOptions = {
  /** Draw one still frame and never animate. */
  still: boolean;
  /** Called once the first frame is on screen. */
  onReady: () => void;
  /** Called if the GPU context is lost, so the poster can take over. */
  onLost: () => void;
};

export type SeaHandle = { dispose: () => void };

const LETTER_H = 9; // metres
const LETTER_Z = -34;
const RIPPLE_SIZE = 96; // metres covered by the ripple simulation
const SIM_STEP = 1 / 60;
const TIME_SCALE = 0.85;
// The sea always opens on the same moment, the one the posters were taken at,
// so the still image hands over to the live water without a jump.
const START_TIME = 11.5;
const CAM_H = 3.4; // eye height above the mean waterline, clear of the crests

/** Outlines for a grotesk J and L, one unit tall. */
function letterShapes() {
  const w = 0.185;

  const j = new THREE.Shape();
  const cx = 0.2;
  const cy = 0.3;
  const ro = 0.3;
  const ri = ro - w;
  j.moveTo(cx + ro, 1);
  j.lineTo(cx + ro, cy);
  j.absarc(cx, cy, ro, 0, Math.PI, true);
  j.lineTo(cx - ri, cy);
  j.absarc(cx, cy, ri, Math.PI, 0, false);
  j.lineTo(cx + ri, 1);
  j.closePath();

  const l = new THREE.Shape();
  l.moveTo(0, 0);
  l.lineTo(0.56, 0);
  l.lineTo(0.56, w);
  l.lineTo(w, w);
  l.lineTo(w, 1);
  l.lineTo(0, 1);
  l.closePath();

  return { j, l, jMin: cx - ro, jMax: cx + ro, lMax: 0.56 };
}

/** Fan of rings in front of the camera: dense nearby, sparse at the horizon. */
function waterGeometry(detail: "full" | "phone" | "low") {
  const growth = { full: 1.016, phone: 1.02, low: 1.03 }[detail];
  const sectors = { full: 330, phone: 260, low: 170 }[detail];
  const half = THREE.MathUtils.degToRad(60);
  const radii: number[] = [];
  for (let r = 1.5; r < 5200; r *= growth) radii.push(r);

  const pos = new Float32Array(radii.length * (sectors + 1) * 3);
  let p = 0;
  for (const r of radii) {
    for (let s = 0; s <= sectors; s++) {
      const a = -half + (2 * half * s) / sectors;
      pos[p++] = Math.sin(a) * r;
      pos[p++] = 0;
      pos[p++] = -Math.cos(a) * r;
    }
  }
  const row = sectors + 1;
  const idx = new Uint32Array((radii.length - 1) * sectors * 6);
  let q = 0;
  for (let i = 0; i < radii.length - 1; i++) {
    for (let s = 0; s < sectors; s++) {
      const a = i * row + s;
      const b = a + row;
      idx[q++] = a;
      idx[q++] = a + 1;
      idx[q++] = b;
      idx[q++] = a + 1;
      idx[q++] = b + 1;
      idx[q++] = b;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

type Floater = {
  body: THREE.Group;
  x: number; // rest position, relative to the pair
  halfW: number;
  // Extra motion from cursor waves, on top of the swell.
  heave: number;
  heaveV: number;
  roll: number;
  rollV: number;
  pitch: number;
  pitchV: number;
  lastY: number;
  // Where the hull actually is: it follows the water with the lag of
  // something that weighs tons, which is what makes the motion smooth.
  settled: boolean;
  y: number;
  yV: number;
  rz: number;
  rzV: number;
  rx: number;
  rxV: number;
};

export function createSea(canvas: HTMLCanvasElement, opts: SeaOptions): SeaHandle {
  const host = canvas.parentElement as HTMLElement;
  const hero = document.getElementById("top") ?? host;
  // Phones and tablets have small, dense screens and capable GPUs, so they get
  // their own budget. An old laptop has neither, and stays on the lightest one.
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const lowPower = !touch && (navigator.hardwareConcurrency ?? 8) <= 4;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // the scene is multisampled in its own target
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.NoToneMapping; // the final pass owns the tone curve
  renderer.setClearColor(0x050505, 1);
  renderer.autoClear = false;

  // The sea is computed in floating-point textures. Without them there is
  // no sea to draw, and the caller falls back to the poster.
  const floatTargets =
    renderer.extensions.has("EXT_color_buffer_float") ||
    renderer.extensions.has("EXT_color_buffer_half_float");
  if (!floatTargets) {
    renderer.dispose();
    throw new Error("Floating-point render targets are not supported");
  }

  // How many pixels to draw per CSS pixel. A phone packs three into the space
  // a monitor gives one, so it needs more to look sharp and can afford it on
  // a small screen; the pixel budget keeps tablets from drawing far more.
  const TOUCH_PIXELS = 1.6e6;
  const maxDpr = (w: number, h: number) => {
    if (touch) return THREE.MathUtils.clamp(Math.sqrt(TOUCH_PIXELS / (w * h)), 1.25, 2);
    return lowPower ? 1.25 : 1.5;
  };
  // Steps down for machines that cannot keep up. Touch screens start higher,
  // so they have one more step, back to where a weak phone runs smoothly.
  const QUALITY = touch ? [1, 0.75, 0.55, 0.4] : [1, 0.75, 0.55];
  let level = 0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 30000);

  // ----- Sky -----
  const moon = new THREE.Vector3();
  const skyUniforms = { uMoon: { value: moon }, uGlow: { value: 1 }, uCloudTime: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat);
  sky.scale.setScalar(10000);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // ----- Letters -----
  // Everything that should appear in the water's mirror image lives in
  // `world`, so that it can be flipped as one.
  const world = new THREE.Group();
  scene.add(world);

  const letterUniforms = {
    uMoon: { value: moon },
    uCloudTime: skyUniforms.uCloudTime,
    uFlip: { value: 1 },
  };
  const metal = new THREE.ShaderMaterial({
    vertexShader: letterVertex,
    fragmentShader: letterFragment,
    uniforms: letterUniforms,
  });

  const shapes = letterShapes();
  const extrude = {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 40,
  };
  const pair = new THREE.Group();
  world.add(pair);

  const gap = 0.15;
  const jW = shapes.jMax - shapes.jMin;
  const total = jW + gap + shapes.lMax;
  const floaters: Floater[] = [];
  const addLetter = (shape: THREE.Shape, minX: number, width: number, at: number) => {
    const geo = new THREE.ExtrudeGeometry(shape, extrude);
    // Centre on its own footprint; sit a little below the waterline.
    geo.translate(-minX - width / 2, -0.035, -extrude.depth / 2);
    const mesh = new THREE.Mesh(geo, metal);
    mesh.scale.setScalar(LETTER_H);
    const body = new THREE.Group();
    body.add(mesh);
    const x = (at + width / 2 - total / 2) * LETTER_H;
    body.position.set(x, 0, 0);
    pair.add(body);
    floaters.push({
      body,
      x,
      halfW: (width / 2) * LETTER_H,
      heave: 0,
      heaveV: 0,
      roll: 0,
      rollV: 0,
      pitch: 0,
      pitchV: 0,
      lastY: 0,
      settled: false,
      y: 0,
      yV: 0,
      rz: 0,
      rzV: 0,
      rx: 0,
      rxV: 0,
    });
  };
  addLetter(shapes.j, shapes.jMin, jW, 0);
  addLetter(shapes.l, 0, shapes.lMax, jW + gap);

  // ----- Ripple simulation -----
  const simRes = lowPower || touch ? 256 : 512;
  const makeSimTarget = () =>
    new THREE.WebGLRenderTarget(simRes, simRes, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
  let simA = makeSimTarget();
  let simB = makeSimTarget();
  const simUniforms = {
    tPrev: { value: simA.texture as THREE.Texture },
    uTexel: { value: 1 / simRes },
    // Rings travel at about 3 m/s whatever the grid resolution.
    uC2: { value: Math.pow((3 * SIM_STEP * simRes) / RIPPLE_SIZE, 2) },
    uSeg: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(-9, -9, -9, -9)) },
    uDrop: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(0.01, 0)) },
  };
  const simScene = new THREE.Scene();
  const simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const simQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: simVertex,
      fragmentShader: simFragment,
      uniforms: simUniforms,
      depthTest: false,
      depthWrite: false,
    })
  );
  simQuad.frustumCulled = false;
  simScene.add(simQuad);
  const rippleRect = new THREE.Vector4(0, LETTER_Z + 8, 1 / RIPPLE_SIZE, 1 / RIPPLE_SIZE);

  // ----- Mirror image of the letters -----
  const reflTarget = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  // ----- Wave patches: the sea itself, redrawn every frame -----
  const waveRes = 256;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const patches = CASCADES.map((cascade) => {
    const target = new THREE.WebGLRenderTarget(waveRes, waveRes, {
      count: 2,
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    for (const t of target.textures) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = maxAniso;
    }
    const phase = new Float32Array(cascade.waves.length);
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: waveVertex,
      fragmentShader: waveFragment,
      uniforms: {
        uWave: { value: cascade.waves.map((w) => new THREE.Vector4(w.kx, w.kz, w.a, 0)) },
        uPhase: { value: phase },
        uTime: { value: 0 },
        uSize: { value: cascade.size },
        uChop: { value: cascade.chop },
      },
      depthTest: false,
      depthWrite: false,
    });
    return { cascade, target, material, phase };
  });

  // One full-screen quad, reused for every image pass.
  const passScene = new THREE.Scene();
  const passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  passQuad.frustumCulled = false;
  passScene.add(passQuad);
  const pass = (material: THREE.Material, target: THREE.WebGLRenderTarget | null) => {
    passQuad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(passScene, simCam);
  };

  const TAU = Math.PI * 2;
  const drawWaves = (t: number) => {
    for (const patch of patches) {
      // Phases advance on the CPU in double precision, so the sea never
      // degrades however long the page stays open.
      const waves = patch.cascade.waves;
      for (let i = 0; i < waves.length; i++) {
        patch.phase[i] = (((waves[i].ph - waves[i].w * t) % TAU) + TAU) % TAU;
      }
      pass(patch.material, patch.target);
    }
  };

  // ----- The camera: an HDR frame, lens glare, then the tone curve -----
  const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const sceneTarget = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: lowPower ? 2 : 4 });
  const GLARE_STEPS = 5;
  const downs = Array.from({ length: GLARE_STEPS }, () => new THREE.WebGLRenderTarget(2, 2, { ...hdr, depthBuffer: false }));
  const ups = Array.from({ length: GLARE_STEPS - 1 }, () => new THREE.WebGLRenderTarget(2, 2, { ...hdr, depthBuffer: false }));
  const imagePass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: simVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const downMat = imagePass(bloomDownFragment, {
    tSrc: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uFirst: { value: 0 },
  });
  const upMat = imagePass(bloomUpFragment, {
    tLow: { value: null },
    tHigh: { value: null },
    uTexel: { value: new THREE.Vector2() },
  });
  const finalMat = imagePass(finalFragment, {
    tScene: { value: sceneTarget.texture },
    tBloom: { value: null },
    uTime: { value: 0 },
    uBloom: { value: 0.085 },
  });

  const develop = () => {
    let src: THREE.WebGLRenderTarget = sceneTarget;
    for (let i = 0; i < GLARE_STEPS; i++) {
      downMat.uniforms.tSrc.value = src.texture;
      downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
      pass(downMat, downs[i]);
      src = downs[i];
    }
    let low = downs[GLARE_STEPS - 1];
    for (let i = GLARE_STEPS - 2; i >= 0; i--) {
      upMat.uniforms.tLow.value = low.texture;
      upMat.uniforms.tHigh.value = downs[i].texture;
      upMat.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
      pass(upMat, ups[i]);
      low = ups[i];
    }
    finalMat.uniforms.tBloom.value = low.texture;
    finalMat.uniforms.uTime.value = time;
    pass(finalMat, null);
  };

  // ----- Water -----
  const waterUniforms = {
    uTime: { value: 0 },
    uCloudTime: skyUniforms.uCloudTime,
    uRes: { value: new THREE.Vector2(1, 1) },
    uMoon: { value: moon },
    uPatch: { value: new THREE.Vector4(...CASCADES.map((c) => 1 / c.size)) },
    uTexels: { value: waveRes },
    tDisp0: { value: patches[0].target.textures[0] },
    tDisp1: { value: patches[1].target.textures[0] },
    tDisp2: { value: patches[2].target.textures[0] },
    tSlope0: { value: patches[0].target.textures[1] },
    tSlope1: { value: patches[1].target.textures[1] },
    tSlope2: { value: patches[2].target.textures[1] },
    tSlope3: { value: patches[3].target.textures[1] },
    tRipple: { value: simA.texture as THREE.Texture },
    tReflect: { value: reflTarget.texture },
    uRippleRect: { value: rippleRect },
    uRippleTexel: { value: 1 / simRes },
    uRippleOn: { value: 1 },
    uHull: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uHullYaw: { value: new THREE.Vector2(1, 0) },
    uHullWork: { value: [0, 0] },
  };

  const water = new THREE.Mesh(
    waterGeometry(touch ? "phone" : lowPower ? "low" : "full"),
    new THREE.ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      uniforms: waterUniforms,
    })
  );
  water.frustumCulled = false;
  scene.add(water);

  // ----- Layout: where the camera and the letters sit for this shape of hero -----
  const lookAt = new THREE.Vector3();
  const camBase = new THREE.Vector3();
  let width = 0;
  let height = 0;

  const layout = () => {
    const rect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    const aspect = width / height;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const lettersW = total * LETTER_H;

    // Wide screens: letters right of centre, like the name is left of it.
    // Tall screens: letters centred and further away so that both fit.
    const wide = aspect > 1.05;
    const fit = wide ? 0.36 : 0.74;
    const d = Math.max(34, lettersW / (2 * tanHalf * aspect * fit));
    const halfW = d * tanHalf * aspect;
    const lettersX = wide ? halfW * 0.4 : 0;

    camBase.set(0, CAM_H, LETTER_Z + d);
    pair.position.set(lettersX, 0, LETTER_Z);
    lookAt.set(0, CAM_H + d * (wide ? 0.05 : -0.035), LETTER_Z);

    // Wide screens: the moon hangs over open water between the name and
    // the letters, and its path runs down the middle of the frame.
    // Tall screens: it sits low beside the L, clear of the menu.
    const mx = wide ? halfW * 0.07 : lettersW * 0.5;
    moon.set(mx, d * (wide ? 0.155 : 0.105), -d).normalize();

    rippleRect.x = lettersX * 0.5;
    rippleRect.y = LETTER_Z + 6;
    water.position.set(0, 0, camBase.z);

    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    applySize();
  };

  const applySize = () => {
    const limit = Math.min(renderer.capabilities.maxTextureSize, 8192);
    const dpr = Math.min(
      Math.min(window.devicePixelRatio || 1, maxDpr(width, height)) * QUALITY[level],
      limit / width,
      limit / height
    );
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
    waterUniforms.uRes.value.copy(buf);
    reflTarget.setSize(Math.max(2, Math.round(buf.x / 2)), Math.max(2, Math.round(buf.y / 2)));
    sceneTarget.setSize(buf.x, buf.y);
    let w = buf.x;
    let h = buf.y;
    for (let i = 0; i < GLARE_STEPS; i++) {
      w = Math.max(2, Math.round(w / 2));
      h = Math.max(2, Math.round(h / 2));
      downs[i].setSize(w, h);
      if (i < GLARE_STEPS - 1) ups[i].setSize(w, h);
    }
  };

  // ----- Input -----
  const pointer = new THREE.Vector2(0, 0); // -1..1, for the gentle camera drift
  const ray = new THREE.Raycaster();
  const seaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let lastHit: THREE.Vector3 | null = null;
  type Stroke = { ax: number; az: number; bx: number; bz: number; r: number; s: number };
  const strokes: Stroke[] = [];

  const toSea = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    if (nx < -1 || nx > 1 || ny < -1 || ny > 1) return null;
    pointer.set(nx, ny);
    ray.setFromCamera(pointer, camera);
    if (!ray.ray.intersectPlane(seaPlane, hit)) return null;
    if (hit.distanceTo(camera.position) > 160) return null;
    return hit;
  };

  const kick = (x: number, z: number, strength: number) => {
    for (const f of floaters) {
      const fx = pair.position.x + f.x;
      const dx = fx - x;
      const dz = pair.position.z - z;
      const d = Math.hypot(dx, dz);
      const reach = f.halfW + 7;
      if (d > reach) continue;
      const fall = (1 - d / reach) * strength;
      f.heaveV += fall * 0.9;
      f.rollV += fall * 0.16 * Math.sign(dx || 1);
      f.pitchV += fall * 0.1 * Math.sign(dz || 1);
    }
  };

  const stroke = (h: THREE.Vector3, from: THREE.Vector3 | null, strength: number) => {
    const dist = h.distanceTo(camera.position);
    const a = from ?? h;
    if (strokes.length > 8) strokes.shift();
    strokes.push({
      ax: a.x,
      az: a.z,
      bx: h.x,
      bz: h.z,
      r: 0.9 + dist * 0.02,
      s: strength,
    });
    kick(h.x, h.z, Math.abs(strength) * 1.1);
  };

  const onMove = (e: PointerEvent) => {
    const h = toSea(e.clientX, e.clientY);
    if (!h) {
      lastHit = null;
      return;
    }
    if (lastHit) {
      const moved = Math.min(lastHit.distanceTo(h), 6);
      if (moved > 0.02) stroke(h, lastHit, -0.05 - moved * 0.08);
      lastHit.copy(h);
    } else {
      lastHit = h.clone();
    }
  };
  const onDown = (e: PointerEvent) => {
    const h = toSea(e.clientX, e.clientY);
    if (h) stroke(h, null, -0.9);
  };
  const onLeave = () => {
    lastHit = null;
  };

  let scrollP = 0;
  const onScroll = () => {
    const rect = hero.getBoundingClientRect();
    scrollP = Math.min(Math.max(-rect.top / (rect.height * 0.75), 0), 1);
    if (opts.still && started) drawStill();
  };

  // ----- Frame -----
  let time = START_TIME;
  let simClock = 0;
  const tmp = new THREE.Vector3();

  // Critically damped follower: approaches its target without overshoot.
  const follow = (value: number, velocity: number, target: number, rate: number, dt: number) => {
    velocity += (rate * rate * (target - value) - 2 * rate * velocity) * dt;
    return [value + velocity * dt, velocity] as const;
  };

  const stepLetters = (dt: number) => {
    const yaw = -0.3 - scrollP * 0.45;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    let slot = 2;
    floaters.forEach((f, index) => {
      const x = pair.position.x + cosY * f.x;
      const z = pair.position.z - sinY * f.x;
      const span = f.halfW;
      const h = swellHeight(x, z, time);
      const hl = swellHeight(x - span, z, time);
      const hr = swellHeight(x + span, z, time);
      const dhx = (hr - hl) / (2 * span);
      const dhz = (swellHeight(x, z + 2, time) - swellHeight(x, z - 2, time)) / 4;

      // Damped springs carry whatever the cursor waves added.
      const step = (v: number, vel: number, k: number, c: number) => {
        vel += (-k * v - c * vel) * dt;
        return [v + vel * dt, vel] as const;
      };
      [f.heave, f.heaveV] = step(f.heave, f.heaveV, 5, 1.1);
      [f.roll, f.rollV] = step(f.roll, f.rollV, 3.2, 0.9);
      [f.pitch, f.pitchV] = step(f.pitch, f.pitchV, 3.2, 0.9);
      f.heave = THREE.MathUtils.clamp(f.heave, -0.6, 0.6);
      f.roll = THREE.MathUtils.clamp(f.roll, -0.12, 0.12);
      f.pitch = THREE.MathUtils.clamp(f.pitch, -0.1, 0.1);

      // Aim to ride on top of the water under the whole letter, so that a
      // crest does not swallow the foot of the L. A smooth maximum, because
      // a hard one would jerk each time the highest point changes side.
      const k = 2.5;
      const top = Math.log(Math.exp(k * h) + Math.exp(k * hl) + Math.exp(k * hr)) / k - Math.log(3) / k;
      const targetY = h + (top - h) * 0.8;
      const targetRz = Math.atan(dhx) * 0.6 + 0.012 * Math.sin(time * 0.31 + f.x);
      const targetRx = -Math.atan(dhz) * 0.7 + 0.01 * Math.sin(time * 0.27 + f.x * 2);
      if (!f.settled || dt === 0) {
        f.settled = true;
        f.y = targetY;
        f.rz = targetRz;
        f.rx = targetRx;
        f.yV = f.rzV = f.rxV = 0;
      } else {
        [f.y, f.yV] = follow(f.y, f.yV, targetY, 3.2, dt);
        [f.rz, f.rzV] = follow(f.rz, f.rzV, targetRz, 2.4, dt);
        [f.rx, f.rxV] = follow(f.rx, f.rxV, targetRx, 2.4, dt);
      }

      // Sit a little into the water rather than on it.
      const y = f.y + f.heave - 0.4;
      f.body.position.y = y;
      f.body.rotation.z = f.rz + f.roll;
      f.body.rotation.x = f.rx + f.pitch;

      // Where the hull meets the water, for the foam around it.
      waterUniforms.uHull.value[index].set(x, z, f.halfW, 0.1 * LETTER_H);

      // A letter that moves against the water sends out its own rings.
      const rel = dt > 0 ? (y - f.lastY) / dt - (h - swellHeight(x, z, time - dt)) / dt : 0;
      f.lastY = y;
      const u = (x - rippleRect.x) * rippleRect.z + 0.5;
      const v = (z - rippleRect.y) * rippleRect.w + 0.5;
      const reach = (f.halfW * 0.8) / RIPPLE_SIZE;
      simUniforms.uSeg.value[slot].set(u - reach * cosY, v + reach * sinY, u + reach * cosY, v - reach * sinY);
      simUniforms.uDrop.value[slot].set(
        1.1 / RIPPLE_SIZE,
        THREE.MathUtils.clamp(-rel * 0.012 + 0.0016 * Math.sin(time * 1.7 + f.x), -0.03, 0.03)
      );
      // How hard the water is working against the hull: drives the foam.
      waterUniforms.uHullWork.value[index] = THREE.MathUtils.clamp(Math.abs(rel) * 0.9, 0, 1);
      slot++;
    });
    waterUniforms.uHullYaw.value.set(cosY, sinY);
    pair.rotation.y = yaw;
  };

  const stepSim = () => {
    for (let i = 0; i < 2; i++) {
      const s = strokes.shift();
      if (s) {
        simUniforms.uSeg.value[i].set(
          (s.ax - rippleRect.x) * rippleRect.z + 0.5,
          (s.az - rippleRect.y) * rippleRect.w + 0.5,
          (s.bx - rippleRect.x) * rippleRect.z + 0.5,
          (s.bz - rippleRect.y) * rippleRect.w + 0.5
        );
        simUniforms.uDrop.value[i].set(s.r / RIPPLE_SIZE, s.s);
      } else {
        simUniforms.uDrop.value[i].set(0.01, 0);
      }
    }
    simUniforms.tPrev.value = simA.texture;
    renderer.setRenderTarget(simB);
    renderer.render(simScene, simCam);
    [simA, simB] = [simB, simA];
    waterUniforms.tRipple.value = simA.texture;
  };

  let camX = 0;
  let camY = 0;
  const draw = (dt: number) => {
    // Slightly slower than life: big water reads as bigger, and calmer.
    time += dt * TIME_SCALE;
    waterUniforms.uTime.value = time;
    skyUniforms.uCloudTime.value = time;
    drawWaves(time);

    // Camera sinks towards the surface on scroll and leans a little with the cursor.
    camX += (pointer.x * 0.5 - camX) * Math.min(1, dt * 1.5);
    camY += (pointer.y * 0.12 - camY) * Math.min(1, dt * 1.5);
    // The viewer rides the same swell, a little.
    const ride = 0.5 * swellHeight(camBase.x, camBase.z, time);
    camera.position.set(camBase.x + camX, camBase.y - scrollP * 0.6 + camY + ride, camBase.z);
    tmp.copy(lookAt);
    tmp.y -= scrollP * 1.4;
    camera.lookAt(tmp);
    // A slight roll with the slope of the sea under the viewer.
    camera.rotateZ(0.012 * (swellHeight(camBase.x + 4, camBase.z, time) - swellHeight(camBase.x - 4, camBase.z, time)));
    sky.position.copy(camera.position);

    stepLetters(dt);

    if (!opts.still) {
      simClock += dt;
      let n = 0;
      while (simClock >= SIM_STEP && n < 3) {
        stepSim();
        simClock -= SIM_STEP;
        n++;
      }
      if (n === 3) simClock = 0;
    }

    // Mirror pass: flip the letters and their lights through the waterline.
    water.visible = false;
    sky.visible = false;
    world.scale.y = -1;
    letterUniforms.uFlip.value = -1;
    renderer.setRenderTarget(reflTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    world.scale.y = 1;
    letterUniforms.uFlip.value = 1;
    water.visible = true;
    sky.visible = true;

    renderer.setRenderTarget(sceneTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);

    develop();
  };

  // ----- Loop, paused whenever the hero is off screen or the tab is hidden -----
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let lost = false;
  let ready = false;
  let slow = 0;
  let judged = 0;
  let elapsed = 0;
  let before = 0; // mean frame time that led to the last step down
  let settled = false;

  let frames = 0;
  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    const real = last ? now - last : 16;
    last = now;
    draw(dt);
    frames++;

    // The first frames upload geometry and textures and may hitch, so they
    // are drawn under the poster; the canvas is revealed once it runs clean.
    if (!ready && frames >= 4) {
      ready = true;
      opts.onReady();
    }

    // Trade resolution for smoothness on machines that cannot keep up.
    // Only after a settling period, and only on a sustained shortfall, since
    // changing resolution reallocates every buffer and is itself a hitch.
    if (!settled && frames > 150) {
      if (real > 26) slow++;
      elapsed += real;
      judged++;
      if (judged >= 120) {
        const mean = elapsed / judged;
        if (before && mean < 36 && mean > before * 0.92) {
          // Fewer pixels did not help: the browser itself holds the page at
          // 30 frames a second, as phones do to save battery. Take them back.
          level--;
          settled = true;
          applySize();
        } else if (slow > 80 && level < QUALITY.length - 1) {
          before = mean;
          level++;
          applySize();
          frames = 60; // settle again before judging the new size
        } else {
          before = 0;
        }
        slow = judged = elapsed = 0;
      }
    }
    schedule();
  };
  let started = false;
  let disposed = false;
  const schedule = () => {
    if (started && !lost && !raf && onScreen && !document.hidden && !opts.still) {
      raf = requestAnimationFrame(frame);
    }
  };
  const pause = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const drawStill = () => {
    time = START_TIME;
    draw(0);
    if (!ready) {
      ready = true;
      opts.onReady();
    }
  };

  const onResize = () => {
    // The observer also reports the size it starts with; nothing to do then.
    const rect = host.getBoundingClientRect();
    if (Math.round(rect.width) === width && Math.round(rect.height) === height) return;
    layout();
    if (opts.still && started) drawStill();
  };
  const onVisibility = () => {
    if (document.hidden) pause();
    else schedule();
  };
  const observer = new IntersectionObserver(
    (entries) => {
      onScreen = entries[0]?.isIntersecting ?? true;
      if (onScreen) schedule();
      else pause();
    },
    { rootMargin: "80px" }
  );
  const resizeObserver = new ResizeObserver(onResize);
  const onContextLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    pause();
    opts.onLost();
  };
  // Phones drop the context of a tab left in the background. three.js rebuilds
  // its state; the sea then comes back from under the poster as at first load.
  const onContextRestored = () => {
    lost = false;
    ready = false;
    frames = 0;
    if (!started) return;
    if (opts.still) drawStill();
    else schedule();
  };

  layout();
  onScroll();
  observer.observe(host);
  resizeObserver.observe(host);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  if (!opts.still) {
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }

  // Start-up, kept off the visitor's back in two steps. First every shader
  // is compiled in the background. Then each one is used once, a single
  // program per frame and still under the poster, because a GPU driver
  // finishes building a program only when it is first drawn with; spread
  // out like this no frame carries more than one of those builds.
  const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const only = (visible: THREE.Object3D) => {
    for (const o of [sky, world, water]) o.visible = o === visible;
    renderer.setRenderTarget(sceneTarget);
    renderer.clear();
    renderer.render(scene, camera);
    for (const o of [sky, world, water]) o.visible = true;
  };
  const warmUp = async () => {
    const offscreen = new THREE.Scene();
    for (const material of [downMat, upMat, simQuad.material as THREE.Material, ...patches.map((p) => p.material)]) {
      const mesh = new THREE.Mesh(passQuad.geometry, material);
      mesh.frustumCulled = false;
      offscreen.add(mesh);
    }
    const onscreen = new THREE.Scene();
    onscreen.add(new THREE.Mesh(passQuad.geometry, finalMat));
    try {
      renderer.setRenderTarget(sceneTarget);
      const jobs = [renderer.compileAsync(scene, camera), renderer.compileAsync(offscreen, simCam)];
      renderer.setRenderTarget(null);
      jobs.push(renderer.compileAsync(onscreen, simCam));
      await Promise.race([Promise.all(jobs), new Promise((resolve) => setTimeout(resolve, 5000))]);
    } catch {
      // Fall through: the shaders then compile on first use.
    }

    camera.position.copy(camBase);
    camera.lookAt(lookAt);
    sky.position.copy(camera.position);
    const firstUses: (() => void)[] = [
      ...patches.map((patch) => () => pass(patch.material, patch.target)),
      () => stepSim(),
      () => only(sky),
      () => only(world),
      () => only(water),
      () => {
        downMat.uniforms.tSrc.value = sceneTarget.texture;
        pass(downMat, downs[0]);
      },
      () => {
        upMat.uniforms.tLow.value = downs[1].texture;
        upMat.uniforms.tHigh.value = downs[0].texture;
        pass(upMat, ups[0]);
      },
      () => develop(),
    ];
    for (const use of firstUses) {
      await nextFrame();
      if (disposed) return;
      use();
    }
    await nextFrame();
    if (disposed) return;

    started = true;
    if (opts.still) drawStill();
    else schedule();
  };
  void warmUp();

  return {
    dispose() {
      disposed = true;
      pause();
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      simQuad.geometry.dispose();
      (simQuad.material as THREE.Material).dispose();
      simA.dispose();
      simB.dispose();
      passQuad.geometry.dispose();
      for (const patch of patches) {
        patch.target.dispose();
        patch.material.dispose();
      }
      sceneTarget.dispose();
      for (const t of [...downs, ...ups]) t.dispose();
      for (const m of [downMat, upMat, finalMat]) m.dispose();
      reflTarget.dispose();
      renderer.dispose();
    },
  };
}
