import * as THREE from 'three';
import { ManagerAppearanceConfig } from '../ManagerAvatarSvg';
import { adjustHex, mixHex, TextureSet } from './textures';

export interface LoftRing {
  y: number;
  rx: number;
  rzFront: number;
  rzBack?: number;
  zOffset?: number;
  xOffset?: number;
  chestFlat?: number; // subtle flattening across chest/front
  shoulderSq?: number; // subtle squaring of upper torso/shoulders
}

/**
 * Generates a smooth closed-ring organic loft geometry (zero cylinder seam edges).
 * Front faces +Z cleanly.
 */
function createLoftGeometry(rings: LoftRing[], uSeg = 32, uvScaleX = 2.0, uvScaleY = 1.5): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv < rings.length; iv++) {
    const r = rings[iv];
    const v = iv / Math.max(1, rings.length - 1);
    const rzB = r.rzBack ?? r.rzFront;
    const zOff = r.zOffset ?? 0;
    const xOff = r.xOffset ?? 0;
    const flat = r.chestFlat ?? 0;
    const sq = r.shoulderSq ?? 0;

    for (let iu = 0; iu <= uSeg; iu++) {
      const u = iu / uSeg;
      const theta = (u - 0.5) * Math.PI * 2; // 0 = +Z front
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Squaring exponent for crisp tailored shoulders / anatomical ribcage
      const p = 1 - sq * 0.25;
      const sx = Math.sign(sinT) * Math.pow(Math.abs(sinT), p);
      const cz = Math.sign(cosT) * Math.pow(Math.abs(cosT), p);

      let x = xOff + sx * r.rx;
      let z = zOff + cz * (cosT >= 0 ? r.rzFront : rzB);

      // Subtle pectoral/front plane flattening so lapels/ties sit flush
      if (flat > 0 && cosT > 0) {
        const flatten = Math.pow(cosT, 3) * flat * r.rzFront;
        z -= flatten;
      }

      positions.push(x, r.y, z);
      uvs.push(u * uvScaleX, v * uvScaleY);
    }
  }

  const stride = uSeg + 1;
  for (let iv = 0; iv < rings.length - 1; iv++) {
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
 * Builds a realistic sculpted leather Derby dress shoe (sole welt + heel + rounded vamp + laces).
 * Bottom of sole sits precisely at y = 0.
 */
function buildDressShoe(
  side: -1 | 1,
  leatherMat: THREE.Material,
  soleMat: THREE.Material,
  laceMat: THREE.Material,
  track: <T extends { dispose: () => void }>(o: T) => T
): THREE.Group {
  const g = new THREE.Group();

  // Sole outline shape (extruded flat in X-Z)
  const s = new THREE.Shape();
  s.moveTo(-0.044, -0.095);
  s.bezierCurveTo(-0.046, -0.03, -0.052, 0.04, -0.042, 0.115);
  s.bezierCurveTo(-0.030, 0.158, 0.030, 0.158, 0.042, 0.115);
  s.bezierCurveTo(0.050, 0.04, 0.044, -0.03, 0.044, -0.095);
  s.bezierCurveTo(0.040, -0.118, -0.040, -0.118, -0.044, -0.095);

  const soleGeo = track(new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 16
  }));
  soleGeo.rotateX(-Math.PI / 2);
  soleGeo.translate(0, 0.002, 0);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.castShadow = true;
  sole.receiveShadow = true;
  g.add(sole);

  // Stacked heel block
  const heel = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.018, 0.072)), soleMat);
  heel.position.set(0, 0.009, -0.070);
  heel.castShadow = true;
  g.add(heel);

  // Sculpted upper leather body using smooth loft along Z (front-to-back)
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.098, 0.014);
  upperShape.lineTo(-0.095, 0.072);
  upperShape.bezierCurveTo(-0.068, 0.076, -0.035, 0.068, -0.005, 0.078);
  upperShape.bezierCurveTo(0.042, 0.064, 0.115, 0.050, 0.142, 0.030);
  upperShape.bezierCurveTo(0.148, 0.018, 0.142, 0.014, 0.130, 0.014);
  upperShape.closePath();

  const upperGeo = track(new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.066,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.009,
    bevelSegments: 5,
    curveSegments: 18
  }));
  // Extrude is in X-Y with depth in Z; rotate so X->Z (length) and width centered on X
  upperGeo.translate(0, 0, -0.033);
  upperGeo.rotateY(Math.PI / 2);
  const upper = new THREE.Mesh(upperGeo, leatherMat);
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Slightly darker collar opening / tongue at ankle
  const tongue = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 12, 10)), leatherMat);
  tongue.scale.set(0.95, 1.05, 0.85);
  tongue.position.set(0, 0.068, -0.015);
  g.add(tongue);

  // Subtle horizontal dress laces across vamp
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.038, 0.0038, 0.0045)),
      laceMat
    );
    lace.position.set(0, 0.066 - i * 0.006, 0.018 + i * 0.016);
    lace.rotation.x = 0.25;
    g.add(lace);
  }

  g.rotation.y = side * 0.11; // natural slight outward foot splay
  return g;
}

