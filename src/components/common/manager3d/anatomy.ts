import * as THREE from 'three';
import { ManagerAppearanceConfig } from '../ManagerAvatarSvg';
import { adjustHex, mixHex, safeHex, TextureSet } from './textures';

export interface HeadSculptParams {
  faceShape: ManagerAppearanceConfig['faceShape'];
  headWidth: number;
  headHeight: number;
  jawSharpness: number;
  noseSize: number;
  browHeight: number;
  browAngle: number;
  hairVolume: number;
  beardLength: number;
}

export interface HeadBuildResult {
  headGroup: THREE.Group;
  blinkPivots: THREE.Group[];
  headHeightTop: number;
  eyeCenterY: number;
  sampleSurface: (u: number, v: number, outwardOffset?: number) => THREE.Vector3;
}

function gaussian(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function gaussian2(x: number, y: number, mx: number, my: number, sx: number, sy: number): number {
  const dx = (x - mx) / sx;
  const dy = (y - my) / sy;
  return Math.exp(-0.5 * (dx * dx + dy * dy));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates an organic sculpted human craniofacial vertex evaluator matching textures.ts UVs.
 * u = 0.5 -> +Z (front face center), v = 1 -> +Y (crown), v = 0 -> -Y (under chin/base).
 */
export function createHeadSampler(p: HeadSculptParams) {
  const shapeScale = (() => {
    switch (p.faceShape) {
      case 'round': return { x: 1.06, y: 0.96, z: 1.01, jawW: 0.96, chinW: 0.94, cheek: 1.05 };
      case 'square': return { x: 1.04, y: 0.98, z: 0.99, jawW: 1.18, chinW: 1.16, cheek: 1.03 };
      case 'diamond': return { x: 0.96, y: 1.04, z: 0.98, jawW: 0.78, chinW: 0.76, cheek: 1.14 };
      default: return { x: 0.99, y: 1.01, z: 1.0, jawW: 0.92, chinW: 0.88, cheek: 1.02 }; // oval
    }
  })();

  const rxBase = 0.104 * shapeScale.x * p.headWidth;
  const ryBase = 0.144 * shapeScale.y * p.headHeight;
  const rzBase = 0.122 * shapeScale.z;
  const sharp = Math.max(0, Math.min(1, p.jawSharpness));

  // Sample in UV space (u, v in [0, 1]) -> (x, y, z)
  const sample = (u: number, v: number, outwardOffset = 0): THREE.Vector3 => {
    const theta = (u - 0.5) * Math.PI * 2; // 0 = front (+Z)
    const phi = (1 - v) * Math.PI;         // 0 = top (+Y), PI = bottom (-Y)
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    // Distance from front centerline (0 at front, 1 at back)
    const frontFactor = smoothstep(-0.3, 0.9, cosT);
    const absU = Math.abs(u - 0.5); // 0 front, 0.25 side, 0.5 back
    const canvasY = 1 - v;          // matches textures.ts vertical coordinate

    // Base oval cranium
    let x = sinPhi * sinT * rxBase;
    let y = cosPhi * ryBase;
    let z = sinPhi * cosT * rzBase;

    // 1. Cranial vault & parietal fullness (wider upper-back skull, slightly flatter temples)
    const vault = gaussian(canvasY, 0.25, 0.16);
    x *= 1 + vault * 0.06;
    const occiput = gaussian(canvasY, 0.34, 0.18) * smoothstep(0.15, -0.85, cosT);
    z -= occiput * 0.022;

    // Flatten temples slightly for natural masculine brow/cheek contrast
    const temple = gaussian2(absU, canvasY, 0.14, 0.37, 0.065, 0.06);
    x *= 1 - temple * 0.09;

    // 2. Forehead slope & frontal plane flatness
    const forehead = gaussian2(absU, canvasY, 0.0, 0.33, 0.12, 0.09);
    z += forehead * 0.008;
    // Slight brow ridge (supraorbital arch)
    const browRidge = (
      gaussian2(absU, canvasY, 0.048, 0.415, 0.045, 0.020) +
      gaussian2(absU, canvasY, 0.0, 0.418, 0.028, 0.018) * 0.55
    );
    z += browRidge * 0.013;

    // 3. Recessed eye sockets (crucial so eyeballs sit INSIDE the skull, never protruding!)
    const socket = gaussian2(absU, canvasY, 0.055, 0.455, 0.036, 0.026);
    z -= socket * 0.022;

    // 4. Prominent zygomatic cheekbones
    const cheekbone = gaussian2(absU, canvasY, 0.105, 0.525, 0.050, 0.038);
    x += Math.sign(sinT) * cheekbone * 0.012 * shapeScale.cheek;
    z += cheekbone * 0.012 * shapeScale.cheek;

    // 5. Subtle buccal hollow beneath cheekbones
    const cheekHollow = gaussian2(absU, canvasY, 0.108, 0.625, 0.044, 0.048);
    x -= Math.sign(sinT) * cheekHollow * 0.007 * (0.65 + sharp * 0.55);
    z -= cheekHollow * 0.004;

    // 6. Jawline taper & mandible corner (gonion)
    const lowerMask = smoothstep(0.47, 0.78, canvasY);
    const jawCorner = gaussian2(absU, canvasY, 0.125, 0.665, 0.048, 0.060);
    x *= 1 - lowerMask * (0.20 + sharp * 0.10) * (1 / shapeScale.jawW);
    x += Math.sign(sinT) * jawCorner * (0.012 + (shapeScale.jawW - 1) * 0.018) * (0.7 + sharp * 0.45);
    z += jawCorner * 0.004;

    // 7. Chin (mentum) forward projection & clean underside flat
    const chinProj = gaussian2(absU, canvasY, 0.0, 0.725, 0.052, 0.042);
    z += chinProj * (0.024 + sharp * 0.008) * shapeScale.chinW;
    // Slight elongation at chin bottom
    const chinDrop = gaussian2(absU, canvasY, 0.0, 0.75, 0.075, 0.08);
    y -= chinDrop * 0.009;

    // Tuck sub-mandibular under-chin cleanly into neck
    const underChin = smoothstep(0.75, 0.94, canvasY);
    const backUnder = smoothstep(0.15, -0.75, cosT);
    z -= underChin * (0.028 + backUnder * 0.016);
    y += underChin * 0.024 * (1 - frontFactor * 0.45);

    // Flatten back lower neck transition smoothly
    const backHollow = gaussian2(0.5 - absU, canvasY, 0.0, 0.74, 0.16, 0.11);
    z += backHollow * 0.022;

    // 8. Soft upper/lower muzzle mound around lips so mouth wraps anatomically
    const muzzle = gaussian2(absU, canvasY, 0.0, 0.625, 0.065, 0.050);
    z += muzzle * 0.013;

    // Subtle bridge bump between eyes
    const nasion = gaussian2(absU, canvasY, 0.0, 0.465, 0.022, 0.022);
    z -= nasion * 0.005;

    if (outwardOffset !== 0) {
      const len = Math.hypot(x, y, z) || 1;
      x += (x / len) * outwardOffset;
      y += (y / len) * outwardOffset;
      z += (z / len) * outwardOffset;
    }

    return new THREE.Vector3(x, y, z);
  };

  return {
    sample,
    rxBase,
    ryBase,
    rzBase,
    shapeScale
  };
}

function buildSculptedHeadGeometry(
  sampler: ReturnType<typeof createHeadSampler>,
  uSeg = 72,
  vSeg = 54
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSeg; iv++) {
    const v = iv / vSeg;
    for (let iu = 0; iu <= uSeg; iu++) {
      const u = iu / uSeg;
      const pt = sampler.sample(u, v, 0);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = uSeg + 1;
  for (let iv = 0; iv < vSeg; iv++) {
    for (let iu = 0; iu < uSeg; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu + 1;
      const d = (iv + 1) * stride + iu;
      if (iv > 0) indices.push(a, b, c);
      if (iv < vSeg - 1) indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a tapered flat-almond hair lock following a 3D CatmullRom curve.
 * Looks like sculpted layered hair strands instead of cylindrical sausages or boxes!
 */
function createHairLock(
  curve: THREE.CatmullRomCurve3,
  baseWidth: number,
  baseThick: number,
  segs = 14,
  radial = 8,
  tipTaper = 0.16,
  rootTaper = 0.65
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const profile =
      t < 0.2
        ? rootTaper + (1 - rootTaper) * Math.sin((t / 0.2) * (Math.PI / 2))
        : 1 - (1 - tipTaper) * Math.pow((t - 0.2) / 0.8, 1.35);

    const w = baseWidth * profile;
    const h = baseThick * (0.45 + 0.55 * profile);

    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Slight central ridge for fuller sculptural hair highlight
      const ridge = 1 + 0.15 * Math.pow(Math.abs(sa), 2);
      const ox = (b.x * ca * w + n.x * sa * h * ridge);
      const oy = (b.y * ca * w + n.y * sa * h * ridge);
      const oz = (b.z * ca * w + n.z * sa * h * ridge);
      positions.push(p.x + ox, p.y + oy, p.z + oz);
      uvs.push(j / radial, t);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j + 1;
      const d = (i + 1) * stride + j;
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a head-hugging surface patch geometry (for scalp hair base and sculpted beards).
 */
function createHeadPatchGeometry(
  sampler: ReturnType<typeof createHeadSampler>,
  uRange: [number, number],
  vFn: (u: number) => [number, number], // returns [vMin, vMax]
  thicknessFn: (u: number, t: number) => number,
  uSeg = 42,
  vSeg = 20
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSeg; iv++) {
    const t = iv / vSeg;
    for (let iu = 0; iu <= uSeg; iu++) {
      const s = iu / uSeg;
      const u = uRange[0] + (uRange[1] - uRange[0]) * s;
      const [vMin, vMax] = vFn(u);
      const v = vMin + (vMax - vMin) * t;
      const wrappedU = ((u % 1) + 1) % 1;
      const off = thicknessFn(u, t);
      const pt = sampler.sample(wrappedU, Math.max(0.02, Math.min(0.985, v)), off);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(s * 2.5, t);
    }
  }

  const stride = uSeg + 1;
  for (let iv = 0; iv < vSeg; iv++) {
    for (let iu = 0; iu < uSeg; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu + 1;
      const d = (iv + 1) * stride + iu;
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic sculpted human nose (bridge + dorsum + tip + columella).
 */
function buildNoseMesh(
  noseScale: number,
  mat: THREE.Material,
  darkMat: THREE.Material,
  track: <T extends { dispose: () => void }>(o: T) => T
): THREE.Group {
  const g = new THREE.Group();

  // Lofted nose dorsum along Y from bridge (top) to base (bottom)
  const sections = [
    { y: 0.032, z: -0.010, w: 0.012, h: 0.008 },
    { y: 0.018, z: 0.002,  w: 0.011, h: 0.012 },
    { y: 0.003, z: 0.014,  w: 0.012, h: 0.016 },
    { y: -0.008, z: 0.023, w: 0.0155, h: 0.017 }, // rounded tip
    { y: -0.015, z: 0.020, w: 0.013, h: 0.013 },  // lower tip
    { y: -0.020, z: 0.005, w: 0.007, h: 0.006 }   // columella tuck
  ];

  const rSeg = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const v = i / (sections.length - 1);
    for (let j = 0; j <= rSeg; j++) {
      const a = (j / rSeg) * Math.PI * 2;
      const x = Math.cos(a) * sec.w * noseScale;
      const zOff = Math.sin(a) * sec.h * noseScale;
      // Flatten back side where nose merges cleanly into face
      const z = sec.z * noseScale + (zOff > 0 ? zOff : zOff * 0.45);
      positions.push(x, sec.y * noseScale, z);
      uvs.push(j / rSeg, v);
    }
  }
  const stride = rSeg + 1;
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j + 1;
      const d = (i + 1) * stride + j;
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  const noseGeo = track(new THREE.BufferGeometry());
  noseGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  noseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  noseGeo.setIndex(indices);
  noseGeo.computeVertexNormals();

  const bridgeMesh = new THREE.Mesh(noseGeo, mat);
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  g.add(bridgeMesh);

  // Nostril wings (alae) + subtle dark inner recesses
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(track(new THREE.SphereGeometry(0.0105 * noseScale, 14, 12)), mat);
    wing.scale.set(0.95, 0.78, 1.15);
    wing.position.set(s * 0.013 * noseScale, -0.013 * noseScale, 0.009 * noseScale);
    wing.rotation.z = -s * 0.25;
    wing.castShadow = true;
    g.add(wing);

    const hole = new THREE.Mesh(track(new THREE.SphereGeometry(0.0046 * noseScale, 10, 8)), darkMat);
    hole.scale.set(1.15, 0.48, 1.2);
    hole.position.set(s * 0.0095 * noseScale, -0.019 * noseScale, 0.012 * noseScale);
    hole.rotation.y = s * 0.25;
    g.add(hole);
  }

  return g;
}

/**
 * Sculpted anatomical ear with outer helix rim, inner concha shadow, and earlobe.
 */
function buildEarGroup(
  side: -1 | 1,
  skinMat: THREE.Material,
  innerMat: THREE.Material,
  track: <T extends { dispose: () => void }>(o: T) => T
): THREE.Group {
  const g = new THREE.Group();

  // Outer ear silhouette extruded with soft rounded bevel
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.028);
  shape.bezierCurveTo(0.016, -0.028, 0.020, -0.010, 0.022, 0.008);
  shape.bezierCurveTo(0.024, 0.028, 0.014, 0.037, -0.002, 0.034);
  shape.bezierCurveTo(-0.013, 0.031, -0.014, 0.012, -0.011, -0.006);
  shape.bezierCurveTo(-0.010, -0.020, -0.008, -0.028, 0, -0.028);

  const earGeo = track(new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0035,
    bevelSegments: 4,
    curveSegments: 16
  }));
  earGeo.center();
  const base = new THREE.Mesh(earGeo, skinMat);
  base.castShadow = true;
  g.add(base);

  // Curved outer helix rim
  const helixPts = [
    new THREE.Vector3(-0.006, 0.022, 0.005),
    new THREE.Vector3(0.004, 0.032, 0.006),
    new THREE.Vector3(0.016, 0.020, 0.006),
    new THREE.Vector3(0.016, 0.002, 0.006),
    new THREE.Vector3(0.012, -0.016, 0.005)
  ];
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helix = new THREE.Mesh(track(new THREE.TubeGeometry(helixCurve, 18, 0.0048, 8, false)), skinMat);
  g.add(helix);

  // Inner concha hollow (slightly darker warm shadow)
  const concha = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 12, 10)), innerMat);
  concha.scale.set(0.85, 1.35, 0.35);
  concha.position.set(0.002, 0.001, 0.006);
  g.add(concha);

  // Rotate to sit naturally against the temple, flared slightly out at rear
  g.rotation.y = side * (Math.PI / 2 - 0.34);
  if (side === -1) {
    g.scale.x = -1;
  }
  return g;
}

/**
 * Sculpted anatomical lips (cupid's bow upper lip + fuller lower lip + parting shadow).
 */
function buildMouthGroup(
  expression: ManagerAppearanceConfig['expression'],
  skinHex: string,
  track: <T extends { dispose: () => void }>(o: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const expr = expression || 'calm';
  const lipHex = mixHex(skinHex, '#9d4b4a', 0.48);
  const lowerLipHex = mixHex(skinHex, '#ab5755', 0.44);
  const lipMat = track(new THREE.MeshPhysicalMaterial({
    color: lipHex,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.55
  }));
  const lowerLipMat = track(new THREE.MeshPhysicalMaterial({
    color: lowerLipHex,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.28,
    clearcoatRoughness: 0.50
  }));
  const cavityMat = track(new THREE.MeshStandardMaterial({ color: '#2b1012', roughness: 0.9 }));

  const smileLift = expr === 'smile' ? 0.0075 : expr === 'smirk' ? 0.005 : expr === 'determined' ? -0.002 : 0.0015;
  const leftLift = expr === 'smirk' ? -0.001 : smileLift;
  const rightLift = smileLift;
  const w = expr === 'smile' ? 0.036 : 0.031;

  // Upper lip with soft cupid's bow
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-w, leftLift, -0.011),
    new THREE.Vector3(-w * 0.46, 0.0032, -0.001),
    new THREE.Vector3(-0.007, 0.0068, 0.0025),
    new THREE.Vector3(0, 0.0044, 0.0032), // cupid's dip
    new THREE.Vector3(0.007, 0.0068, 0.0025),
    new THREE.Vector3(w * 0.46, 0.0032, -0.001),
    new THREE.Vector3(w, rightLift, -0.011)
  ]);
  const upperGeo = track(createHairLock(upperCurve, 0.0042, 0.0044, 18, 10, 0.35, 0.35));
  g.add(new THREE.Mesh(upperGeo, lipMat));

  // Lower lip (fuller center, tapers at corners)
  const lowerY = expr === 'smile' ? -0.0105 : -0.0055;
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-w * 0.96, leftLift - 0.001, -0.010),
    new THREE.Vector3(-w * 0.48, lowerY - 0.001, -0.001),
    new THREE.Vector3(0, lowerY - 0.0018, 0.0028),
    new THREE.Vector3(w * 0.48, lowerY - 0.001, -0.001),
    new THREE.Vector3(w * 0.96, rightLift - 0.001, -0.010)
  ]);
  const lowerGeo = track(createHairLock(lowerCurve, 0.0062, 0.0058, 18, 10, 0.3, 0.3));
  g.add(new THREE.Mesh(lowerGeo, lowerLipMat));

  // Subtle dark lip parting line
  const lineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-w * 0.92, leftLift - 0.0005, -0.009),
    new THREE.Vector3(-w * 0.35, -0.0002, 0.0015),
    new THREE.Vector3(0, expr === 'smile' ? -0.0022 : -0.0008, 0.0022),
    new THREE.Vector3(w * 0.35, -0.0002, 0.0015),
    new THREE.Vector3(w * 0.92, rightLift - 0.0005, -0.009)
  ]);
  const lineMesh = new THREE.Mesh(track(new THREE.TubeGeometry(lineCurve, 16, 0.0018, 6, false)), cavityMat);
  g.add(lineMesh);

  if (expr === 'smile') {
    // Clean curved inner teeth arch (subtle ivory tone, never pure harsh #fff)
    const teethMat = track(new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: 0.25, metalness: 0.0 }));
    const teethCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.023, 0.0005, -0.004),
      new THREE.Vector3(-0.011, -0.0015, 0.001),
      new THREE.Vector3(0, -0.0020, 0.0022),
      new THREE.Vector3(0.011, -0.0015, 0.001),
      new THREE.Vector3(0.023, 0.0005, -0.004)
    ]);
    const teeth = new THREE.Mesh(track(createHairLock(teethCurve, 0.0048, 0.0022, 14, 8, 0.55, 0.55)), teethMat);
    g.add(teeth);
  }

  return g;
}

export function buildSculptedHead(
  app: ManagerAppearanceConfig,
  p: HeadSculptParams,
  skinSet: TextureSet,
  irisTex: THREE.CanvasTexture,
  hairSet: TextureSet,
  suitHex: string,
  accentHex: string,
  track: <T extends { dispose: () => void }>(o: T) => T
): HeadBuildResult {
  const headGroup = new THREE.Group();
  const blinkPivots: THREE.Group[] = [];

  const skinHex = safeHex(app.skinTone, '#e5ba96');
  const hairHex = safeHex(app.hairColor, '#1f2329');
  const eyeStyle = app.eyeStyle || 'standard';
  const browStyle = app.eyebrowStyle || 'natural';
  const beard = app.beard || 'none';
  const glassesStyle = app.glassesStyle ?? (app.glasses ? 'square' : 'none');
  const accessory = app.accessory || 'none';
  const hs = app.hairStyle || 'short';

  const sampler = createHeadSampler(p);

  // Materials
  const skinMat = track(new THREE.MeshPhysicalMaterial({
    map: skinSet.map,
    bumpMap: skinSet.bumpMap,
    bumpScale: 0.0009,
    roughnessMap: skinSet.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.25,
    sheenColor: new THREE.Color(mixHex(skinHex, '#e27b72', 0.45)),
    sheenRoughness: 0.72
  }));

  const skinDetailMat = track(new THREE.MeshPhysicalMaterial({
    color: mixHex(skinHex, '#c96f62', 0.14),
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.22,
    sheenColor: new THREE.Color(mixHex(skinHex, '#d46c64', 0.4)),
    sheenRoughness: 0.78
  }));

  const earInnerMat = track(new THREE.MeshStandardMaterial({
    color: adjustHex(skinHex, 0.66),
    roughness: 0.85
  }));

  const nostrilMat = track(new THREE.MeshStandardMaterial({
    color: '#21100d',
    roughness: 0.95
  }));

  const hairMat = track(new THREE.MeshPhysicalMaterial({
    map: hairSet.map,
    bumpMap: hairSet.bumpMap,
    bumpScale: 0.0032,
    roughnessMap: hairSet.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
    sheen: 0.42,
    sheenColor: new THREE.Color(adjustHex(hairHex, 1.6)),
    sheenRoughness: 0.45
  }));

  const beardMat = track(new THREE.MeshPhysicalMaterial({
    map: hairSet.map,
    color: adjustHex(hairHex, 0.94),
    bumpMap: hairSet.bumpMap,
    bumpScale: 0.0038,
    roughness: 0.84,
    metalness: 0.02
  }));

  const browMat = track(new THREE.MeshStandardMaterial({
    color: adjustHex(hairHex, 0.88),
    bumpMap: hairSet.bumpMap,
    bumpScale: 0.002,
    roughness: 0.74
  }));

  // --- Sculpted Craniofacial Head Mesh ---
  const headGeo = track(buildSculptedHeadGeometry(sampler, 72, 54));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // --- Exact Surface Anchors (aligned 1:1 with skin texture UV blobs!) ---
  const leftEyeAnchor = sampler.sample(0.445, 1 - 0.455, 0);
  const rightEyeAnchor = sampler.sample(0.555, 1 - 0.455, 0);
  const eyeCenterY = leftEyeAnchor.y;

  // --- Recessed Realistic Eyes + Glossy Cornea + Sculpted Eyelids + Lashes ---
  const eyeMat = track(new THREE.MeshStandardMaterial({
    map: irisTex,
    roughness: 0.16,
    metalness: 0.02
  }));
  const corneaMat = track(new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.18,
    depthWrite: false
  }));
  const lashMat = track(new THREE.MeshStandardMaterial({
    color: adjustHex(hairHex, 0.52),
    roughness: 0.65
  }));

  const eyeballR = 0.0175;
  for (const side of [-1, 1] as const) {
    const anchor = side === -1 ? leftEyeAnchor : rightEyeAnchor;
    const eyeSocketGroup = new THREE.Group();
    // Place eyeball center recessed slightly inside skull surface
    eyeSocketGroup.position.set(anchor.x * 0.99, anchor.y, anchor.z - 0.006);
    // Subtle natural outward yaw matching face curvature
    eyeSocketGroup.rotation.y = side * 0.08;

    const eyeball = new THREE.Mesh(track(new THREE.SphereGeometry(eyeballR, 28, 22)), eyeMat);
    // SphereGeometry texture center u=0.5 faces +X by default -> rotate -PI/2 around Y so iris faces +Z
    eyeball.rotation.y = -Math.PI / 2;
    eyeSocketGroup.add(eyeball);

    // Glossy corneal dome shell (razor-sharp studio catchlights!)
    const cornea = new THREE.Mesh(track(new THREE.SphereGeometry(eyeballR * 1.045, 22, 18)), corneaMat);
    eyeSocketGroup.add(cornea);

    // Upper sculpted eyelid arc + dark lash line (animated blink pivot!)
    const lidTilt = eyeStyle === 'focused' ? -side * 0.14 : eyeStyle === 'gentle' ? side * 0.10 : eyeStyle === 'narrow' ? -side * 0.06 : 0;
    const upperLidPivot = new THREE.Group();
    upperLidPivot.rotation.z = lidTilt;
    const upperOpenAngle = eyeStyle === 'narrow' ? 0.50 : eyeStyle === 'focused' ? 0.36 : 0.16;
    upperLidPivot.rotation.x = upperOpenAngle;
    upperLidPivot.userData.openBase = upperOpenAngle;
    blinkPivots.push(upperLidPivot);

    const upperLidGeo = track(new THREE.SphereGeometry(eyeballR * 1.09, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.50));
    const upperLid = new THREE.Mesh(upperLidGeo, skinDetailMat);
    upperLid.rotation.x = -Math.PI * 0.24;
    upperLidPivot.add(upperLid);

    // Crisp upper eyelash crescent curve
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.015, 0.002, 0.011),
      new THREE.Vector3(-0.005, 0.007, 0.018),
      new THREE.Vector3(0.006, 0.0065, 0.018),
      new THREE.Vector3(0.015, 0.001, 0.010)
    ]);
    const lash = new THREE.Mesh(track(new THREE.TubeGeometry(lashCurve, 14, 0.0014, 6, false)), lashMat);
    lash.position.set(0, 0.004, 0);
    upperLidPivot.add(lash);
    eyeSocketGroup.add(upperLidPivot);

    // Lower sculpted eyelid rim
    const lowerLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.015, -0.001, 0.011),
      new THREE.Vector3(-0.005, -0.0072, 0.0172),
      new THREE.Vector3(0.006, -0.0070, 0.0172),
      new THREE.Vector3(0.015, -0.001, 0.010)
    ]);
    const lowerLid = new THREE.Mesh(track(new THREE.TubeGeometry(lowerLidCurve, 14, 0.0026, 8, false)), skinDetailMat);
    lowerLid.rotation.z = lidTilt * 0.4;
    eyeSocketGroup.add(lowerLid);

    headGroup.add(eyeSocketGroup);
  }

  // --- Sculpted Eyebrows wrapping brow ridge ---
  const browThick = browStyle === 'soft' ? 0.0032 : browStyle === 'thick' ? 0.0072 : browStyle === 'sharp' ? 0.0046 : 0.0052;
  const browArch = browStyle === 'arched' ? 0.008 : browStyle === 'sharp' ? 0.005 : 0.003;
  for (const side of [-1, 1] as const) {
    const innerU = 0.5 + side * 0.021;
    const midU = 0.5 + side * 0.056;
    const outerU = 0.5 + side * 0.092;
    const baseCY = 0.412 - p.browHeight * 0.018;
    const angleShift = (browStyle === 'sharp' ? 0.012 : browStyle === 'arched' ? -0.004 : 0) + p.browAngle * 0.018;

    const p0 = sampler.sample(innerU, 1 - (baseCY + angleShift * 0.6), 0.0035);
    const p1 = sampler.sample(midU, 1 - (baseCY - browArch * 0.72), 0.0042);
    const p2 = sampler.sample(outerU, 1 - (baseCY - angleShift * 0.5 + 0.005), 0.0030);
    const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const bGeo = track(createHairLock(bCurve, browThick, browThick * 0.62, 14, 8, 0.25, 0.78));
    const bMesh = new THREE.Mesh(bGeo, browMat);
    bMesh.castShadow = true;
    headGroup.add(bMesh);
  }

  // --- Sculpted Nose seated cleanly on mid-face ---
  const noseAnchor = sampler.sample(0.5, 1 - 0.505, -0.002);
  const noseGroup = buildNoseMesh(p.noseSize, skinDetailMat, nostrilMat, track);
  noseGroup.position.set(0, noseAnchor.y, noseAnchor.z + 0.002);
  headGroup.add(noseGroup);

  // --- Sculpted Ears at temple height ---
  for (const side of [-1, 1] as const) {
    const earAnchor = sampler.sample(0.5 + side * 0.255, 1 - 0.495, -0.004);
    const ear = buildEarGroup(side, skinDetailMat, earInnerMat, track);
    ear.position.set(earAnchor.x * 1.01, earAnchor.y, earAnchor.z - 0.006);
    headGroup.add(ear);
  }

  // --- Sculpted Lips ---
  const mouthAnchor = sampler.sample(0.5, 1 - 0.622, 0.001);
  const mouth = buildMouthGroup(app.expression, skinHex, track);
  mouth.position.set(0, mouthAnchor.y, mouthAnchor.z + 0.002);
  headGroup.add(mouth);

  // --- Sculpted Facial Hair (sampled directly on head surface — ZERO floating gaps!) ---
  const bLen = Math.max(0.6, Math.min(1.5, p.beardLength));
  if (beard === 'full' || beard === 'chinstrap') {
    const isFull = beard === 'full';
    const beardGeo = track(createHeadPatchGeometry(
      sampler,
      [0.34, 0.66],
      (u) => {
        const d = Math.abs(u - 0.5) / 0.16; // 0 front, 1 sideburns
        if (isFull) {
          const top = 1 - (0.640 - Math.pow(d, 1.3) * 0.12);
          const bottom = 1 - (0.765 + (1 - d * 0.55) * 0.055 * bLen);
          return [bottom, top];
        } else {
          const top = 1 - (0.705 - Math.pow(d, 1.1) * 0.18);
          const bottom = 1 - (0.752 + (1 - d * 0.5) * 0.028 * bLen);
          return [bottom, top];
        }
      },
      (u, t) => {
        const d = Math.abs(u - 0.5) / 0.16;
        const edge = Math.sin(t * Math.PI);
        const sideFade = Math.max(0.15, 1 - Math.pow(d, 3.0) * 0.85);
        return (isFull ? 0.0095 * bLen : 0.0042 * bLen) * (0.3 + 0.7 * edge) * sideFade + 0.0012;
      },
      40,
      18
    ));
    const beardMesh = new THREE.Mesh(beardGeo, beardMat);
    beardMesh.castShadow = true;
    headGroup.add(beardMesh);
  }
  if (beard === 'goatee' || beard === 'full') {
    const goateeGeo = track(createHeadPatchGeometry(
      sampler,
      [0.445, 0.555],
      (u) => {
        const d = Math.abs(u - 0.5) / 0.055;
        return [1 - (0.775 + (1 - d * 0.5) * 0.028 * bLen), 1 - (0.648 + d * 0.012)];
      },
      (u, t) => {
        const edge = Math.sin(t * Math.PI);
        const sideFade = Math.max(0.2, 1 - Math.pow(Math.abs(u - 0.5) / 0.055, 2) * 0.8);
        return 0.0075 * bLen * (0.4 + 0.6 * edge) * sideFade + 0.0015;
      },
      20,
      12
    ));
    headGroup.add(new THREE.Mesh(goateeGeo, beardMat));
  }
  if (beard === 'mustache' || beard === 'goatee' || beard === 'full') {
    for (const side of [-1, 1] as const) {
      const m0 = sampler.sample(0.5 + side * 0.003, 1 - 0.588, 0.0045);
      const m1 = sampler.sample(0.5 + side * 0.032, 1 - 0.594, 0.0048);
      const m2 = sampler.sample(0.5 + side * 0.058, 1 - 0.616, 0.0032);
      const mCurve = new THREE.CatmullRomCurve3([m0, m1, m2]);
      const mGeo = track(createHairLock(mCurve, 0.0078 * Math.min(1.25, bLen), 0.0055 * Math.min(1.25, bLen), 12, 8, 0.28, 0.82));
      headGroup.add(new THREE.Mesh(mGeo, beardMat));
    }
  }

  // --- Sculpted Hair (All 10 styles using scalp shell + tapered curved hair locks!) ---
  const hv = Math.max(0.6, Math.min(1.5, p.hairVolume));
  const hairGroup = new THREE.Group();
  let hairTopOffset = 0;

  if (hs !== 'bald') {
    // 1. Seamless scalp hair-base shell wrapping cranium, temples, sideburns & nape
    const isFade = hs === 'sidefade' || hs === 'mohawk' || hs === 'buzz';
    const baseThick = hs === 'buzz' ? 0.0032 : isFade ? 0.0048 : 0.0095 * hv;

    const scalpGeo = track(createHeadPatchGeometry(
      sampler,
      [0.0, 1.0],
      (u) => {
        const dFront = Math.abs(u - 0.5); // 0 front, 0.25 ears, 0.5 back nape
        // Front hairline rises cleanly above forehead, curves down into temples & sideburns
        let frontCY = 0.245;
        if (dFront < 0.08) {
          frontCY = 0.252 - dFront * 0.14; // slight widow/natural curve
        } else if (dFront < 0.21) {
          // Recede smoothly at temples, drop into sideburns in front of ears
          frontCY = 0.240 + smoothstep(0.08, 0.14, dFront) * 0.075 + smoothstep(0.14, 0.21, dFront) * 0.22;
        } else if (dFront < 0.29) {
          // Tuck cleanly behind ears
          frontCY = 0.52 - Math.sin(((dFront - 0.21) / 0.08) * Math.PI) * 0.095;
        } else {
          // Taper cleanly down the back of the neck (nape)
          frontCY = 0.54 + smoothstep(0.29, 0.44, dFront) * 0.14;
        }
        if (hs === 'buzz') frontCY += 0.012;
        return [1 - frontCY, 0.992];
      },
      (u, t) => {
        const dFront = Math.abs(u - 0.5);
        const fadeFactor = isFade && dFront > 0.15 && dFront < 0.34 ? 0.45 : 1.0;
        const hairlineFade = smoothstep(0.0, 0.14, t);
        return baseThick * fadeFactor * (0.28 + 0.72 * hairlineFade);
      },
      64,
      26
    ));
    const scalpMesh = new THREE.Mesh(scalpGeo, hairMat);
    scalpMesh.castShadow = true;
    scalpMesh.receiveShadow = true;
    hairGroup.add(scalpMesh);

    const addLock = (pts: THREE.Vector3[], w: number, th: number, segs = 14) => {
      const geo = track(createHairLock(new THREE.CatmullRomCurve3(pts), w, th, segs, 8, 0.16, 0.72));
      const m = new THREE.Mesh(geo, hairMat);
      m.castShadow = true;
      m.receiveShadow = true;
      hairGroup.add(m);
    };

    const sP = (u: number, cy: number, off: number) => sampler.sample(((u % 1) + 1) % 1, 1 - cy, off);

    if (hs === 'short') {
      hairTopOffset = 0.024 * hv;
      // Layered forward-swept athletic crop locks
      for (let i = -5; i <= 5; i++) {
        const u = 0.5 + i * 0.024;
        const sideLift = (1 - Math.abs(i) / 6.5) * 0.018 * hv;
        addLock([
          sP(u + 0.008, 0.08, 0.010 * hv),
          sP(u + 0.004, 0.16, 0.018 * hv + sideLift * 0.6),
          sP(u, 0.25, 0.021 * hv + sideLift),
          sP(u - 0.012, 0.30, 0.007 * hv)
        ], 0.020 * hv, 0.012 * hv);
      }
      // Crown & back flow locks
      for (let i = -4; i <= 4; i++) {
        const u = 0.0 + i * 0.036;
        addLock([
          sP(0.5 + i * 0.03, 0.06, 0.012 * hv),
          sP(u, 0.18, 0.014 * hv),
          sP(u, 0.40, 0.012 * hv),
          sP(u, 0.56, 0.005 * hv)
        ], 0.026 * hv, 0.011 * hv);
      }
    } else if (hs === 'slicked') {
      hairTopOffset = 0.032 * hv;
      // Executive swept-back slick locks with clean volume rise at front
      for (let i = -5; i <= 5; i++) {
        const u = 0.5 + i * 0.023;
        const centerH = (1 - Math.abs(i) / 7) * 0.018 * hv;
        addLock([
          sP(u, 0.255, 0.011 * hv),
          sP(u, 0.195, 0.028 * hv + centerH),
          sP(u + i * 0.006, 0.08, 0.022 * hv + centerH * 0.6),
          sP(i * 0.032, 0.24, 0.014 * hv),
          sP(i * 0.034, 0.48, 0.008 * hv)
        ], 0.019 * hv, 0.013 * hv, 18);
      }
    } else if (hs === 'parted') {
      hairTopOffset = 0.028 * hv;
      // Crisp side-parted tailored wave (part at u=0.425, sweeping right!)
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const cy = 0.11 + t * 0.155;
        addLock([
          sP(0.425, cy, 0.010 * hv),
          sP(0.495, cy - 0.025, 0.027 * hv + (1 - t * 0.3) * 0.008),
          sP(0.585, cy + 0.012, 0.020 * hv),
          sP(0.660, cy + 0.085, 0.009 * hv)
        ], 0.020 * hv, 0.013 * hv, 16);
      }
      // Left neat combed side
      for (let i = 0; i < 5; i++) {
        const cy = 0.14 + i * 0.032;
        addLock([
          sP(0.425, cy, 0.009 * hv),
          sP(0.365, cy + 0.038, 0.015 * hv),
          sP(0.315, cy + 0.13, 0.008 * hv)
        ], 0.018 * hv, 0.010 * hv, 12);
      }
    } else if (hs === 'sidefade') {
      hairTopOffset = 0.034 * hv;
      // Sharp modern skin fade with textured elevated quiff on top
      for (let i = -4; i <= 4; i++) {
        const u = 0.5 + i * 0.020;
        const arch = (1 - Math.abs(i) / 5.5) * 0.020 * hv;
        addLock([
          sP(u, 0.08, 0.012 * hv),
          sP(u, 0.15, 0.028 * hv + arch * 0.7),
          sP(u + 0.014, 0.245, 0.032 * hv + arch),
          sP(u + 0.022, 0.295, 0.014 * hv)
        ], 0.016 * hv, 0.013 * hv);
      }
    } else if (hs === 'curly') {
      hairTopOffset = 0.042 * hv;
      // Natural cluster of 34 sculpted tight curved curls across crown & fringe
      for (let i = 0; i < 34; i++) {
        const ring = Math.floor(i / 8);
        const angle = (i * 2.39996); // golden angle distribution!
        const cy = 0.07 + ring * 0.048 + ((i % 3) * 0.012);
        const u = 0.5 + Math.cos(angle) * (0.04 + ring * 0.032);
        if (cy > 0.285 && Math.abs(u - 0.5) < 0.11) continue;
        const base = sP(u, cy, 0.009 * hv);
        const mid = sP(u + Math.cos(angle + 0.7) * 0.025, cy + 0.012, 0.032 * hv);
        const tip = sP(u + Math.cos(angle + 1.6) * 0.042, cy + 0.032, 0.022 * hv);
        addLock([base, mid, tip], 0.018 * hv, 0.016 * hv, 10);
      }
    } else if (hs === 'spiky') {
      hairTopOffset = 0.052 * hv;
      // Dynamic curved flicked spikes sweeping up & forward
      for (let row = 0; row < 3; row++) {
        const count = row === 0 ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const frac = (i - (count - 1) / 2) / 2.6;
          const u = 0.5 + frac * 0.075;
          const cy = 0.215 - row * 0.068;
          const root = sP(u, cy, 0.008 * hv);
          const mid = sP(u + frac * 0.015, cy - 0.012, 0.036 * hv);
          const tip = sP(u + frac * 0.028, cy + 0.015, (0.060 - row * 0.008) * hv);
          addLock([root, mid, tip], 0.017 * hv, 0.014 * hv, 10);
        }
      }
    } else if (hs === 'mohawk') {
      hairTopOffset = 0.056 * hv;
      // Sculpted central mohawk crest sweeping from forehead to back crown
      for (let i = 0; i < 8; i++) {
        const cy = 0.24 - i * 0.036;
        const crestH = (0.056 - Math.abs(i - 2.5) * 0.006) * hv;
        addLock([
          sP(0.5, cy, 0.008 * hv),
          sP(0.5, cy - 0.01, crestH * 0.72),
          sP(0.5, cy - 0.024, crestH)
        ], 0.022 * hv, 0.016 * hv, 10);
      }
    } else if (hs === 'long') {
      hairTopOffset = 0.028 * hv;
      // Swept top flowing cleanly into cascading shoulder-length side & rear locks
      for (let side of [-1, 1] as const) {
        for (let j = 0; j < 4; j++) {
          const uStart = 0.5 + side * (0.025 + j * 0.035);
          const pTop = sP(uStart, 0.08 + j * 0.025, 0.014 * hv);
          const pTemple = sP(0.5 + side * (0.16 + j * 0.04), 0.28 + j * 0.02, 0.016 * hv);
          const pCheek = sP(0.5 + side * (0.24 + j * 0.05), 0.52, 0.018 * hv);
          const pNeck = new THREE.Vector3(
            pCheek.x * 1.06,
            pCheek.y - 0.145 - j * 0.01,
            pCheek.z - 0.028 - j * 0.018
          );
          addLock([pTop, pTemple, pCheek, pNeck], 0.024 * hv, 0.013 * hv, 16);
        }
      }
      // Full back drape down to nape/upper collar
      for (let i = -4; i <= 4; i++) {
        const u = i * 0.042;
        const p0 = sP(u, 0.12, 0.014 * hv);
        const p1 = sP(u, 0.34, 0.020 * hv);
        const p2 = sP(u, 0.60, 0.022 * hv);
        const p3 = new THREE.Vector3(p2.x * 1.08, p2.y - 0.11, p2.z - 0.025);
        addLock([p0, p1, p2, p3], 0.027 * hv, 0.013 * hv, 16);
      }
    }
  }

  headGroup.add(hairGroup);

  // --- Sculpted Glasses / Sunglasses ---
  if (glassesStyle !== 'none') {
    const isSun = glassesStyle === 'sunglasses';
    const isRimless = glassesStyle === 'rimless';
    const frameHex = isRimless ? '#cbd5e1' : isSun ? '#111419' : '#1b1f26';
    const frameMat = track(new THREE.MeshStandardMaterial({
      color: frameHex,
      roughness: isRimless ? 0.18 : 0.30,
      metalness: isRimless ? 0.94 : 0.38
    }));
    const lensMat = track(new THREE.MeshPhysicalMaterial({
      color: isSun ? '#0f172a' : '#dbeafe',
      roughness: 0.06,
      metalness: isSun ? 0.45 : 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: isSun ? 0.88 : 0.22
    }));

    const gz = Math.max(leftEyeAnchor.z, rightEyeAnchor.z) + 0.032;
    const gxSpread = Math.abs(rightEyeAnchor.x);
    const frameR = 0.0030;

    for (const side of [-1, 1] as const) {
      const fx = side * gxSpread;
      const fy = eyeCenterY - 0.002;

      if (glassesStyle === 'round') {
        const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.0255, frameR * 0.95, 10, 32)), frameMat);
        rim.position.set(fx, fy, gz);
        rim.rotation.y = side * 0.06;
        headGroup.add(rim);
        const lens = new THREE.Mesh(track(new THREE.CircleGeometry(0.0245, 28)), lensMat);
        lens.position.set(fx, fy, gz);
        lens.rotation.y = side * 0.06;
        headGroup.add(lens);
      } else {
        const rw = 0.0285;
        const rh = isSun ? 0.022 : 0.019;
        const cornerPts = [
          new THREE.Vector3(-rw, rh * 0.55, 0),
          new THREE.Vector3(-rw * 0.65, rh, 0.001),
          new THREE.Vector3(rw * 0.65, rh, 0.001),
          new THREE.Vector3(rw, rh * 0.55, -0.001),
          new THREE.Vector3(rw * 0.90, -rh * 0.72, -0.001),
          new THREE.Vector3(0, -rh * 0.95, 0.001),
          new THREE.Vector3(-rw * 0.90, -rh * 0.72, 0)
        ];
        if (!isRimless) {
          const rimCurve = new THREE.CatmullRomCurve3(cornerPts, true);
          const rim = new THREE.Mesh(track(new THREE.TubeGeometry(rimCurve, 32, frameR, 8, true)), frameMat);
          rim.position.set(fx, fy, gz);
          rim.rotation.y = side * 0.06;
          headGroup.add(rim);
        } else {
          // Minimal sleek top brow bar on rimless
          const topBar = new THREE.Mesh(
            track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cornerPts.slice(0, 4)), 14, 0.0016, 6, false)),
            frameMat
          );
          topBar.position.set(fx, fy, gz);
          topBar.rotation.y = side * 0.06;
          headGroup.add(topBar);
        }
        const lensShape = new THREE.Shape();
        lensShape.moveTo(cornerPts[0].x, cornerPts[0].y);
        for (let i = 1; i < cornerPts.length; i++) lensShape.lineTo(cornerPts[i].x, cornerPts[i].y);
        lensShape.closePath();
        const lens = new THREE.Mesh(track(new THREE.ShapeGeometry(lensShape, 8)), lensMat);
        lens.position.set(fx, fy, gz);
        lens.rotation.y = side * 0.06;
        headGroup.add(lens);
      }

      // Curved temple arm tucking behind ear
      const earPt = sampler.sample(0.5 + side * 0.255, 1 - 0.435, 0.009);
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx + side * 0.028, fy + 0.008, gz - 0.002),
        new THREE.Vector3(earPt.x * 1.03, fy + 0.009, earPt.z + 0.025),
        new THREE.Vector3(earPt.x * 1.01, fy + 0.005, earPt.z - 0.015),
        new THREE.Vector3(earPt.x * 0.99, fy - 0.012, earPt.z - 0.032)
      ]);
      headGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(armCurve, 18, frameR * 0.72, 6, false)), frameMat));
    }

    // Curved nose bridge connecting rims
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-gxSpread + 0.025, eyeCenterY + 0.004, gz),
      new THREE.Vector3(0, eyeCenterY + 0.008, gz + 0.004),
      new THREE.Vector3(gxSpread - 0.025, eyeCenterY + 0.004, gz)
    ]);
    headGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(bridgeCurve, 12, frameR * 0.78, 6, false)), frameMat));
  }

  // --- Tactical Coach Earpiece ---
  if (accessory === 'earpiece') {
    const earAnchor = sampler.sample(0.5 + 0.255, 1 - 0.495, 0.004);
    const metalMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.75 }));
    const silverMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.9 }));
    const pod = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.007, 0.018, 6, 12)), metalMat);
    pod.position.set(earAnchor.x + 0.012, earAnchor.y + 0.002, earAnchor.z - 0.002);
    headGroup.add(pod);

    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(earAnchor.x + 0.013, earAnchor.y - 0.006, earAnchor.z + 0.006),
      new THREE.Vector3(earAnchor.x * 0.98, earAnchor.y - 0.032, mouthAnchor.z * 0.55),
      new THREE.Vector3(0.044, mouthAnchor.y - 0.008, mouthAnchor.z + 0.014)
    ]);
    headGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(boomCurve, 18, 0.0022, 6, false)), metalMat));
    const micTip = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.0038, 0.007, 6, 8)), silverMat);
    micTip.rotation.z = Math.PI / 2;
    micTip.position.set(0.040, mouthAnchor.y - 0.008, mouthAnchor.z + 0.015);
    headGroup.add(micTip);
  }

  // --- Structured Curved Coach Cap ---
  if (accessory === 'cap') {
    hairTopOffset = Math.max(hairTopOffset, 0.038);
    const capHex = adjustHex(suitHex, 0.95);
    const capMat = track(new THREE.MeshPhysicalMaterial({
      color: capHex,
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.3,
      sheenRoughness: 0.8
    }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55, metalness: 0.1 }));

    const domeGeo = track(createHeadPatchGeometry(
      sampler,
      [0.0, 1.0],
      () => [1 - 0.335, 0.996],
      (_, t) => 0.018 * (0.65 + 0.35 * Math.sin(t * Math.PI * 0.85)) + 0.004,
      48,
      20
    ));
    const dome = new THREE.Mesh(domeGeo, capMat);
    dome.castShadow = true;
    headGroup.add(dome);

    // Top cap button
    const crown = sampler.sample(0.5, 0.99, 0.022);
    const btn = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 12, 8)), trimMat);
    btn.scale.set(1, 0.55, 1);
    btn.position.copy(crown);
    headGroup.add(btn);

    // Curved bent visor bill
    const visorGeo = track(new THREE.PlaneGeometry(0.185, 0.11, 20, 8));
    const vPos = visorGeo.attributes.position;
    for (let i = 0; i < vPos.count; i++) {
      const x = vPos.getX(i);
      const y = vPos.getY(i);
      const frontT = (y + 0.055) / 0.11; // 0 attached to brow, 1 front tip
      const arch = -x * x * 3.8; // realistic curved bill
      const taper = 1 - frontT * 0.18;
      vPos.setXYZ(i, x * taper, frontT * -0.016 + arch, frontT * 0.115);
    }
    visorGeo.computeVertexNormals();
    const visorAnchor = sampler.sample(0.5, 1 - 0.325, 0.018);
    const visorMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(capHex, 0.85), roughness: 0.72, side: THREE.DoubleSide }));
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, visorAnchor.y, visorAnchor.z - 0.006);
    visor.castShadow = true;
    headGroup.add(visor);
  }

  return {
    headGroup,
    blinkPivots,
    headHeightTop: sampler.ryBase + hairTopOffset,
    eyeCenterY,
    sampleSurface: sampler.sample
  };
}