/**
 * Builds a realistic sculpted hand (palm + opposable thumb + 4 slightly curled tapered fingers).
 */
function buildSculptedHand(
  side: -1 | 1,
  skinMat: THREE.Material,
  track: <T extends { dispose: () => void }>(o: T) => T,
  pointIndex = false
): THREE.Group {
  const g = new THREE.Group();

  // Beveled trapezoidal palm
  const pShape = new THREE.Shape();
  pShape.moveTo(-0.025, 0);
  pShape.lineTo(-0.032, -0.062);
  pShape.quadraticCurveTo(-0.028, -0.075, -0.014, -0.076);
  pShape.lineTo(0.020, -0.074);
  pShape.quadraticCurveTo(0.031, -0.072, 0.032, -0.056);
  pShape.lineTo(0.027, 0);
  pShape.closePath();

  const palmGeo = track(new THREE.ExtrudeGeometry(pShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 4
  }));
  palmGeo.translate(0, 0, -0.008);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.castShadow = true;
  g.add(palm);

  // Thumb positioned on inner (+X for left, -X for right) side angled forward
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-side * 0.030, -0.034, 0.006);
  thumbPivot.rotation.set(0.32, side * 0.35, -side * 0.55);
  const t1 = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.0085, 0.026, 6, 10)), skinMat);
  t1.position.set(0, -0.018, 0);
  thumbPivot.add(t1);
  const t2 = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.0072, 0.020, 6, 10)), skinMat);
  t2.position.set(0, -0.044, 0.005);
  t2.rotation.x = 0.25;
  thumbPivot.add(t2);
  g.add(thumbPivot);

  // 4 Fingers (index, middle, ring, pinky) with slight natural curl
  const specs = [
    { x: -side * 0.021, len: 0.058, r: 0.0074, isIndex: true },
    { x: -side * 0.007, len: 0.066, r: 0.0076, isIndex: false },
    { x: side * 0.008,  len: 0.060, r: 0.0072, isIndex: false },
    { x: side * 0.022,  len: 0.048, r: 0.0062, isIndex: false }
  ];

  specs.forEach((f, idx) => {
    const fPivot = new THREE.Group();
    fPivot.position.set(f.x, -0.072, 0.002);
    const curl = pointIndex && !f.isIndex ? 1.15 : pointIndex && f.isIndex ? -0.08 : 0.22 + idx * 0.04;
    fPivot.rotation.x = -curl * 0.55;

    const seg1 = new THREE.Mesh(track(new THREE.CapsuleGeometry(f.r, f.len * 0.45, 5, 8)), skinMat);
    seg1.position.set(0, -f.len * 0.25, 0);
    seg1.castShadow = true;
    fPivot.add(seg1);

    const midPivot = new THREE.Group();
    midPivot.position.set(0, -f.len * 0.50, 0);
    midPivot.rotation.x = -curl * 0.8;
    const seg2 = new THREE.Mesh(track(new THREE.CapsuleGeometry(f.r * 0.86, f.len * 0.36, 5, 8)), skinMat);
    seg2.position.set(0, -f.len * 0.20, 0);
    midPivot.add(seg2);
    fPivot.add(midPivot);

    g.add(fPivot);
  });

  return g;
}

export interface BodyBuildResult {
  torsoGroup: THREE.Group; // breathes gently in idle animation
  lowerGroup: THREE.Group; // grounded legs, shoes, pelvis
  headMount: THREE.Group;  // subtle head sway/nod pivot
}

export function buildTailoredBody(
  app: ManagerAppearanceConfig,
  shoulderWidth: number,
  pose: 'arms_crossed' | 'pointing' | 'standing',
  skinSet: TextureSet,
  suitSet: TextureSet,
  pantsSet: TextureSet,
  shirtSet: TextureSet,
  tieSet: TextureSet,
  knitSet: TextureSet,
  leatherSet: TextureSet,
  crestTex: THREE.CanvasTexture,
  pressPassTex: THREE.CanvasTexture,
  watchDialTex: THREE.CanvasTexture,
  skinHex: string,
  suitHex: string,
  shirtHex: string,
  tieHex: string,
  accentHex: string,
  track: <T extends { dispose: () => void }>(o: T) => T
): BodyBuildResult {
  const lowerGroup = new THREE.Group();
  const torsoGroup = new THREE.Group();

  const outfit = app.outfitStyle || 'suit';
  const accessory = app.accessory || 'none';
  const buildFactor = app.bodyBuild === 'slim' ? 0.90 : app.bodyBuild === 'broad' ? 1.12 : 1.0;
  const sw = buildFactor * Math.max(0.84, Math.min(1.18, shoulderWidth));

  // Rich PBR Materials
  const skinMat = track(new THREE.MeshPhysicalMaterial({
    color: skinHex,
    bumpMap: skinSet.bumpMap,
    bumpScale: 0.0007,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.22,
    sheenColor: new THREE.Color(mixHex(skinHex, '#e27b72', 0.4)),
    sheenRoughness: 0.72
  }));

  const suitMat = track(new THREE.MeshPhysicalMaterial({
    map: suitSet.map,
    bumpMap: suitSet.bumpMap,
    bumpScale: outfit === 'tracksuit' || outfit === 'vest' ? 0.0014 : 0.0018,
    roughnessMap: suitSet.roughnessMap,
    roughness: 1.0,
    metalness: outfit === 'vest' ? 0.08 : 0.02,
    sheen: outfit === 'vest' ? 0.25 : 0.55,
    sheenColor: new THREE.Color(adjustHex(suitHex, 1.35)),
    sheenRoughness: outfit === 'vest' ? 0.45 : 0.72
  }));

  const suitLapelMat = track(new THREE.MeshPhysicalMaterial({
    color: adjustHex(suitHex, 0.86),
    bumpMap: suitSet.bumpMap,
    bumpScale: 0.0016,
    roughness: 0.76,
    metalness: 0.04,
    sheen: 0.62,
    sheenColor: new THREE.Color(adjustHex(suitHex, 1.4)),
    sheenRoughness: 0.62
  }));

  const pantsMat = track(new THREE.MeshPhysicalMaterial({
    map: pantsSet.map,
    bumpMap: pantsSet.bumpMap,
    bumpScale: 0.0015,
    roughnessMap: pantsSet.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
    sheen: 0.42,
    sheenColor: new THREE.Color(adjustHex(suitHex, 1.2)),
    sheenRoughness: 0.75
  }));

  const shirtMat = track(new THREE.MeshPhysicalMaterial({
    map: shirtSet.map,
    bumpMap: shirtSet.bumpMap,
    bumpScale: 0.0009,
    roughnessMap: shirtSet.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.25,
    sheenRoughness: 0.85
  }));

  const knitMat = track(new THREE.MeshPhysicalMaterial({
    map: knitSet.map,
    bumpMap: knitSet.bumpMap,
    bumpScale: 0.0042,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.55,
    sheenColor: new THREE.Color(adjustHex(shirtHex, 1.15)),
    sheenRoughness: 0.85
  }));

  const scarfMat = track(new THREE.MeshPhysicalMaterial({
    color: accentHex,
    bumpMap: knitSet.bumpMap,
    bumpScale: 0.0048,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.6,
    sheenColor: new THREE.Color(adjustHex(accentHex, 1.4)),
    sheenRoughness: 0.8
  }));

  const tieMat = track(new THREE.MeshPhysicalMaterial({
    map: tieSet.map,
    bumpMap: tieSet.bumpMap,
    bumpScale: 0.0012,
    roughness: 0.36,
    metalness: 0.14,
    sheen: 0.82,
    sheenColor: new THREE.Color(adjustHex(tieHex, 1.5)),
    sheenRoughness: 0.35
  }));

  const leatherMat = track(new THREE.MeshPhysicalMaterial({
    map: leatherSet.map,
    bumpMap: leatherSet.bumpMap,
    bumpScale: 0.0016,
    roughnessMap: leatherSet.roughnessMap,
    roughness: 0.85,
    metalness: 0.06,
    clearcoat: 0.68,
    clearcoatRoughness: 0.28
  }));

  const soleMat = track(new THREE.MeshStandardMaterial({ color: '#0e1014', roughness: 0.68, metalness: 0.08 }));
  const metalMat = track(new THREE.MeshStandardMaterial({ color: '#d4dce6', roughness: 0.20, metalness: 0.96 }));
  const accentMat = track(new THREE.MeshPhysicalMaterial({ color: accentHex, roughness: 0.45, metalness: 0.14, sheen: 0.4 }));
  const buttonMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(suitHex, 0.38), roughness: 0.32, metalness: 0.25 }));

  // --- Grounded Trousers & Sculpted Leather Derby Shoes ---
  for (const side of [-1, 1] as const) {
    const legX = side * 0.095 * buildFactor;
    const legRings: LoftRing[] = [
      { y: 0.055, rx: 0.054 * buildFactor, rzFront: 0.058, rzBack: 0.055, xOffset: legX, zOffset: -0.004 }, // ankle break cuff
      { y: 0.10,  rx: 0.058 * buildFactor, rzFront: 0.062, rzBack: 0.060, xOffset: legX, zOffset: -0.004 },
      { y: 0.28,  rx: 0.067 * buildFactor, rzFront: 0.066, rzBack: 0.072, xOffset: legX * 1.01, zOffset: -0.008 }, // calf
      { y: 0.50,  rx: 0.068 * buildFactor, rzFront: 0.072, rzBack: 0.065, xOffset: legX * 1.01, zOffset: 0.006 }, // knee
      { y: 0.72,  rx: 0.084 * buildFactor, rzFront: 0.084, rzBack: 0.086, xOffset: legX * 1.02, zOffset: 0.0 },   // mid thigh
      { y: 0.93,  rx: 0.094 * buildFactor, rzFront: 0.092, rzBack: 0.100, xOffset: legX * 0.92, zOffset: -0.004 } // upper thigh / hip join
    ];
    const legMesh = new THREE.Mesh(track(createLoftGeometry(legRings, 26, 1.5, 2.0)), pantsMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    lowerGroup.add(legMesh);

    const shoe = buildDressShoe(side, leatherMat, soleMat, buttonMat, track);
    shoe.position.set(legX, 0, 0.022);
    lowerGroup.add(shoe);
  }

  // --- Pelvis / Hip Seat / Belt ---
  const hipRings: LoftRing[] = [
    { y: 0.86, rx: 0.170 * buildFactor, rzFront: 0.104, rzBack: 0.118, chestFlat: 0.08 },
    { y: 0.94, rx: 0.176 * buildFactor, rzFront: 0.108, rzBack: 0.120, chestFlat: 0.10 },
    { y: 1.02, rx: 0.168 * buildFactor, rzFront: 0.106, rzBack: 0.108, chestFlat: 0.12 }
  ];
  const pelvis = new THREE.Mesh(track(createLoftGeometry(hipRings, 32, 2.0, 1.0)), pantsMat);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  lowerGroup.add(pelvis);

  // Sculpted leather belt & brushed steel buckle (visible on vest/tucked styles and peeking under jacket)
  const beltGeo = track(createLoftGeometry([
    { y: 0.972, rx: 0.172 * buildFactor, rzFront: 0.111, rzBack: 0.111 },
    { y: 1.008, rx: 0.171 * buildFactor, rzFront: 0.110, rzBack: 0.110 }
  ], 32, 3.0, 0.4));
  lowerGroup.add(new THREE.Mesh(beltGeo, leatherMat));

  const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.040, 0.012)), metalMat);
  buckle.position.set(0, 0.990, 0.111);
  lowerGroup.add(buckle);

  // --- Tailored Athletic Torso (pivots subtly at waist y = 1.00 for breathing!) ---
  torsoGroup.position.set(0, 1.00, 0);
  const ty = (yWorld: number) => yWorld - 1.00;

  // Tailored torso silhouette (jacket flare over hips -> cinched waist -> broad sculpted chest -> natural shoulder slope)
  const isOpenJacket = outfit === 'suit' || outfit === 'turtleneck';
  const chestRings: LoftRing[] = [
    { y: ty(0.84), rx: 0.194 * buildFactor, rzFront: 0.120, rzBack: 0.130, chestFlat: 0.10, shoulderSq: 0.1 }, // jacket hem
    { y: ty(0.96), rx: 0.180 * buildFactor, rzFront: 0.116, rzBack: 0.122, chestFlat: 0.12 },
    { y: ty(1.07), rx: 0.168 * buildFactor, rzFront: 0.112, rzBack: 0.112, chestFlat: 0.15 }, // waist taper
    { y: ty(1.22), rx: 0.198 * sw,          rzFront: 0.126, rzBack: 0.118, chestFlat: 0.22, shoulderSq: 0.22 }, // mid ribcage
    { y: ty(1.36), rx: 0.224 * sw,          rzFront: 0.136, rzBack: 0.120, chestFlat: 0.26, shoulderSq: 0.35 }, // pectoral fullness
    { y: ty(1.45), rx: 0.228 * sw,          rzFront: 0.118, rzBack: 0.108, chestFlat: 0.18, shoulderSq: 0.42 }, // upper shoulder shelf
    { y: ty(1.495), rx: 0.145 * sw,         rzFront: 0.088, rzBack: 0.086, shoulderSq: 0.18 }, // trapezius slope
    { y: ty(1.525), rx: 0.082,              rzFront: 0.072, rzBack: 0.072 }                      // collar base
  ];

  // For 'vest', inner torso is shirt; puffer vest wraps snugly over it!
  const torsoMainMat = outfit === 'vest' ? shirtMat : suitMat;
  const mainTorsoRings = outfit === 'suit' || outfit === 'turtleneck'
    ? chestRings
    : chestRings.slice(1); // vest/tracksuit stops neatly around waist/hip
  const chestMesh = new THREE.Mesh(track(createLoftGeometry(mainTorsoRings, 40, 2.5, 2.0)), torsoMainMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);

  // --- Outfit Specific Tailoring ---
  if (outfit === 'suit' || outfit === 'turtleneck') {
    const innerMat = outfit === 'turtleneck' ? knitMat : shirtMat;

    // Inner V-chest shirt / turtleneck panel flush against chest surface
    const vShape = new THREE.Shape();
    vShape.moveTo(0, ty(1.13));
    vShape.lineTo(-0.072 * sw, ty(1.485));
    vShape.lineTo(0.072 * sw, ty(1.485));
    vShape.closePath();
    const vGeo = track(new THREE.ExtrudeGeometry(vShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.005,
      bevelSegments: 2
    }));
    const vPanel = new THREE.Mesh(vGeo, innerMat);
    vPanel.position.set(0, 0, 0.088);
    vPanel.rotation.x = -0.05;
    torsoGroup.add(vPanel);

    if (outfit === 'suit') {
      // Crisp angled dress shirt collar points hugging neck
      for (const side of [-1, 1] as const) {
        const cShape = new THREE.Shape();
        cShape.moveTo(0, 0);
        cShape.lineTo(side * 0.068, 0.032);
        cShape.lineTo(side * 0.048, -0.022);
        cShape.lineTo(side * 0.010, -0.012);
        cShape.closePath();
        const cGeo = track(new THREE.ExtrudeGeometry(cShape, {
          depth: 0.006,
          bevelEnabled: true,
          bevelThickness: 0.002,
          bevelSize: 0.0015,
          bevelSegments: 2
        }));
        const cMesh = new THREE.Mesh(cGeo, shirtMat);
        cMesh.position.set(side * 0.010, ty(1.495), 0.072);
        cMesh.rotation.y = side * -0.36;
        cMesh.rotation.x = -0.18;
        torsoGroup.add(cMesh);
      }

      // Sculpted Windsor Knot + Tapered Silk Tie + Tie Bar
      if (app.hasTie) {
        const knotShape = new THREE.Shape();
        knotShape.moveTo(-0.020, 0.018);
        knotShape.lineTo(0.020, 0.018);
        knotShape.lineTo(0.012, -0.018);
        knotShape.lineTo(-0.012, -0.018);
        knotShape.closePath();
        const knotGeo = track(new THREE.ExtrudeGeometry(knotShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.004,
          bevelSegments: 3
        }));
        const knot = new THREE.Mesh(knotGeo, tieMat);
        knot.position.set(0, ty(1.468), 0.102);
        knot.rotation.x = -0.14;
        torsoGroup.add(knot);

        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(-0.011, 0);
        bladeShape.lineTo(0.011, 0);
        bladeShape.lineTo(0.027, -0.255);
        bladeShape.lineTo(0, -0.292);
        bladeShape.lineTo(-0.027, -0.255);
        bladeShape.closePath();
        const bladeGeo = track(new THREE.ExtrudeGeometry(bladeShape, {
          depth: 0.008,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.002,
          bevelSegments: 2
        }));
        const blade = new THREE.Mesh(bladeGeo, tieMat);
        blade.position.set(0, ty(1.452), 0.112);
        blade.rotation.x = -0.04;
        torsoGroup.add(blade);

        // Sleek brushed metal tie bar
        const tieBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.0055, 0.008)), metalMat);
        tieBar.position.set(0, ty(1.305), 0.120);
        torsoGroup.add(tieBar);
      }
    } else {
      // Sculpted ribbed knit turtleneck roll collar
      const rollGeo = track(createLoftGeometry([
        { y: ty(1.465), rx: 0.092, rzFront: 0.090, rzBack: 0.088 },
        { y: ty(1.505), rx: 0.086, rzFront: 0.084, rzBack: 0.082 },
        { y: ty(1.555), rx: 0.080, rzFront: 0.079, rzBack: 0.077 },
        { y: ty(1.575), rx: 0.076, rzFront: 0.074, rzBack: 0.073 }
      ], 32, 3.0, 1.0));
      const roll = new THREE.Mesh(rollGeo, knitMat);
      roll.castShadow = true;
      torsoGroup.add(roll);
    }

    // Double-layered beveled notched jacket lapels curving cleanly over chest
    for (const side of [-1, 1] as const) {
      const lShape = new THREE.Shape();
      lShape.moveTo(0, ty(1.135));
      lShape.lineTo(side * 0.072 * sw, ty(1.488));
      lShape.lineTo(side * 0.106 * sw, ty(1.448));
      lShape.lineTo(side * 0.082 * sw, ty(1.412)); // notch cut-in
      lShape.lineTo(side * 0.114 * sw, ty(1.385)); // notch peak
      lShape.lineTo(side * 0.036, ty(1.145));
      lShape.closePath();

      const lGeo = track(new THREE.ExtrudeGeometry(lShape, {
        depth: 0.011,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 3
      }));
      const lapel = new THREE.Mesh(lGeo, suitLapelMat);
      lapel.position.set(side * 0.002, 0, 0.102);
      lapel.rotation.y = side * -0.18;
      lapel.rotation.x = -0.04;
      lapel.castShadow = true;
      torsoGroup.add(lapel);
    }

    // Tailored suit jacket collar band wrapping behind neck
    const collarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.072, ty(1.488), 0.062),
      new THREE.Vector3(-0.088, ty(1.508), -0.012),
      new THREE.Vector3(0, ty(1.522), -0.088),
      new THREE.Vector3(0.088, ty(1.508), -0.012),
      new THREE.Vector3(0.072, ty(1.488), 0.062)
    ]);
    torsoGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(collarCurve, 24, 0.018, 10, false)), suitLapelMat));

    // Tailored horn buttons down front placket
    for (let i = 0; i < 2; i++) {
      const btn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 16)), buttonMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.004, ty(1.095 - i * 0.085), 0.103);
      torsoGroup.add(btn);
    }

    // Subtle front jacket split seam
    const seamMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(suitHex, 0.45), roughness: 0.9 }));
    const seam = new THREE.Mesh(track(new THREE.BoxGeometry(0.003, 0.29, 0.008)), seamMat);
    seam.position.set(0, ty(0.99), 0.100);
    torsoGroup.add(seam);

    // Breast welt pocket + folded silk pocket square
    const welt = new THREE.Mesh(track(new THREE.BoxGeometry(0.066, 0.012, 0.010)), suitLapelMat);
    welt.position.set(0.112 * sw, ty(1.335), 0.100);
    welt.rotation.y = 0.26;
    welt.rotation.z = -0.11;
    torsoGroup.add(welt);

    const sqShape = new THREE.Shape();
    sqShape.moveTo(-0.025, 0);
    sqShape.lineTo(-0.014, 0.024);
    sqShape.lineTo(0.004, 0.016);
    sqShape.lineTo(0.018, 0.028);
    sqShape.lineTo(0.026, 0);
    sqShape.closePath();
    const sqMesh = new THREE.Mesh(
      track(new THREE.ExtrudeGeometry(sqShape, { depth: 0.005, bevelEnabled: false })),
      tieMat
    );
    sqMesh.position.set(0.112 * sw, ty(1.341), 0.098);
    sqMesh.rotation.y = 0.26;
    sqMesh.rotation.z = -0.11;
    torsoGroup.add(sqMesh);

    // Lower hip flap pockets
    for (const side of [-1, 1] as const) {
      const flap = new THREE.Mesh(track(new THREE.BoxGeometry(0.082, 0.020, 0.009)), suitLapelMat);
      flap.position.set(side * 0.125 * sw, ty(0.985), 0.096);
      flap.rotation.y = side * 0.34;
      torsoGroup.add(flap);
    }
  } else if (outfit === 'vest') {
    // Crisp dress shirt collar
    for (const side of [-1, 1] as const) {
      const cMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.042, 0.010)), shirtMat);
      cMesh.position.set(side * 0.048, ty(1.510), 0.068);
      cMesh.rotation.y = side * -0.45;
      cMesh.rotation.z = side * -0.25;
      torsoGroup.add(cMesh);
    }

    // Sculpted quilted puffer gilet (stacked padded horizontal baffles!)
    const baffles = 5;
    for (let i = 0; i < baffles; i++) {
      const t = i / (baffles - 1);
      const yB = 1.00 + t * 0.39;
      const rx = (0.184 + Math.sin(t * Math.PI * 0.72) * 0.036) * sw;
      const rz = 0.128 + Math.sin(t * Math.PI * 0.8) * 0.022;
      const baffleGeo = track(createLoftGeometry([
        { y: ty(yB - 0.044), rx: rx * 0.94, rzFront: rz * 0.92, rzBack: rz * 0.90 },
        { y: ty(yB),         rx: rx * 1.03, rzFront: rz * 1.06, rzBack: rz * 1.04 },
        { y: ty(yB + 0.044), rx: rx * 0.94, rzFront: rz * 0.92, rzBack: rz * 0.90 }
      ], 34, 2.0, 0.6));
      const baffle = new THREE.Mesh(baffleGeo, suitMat);
      baffle.castShadow = true;
      baffle.receiveShadow = true;
      torsoGroup.add(baffle);
    }

    // Stand collar + central metallic zipper + zip pull + club crest
    const stand = new THREE.Mesh(
      track(createLoftGeometry([
        { y: ty(1.425), rx: 0.118, rzFront: 0.104, rzBack: 0.102 },
        { y: ty(1.505), rx: 0.100, rzFront: 0.094, rzBack: 0.092 }
      ], 28)),
      suitLapelMat
    );
    torsoGroup.add(stand);

    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.011, 0.48, 0.012)), metalMat);
    zip.position.set(0, ty(1.20), 0.158);
    torsoGroup.add(zip);
    const pull = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.010)), metalMat);
    pull.position.set(0, ty(1.41), 0.163);
    torsoGroup.add(pull);

    const crestMat = track(new THREE.MeshBasicMaterial({ map: crestTex, transparent: true }));
    const crest = new THREE.Mesh(track(new THREE.PlaneGeometry(0.068, 0.068)), crestMat);
    crest.position.set(0.105 * sw, ty(1.335), 0.152);
    crest.rotation.y = 0.25;
    torsoGroup.add(crest);
  } else {
    // Athletic Tracksuit Jacket: stand zip collar + metallic zip + shoulder stripes + club crest
    const stand = new THREE.Mesh(
      track(createLoftGeometry([
        { y: ty(1.465), rx: 0.112, rzFront: 0.096, rzBack: 0.094 },
        { y: ty(1.545), rx: 0.088, rzFront: 0.084, rzBack: 0.082 }
      ], 28)),
      suitLapelMat
    );
    stand.castShadow = true;
    torsoGroup.add(stand);

    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.54, 0.012)), metalMat);
    zip.position.set(0, ty(1.25), 0.105);
    torsoGroup.add(zip);
    const pull = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.026, 0.010)), metalMat);
    pull.position.set(0, ty(1.48), 0.109);
    torsoGroup.add(pull);

    // Shoulder racing stripe curves hugging shoulders smoothly
    for (const side of [-1, 1] as const) {
      for (const zOff of [-0.016, 0.016]) {
        const sCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.105 * sw, ty(1.495), zOff),
          new THREE.Vector3(side * 0.185 * sw, ty(1.465), zOff),
          new THREE.Vector3(side * 0.240 * sw, ty(1.425), zOff)
        ]);
        torsoGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(sCurve, 12, 0.007, 6, false)), accentMat));
      }
    }

    const crestMat = track(new THREE.MeshBasicMaterial({ map: crestTex, transparent: true }));
    const crest = new THREE.Mesh(track(new THREE.PlaneGeometry(0.068, 0.068)), crestMat);
    crest.position.set(0.104 * sw, ty(1.340), 0.106);
    crest.rotation.y = 0.25;
    torsoGroup.add(crest);
  }

  // --- Accessories: Knitted Scarf / Press Lanyard Badge ---
  if (accessory === 'scarf') {
    const loop1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.092, ty(1.495), 0.072),
      new THREE.Vector3(-0.104, ty(1.505), 0.0),
      new THREE.Vector3(0, ty(1.515), -0.098),
      new THREE.Vector3(0.104, ty(1.505), 0.0),
      new THREE.Vector3(0.088, ty(1.472), 0.088),
      new THREE.Vector3(0, ty(1.452), 0.112),
      new THREE.Vector3(-0.084, ty(1.468), 0.092)
    ], true);
    const ring = new THREE.Mesh(track(new THREE.TubeGeometry(loop1, 36, 0.028, 12, true)), scarfMat);
    ring.castShadow = true;
    torsoGroup.add(ring);

    // Draped front tail flowing over chest
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.036, 0);
    tailShape.lineTo(0.036, 0);
    tailShape.lineTo(0.044, -0.25);
    tailShape.lineTo(-0.032, -0.26);
    tailShape.closePath();
    const tailGeo = track(new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 3
    }));
    const tail = new THREE.Mesh(tailGeo, scarfMat);
    tail.position.set(0.058, ty(1.448), 0.112);
    tail.rotation.z = -0.10;
    tail.rotation.x = -0.04;
    tail.castShadow = true;
    torsoGroup.add(tail);
  } else if (accessory === 'badge') {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.078, ty(1.505), 0.02),
      new THREE.Vector3(-0.058, ty(1.40), 0.114),
      new THREE.Vector3(0, ty(1.225), 0.118),
      new THREE.Vector3(0.058, ty(1.40), 0.114),
      new THREE.Vector3(0.078, ty(1.505), 0.02)
    ]);
    torsoGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(strapCurve, 28, 0.0055, 6, false)), accentMat));

    const passMat = track(new THREE.MeshStandardMaterial({ map: pressPassTex, roughness: 0.35, metalness: 0.05 }));
    const holder = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.098, 0.006)), metalMat);
    holder.position.set(0, ty(1.170), 0.118);
    holder.rotation.x = -0.04;
    torsoGroup.add(holder);

    const card = new THREE.Mesh(track(new THREE.PlaneGeometry(0.060, 0.090)), passMat);
    card.position.set(0, ty(1.170), 0.122);
    card.rotation.x = -0.04;
    torsoGroup.add(card);
  }

  // --- Smooth Articulated Arms, Cuffs, Watch & Sculpted Hands ---
  const armMat = outfit === 'vest' ? shirtMat : suitMat;
  for (const side of [-1, 1] as const) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.228 * sw, ty(1.425), -0.004);

    // Smooth shoulder cap blended into torso
    const shoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.074 * buildFactor, 20, 16)), armMat);
    shoulderCap.scale.set(1.06, 0.96, 0.98);
    shoulderCap.castShadow = true;
    armPivot.add(shoulderCap);

    // Tapered upper arm sleeve
    const upperRings: LoftRing[] = [
      { y: -0.02, rx: 0.068 * buildFactor, rzFront: 0.066, rzBack: 0.068 },
      { y: -0.15, rx: 0.062 * buildFactor, rzFront: 0.062, rzBack: 0.063 },
      { y: -0.29, rx: 0.055 * buildFactor, rzFront: 0.055, rzBack: 0.056 }
    ];
    const upperArm = new THREE.Mesh(track(createLoftGeometry(upperRings, 22, 1.5, 1.2)), armMat);
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.29, 0);

    // Smooth elbow joint sphere (eliminates gaps on bent arms!)
    const elbowCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.053 * buildFactor, 16, 12)), armMat);
    elbowPivot.add(elbowCap);

    const foreRings: LoftRing[] = [
      { y: 0.0,   rx: 0.054 * buildFactor, rzFront: 0.053, rzBack: 0.053 },
      { y: -0.14, rx: 0.048 * buildFactor, rzFront: 0.047, rzBack: 0.047 },
      { y: -0.26, rx: 0.040 * buildFactor, rzFront: 0.036, rzBack: 0.036 }
    ];
    const forearm = new THREE.Mesh(track(createLoftGeometry(foreRings, 20, 1.5, 1.2)), armMat);
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    // Crisp peeking dress shirt cuff (on suit/turtleneck)
    if (isOpenJacket) {
      const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038 * buildFactor, 0.036 * buildFactor, 0.036, 18)), shirtMat);
      cuff.position.set(0, -0.265, 0);
      elbowPivot.add(cuff);
    }

    // Luxury brushed-steel wristwatch on left wrist (+X side)
    if (side === 1) {
      const watchGroup = new THREE.Group();
      watchGroup.position.set(0, -0.250, 0);
      const strap = new THREE.Mesh(track(new THREE.TorusGeometry(0.037 * buildFactor, 0.0045, 8, 22)), leatherMat);
      strap.rotation.x = Math.PI / 2;
      watchGroup.add(strap);
      const bezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.009, 20)), metalMat);
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(0.039 * buildFactor, 0, 0);
      watchGroup.add(bezel);
      const dial = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.0155, 20)),
        track(new THREE.MeshBasicMaterial({ map: watchDialTex }))
      );
      dial.rotation.y = Math.PI / 2;
      dial.position.set(0.044 * buildFactor, 0, 0);
      watchGroup.add(dial);
      elbowPivot.add(watchGroup);
    }

    // Sculpted palm + thumb + 4 curled fingers
    const hand = buildSculptedHand(side, skinMat, track, pose === 'pointing' && side === 1);
    hand.position.set(0, -0.285, 0);
    elbowPivot.add(hand);

    // Refined ZERO-CLIPPING touchline poses
    if (pose === 'arms_crossed') {
      armPivot.rotation.set(-0.48, side * 0.20, side * 0.20);
      elbowPivot.rotation.set(
        -0.98,
        side * (side === 1 ? -0.44 : 0.26),
        -side * 1.18
      );
      // Offset right forearm cleanly in front of left forearm over the chest
      elbowPivot.position.z = side === 1 ? 0.088 : 0.042;
      elbowPivot.position.y = side === 1 ? -0.275 : -0.295;
    } else if (pose === 'pointing' && side === 1) {
      armPivot.rotation.set(-1.12, -0.10, 0.20);
      elbowPivot.rotation.set(-0.38, 0.0, -0.06);
    } else {
      armPivot.rotation.set(-0.04, 0, side * 0.10);
      elbowPivot.rotation.set(-0.18, 0, side * -0.04);
      hand.rotation.y = -side * (Math.PI / 2 - 0.15);
    }

    armPivot.add(elbowPivot);
    torsoGroup.add(armPivot);
  }

  // --- Anatomical Tapered Neck & Trapezius ---
  const neckRings: LoftRing[] = [
    { y: ty(1.48), rx: 0.088, rzFront: 0.072, rzBack: 0.074 },
    { y: ty(1.53), rx: 0.066, rzFront: 0.064, rzBack: 0.065 },
    { y: ty(1.58), rx: 0.060, rzFront: 0.061, rzBack: 0.060 }, // subtle Adam's apple taper
    { y: ty(1.63), rx: 0.062, rzFront: 0.062, rzBack: 0.064 }
  ];
  const neck = new THREE.Mesh(track(createLoftGeometry(neckRings, 28, 1.5, 1.0)), skinMat);
  neck.castShadow = true;
  neck.receiveShadow = true;
  torsoGroup.add(neck);

  // Head pivot positioned naturally atop neck
  const headMount = new THREE.Group();
  headMount.position.set(0, ty(1.695), 0.010);
  torsoGroup.add(headMount);

  return {
    torsoGroup,
    lowerGroup,
    headMount
  };
}
