import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ManagerAppearanceConfig } from './ManagerAvatarSvg';
import { ManagerProfile } from '../../types/game';
import { RotateCcw } from 'lucide-react';
import {
  adjustHex,
  createBackdropTexture,
  createContactShadowTexture,
  createCrestTexture,
  createFabricTextureSet,
  createHairTextureSet,
  createIrisTexture,
  createLeatherTextureSet,
  createPressPassTexture,
  createSkinTextureSet,
  createWatchDialTexture,
  safeHex,
  TextureSet
} from './manager3d/textures';
import { buildSculptedHead } from './manager3d/anatomy';
import { buildTailoredBody } from './manager3d/body';

export type Manager3DConfig = NonNullable<ManagerProfile['avatar3d']>;

export const DEFAULT_MANAGER_3D_CONFIG: Required<Manager3DConfig> = {
  headWidth: 1.0,
  headHeight: 1.0,
  jawSharpness: 0.45,
  noseSize: 1.0,
  browHeight: 0.0,
  browAngle: 0.0,
  shoulderWidth: 1.0,
  hairVolume: 1.0,
  beardLength: 1.0,
  skinShine: 0.28,
  pose: 'arms_crossed',
  lighting: 'studio'
};

type CameraPresetId = 'bust' | 'face' | 'angle' | 'profile' | 'full';

interface Props {
  appearance: ManagerAppearanceConfig;
  config3d?: Manager3DConfig;
  height?: number;
  interactive?: boolean;
  showControls?: boolean;
  clubColor?: string;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  face:    { pos: [0.06, 1.72, 0.72], target: [0.0, 1.69, 0.02] },
  bust:    { pos: [0.24, 1.56, 1.24], target: [0.0, 1.46, 0.0] },
  angle:   { pos: [0.78, 1.56, 1.04], target: [0.0, 1.46, 0.0] },
  profile: { pos: [1.14, 1.68, 0.14], target: [0.0, 1.65, 0.0] },
  full:    { pos: [0.42, 1.22, 2.75], target: [0.0, 0.94, 0.0] }
};

interface BuiltCharacter {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headMount: THREE.Group;
  blinkPivots: THREE.Group[];
  disposables: Array<{ dispose: () => void }>;
}

function buildManagerCharacter(
  app: ManagerAppearanceConfig,
  c3d: Required<Manager3DConfig>,
  clubColor: string,
  maxAniso: number
): BuiltCharacter {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };
  const trackSet = (set: TextureSet): TextureSet => {
    track(set.map);
    track(set.bumpMap);
    track(set.roughnessMap);
    return set;
  };

  const root = new THREE.Group();

  const skinHex = safeHex(app.skinTone, '#e5ba96');
  const hairHex = safeHex(app.hairColor, '#1f2329');
  const eyeHex = safeHex(app.eyeColor, '#3a2618');
  const suitHex = safeHex(app.suitColor, '#1e3a5f');
  const shirtHex = safeHex(app.shirtColor, '#f8fafc');
  const tieHex = safeHex(app.tieColor, '#38bdf8');
  const accentHex = safeHex(app.tieColor || clubColor, '#2563eb');
  const ageLines = app.ageLines || 'subtle';
  const beard = app.beard || 'none';
  const outfit = app.outfitStyle || 'suit';

  // Build crisp procedural PBR texture sets
  const skinSet = trackSet(createSkinTextureSet(skinHex, hairHex, ageLines, beard, c3d.skinShine, maxAniso));
  const irisTex = track(createIrisTexture(eyeHex, maxAniso));
  const hairSet = trackSet(createHairTextureSet(hairHex, maxAniso));
  const suitSet = trackSet(createFabricTextureSet(
    suitHex,
    outfit === 'tracksuit' || outfit === 'vest' ? 'nylon' : 'wool',
    maxAniso,
    outfit === 'suit' ? adjustHex(suitHex, 1.48) : undefined,
    outfit === 'vest' ? 3 : 4
  ));
  const pantsSet = trackSet(createFabricTextureSet(
    adjustHex(suitHex, outfit === 'vest' ? 0.42 : 0.88),
    outfit === 'tracksuit' ? 'nylon' : 'wool',
    maxAniso,
    undefined,
    3
  ));
  const shirtSet = trackSet(createFabricTextureSet(shirtHex, 'cotton', maxAniso, undefined, 4));
  const knitSet = trackSet(createFabricTextureSet(shirtHex, 'knit', maxAniso, undefined, 3));
  const tieSet = trackSet(createFabricTextureSet(tieHex, 'silk', maxAniso, undefined, 2));
  const leatherSet = trackSet(createLeatherTextureSet('#13161b', maxAniso));
  const crestTex = track(createCrestTexture(accentHex, maxAniso));
  const pressPassTex = track(createPressPassTexture(accentHex, maxAniso));
  const watchDialTex = track(createWatchDialTexture(maxAniso));

  // Build sculpted tailored body, clothing, derby shoes & articulated hands
  const body = buildTailoredBody(
    app,
    c3d.shoulderWidth,
    c3d.pose,
    skinSet,
    suitSet,
    pantsSet,
    shirtSet,
    tieSet,
    knitSet,
    leatherSet,
    crestTex,
    pressPassTex,
    watchDialTex,
    skinHex,
    suitHex,
    shirtHex,
    tieHex,
    accentHex,
    track
  );
  root.add(body.lowerGroup);
  root.add(body.torsoGroup);

  // Build vertex-sculpted craniofacial head, glossy eyes, hair locks & beard
  const head = buildSculptedHead(
    app,
    {
      faceShape: app.faceShape,
      headWidth: c3d.headWidth,
      headHeight: c3d.headHeight,
      jawSharpness: c3d.jawSharpness,
      noseSize: c3d.noseSize,
      browHeight: c3d.browHeight,
      browAngle: c3d.browAngle,
      hairVolume: c3d.hairVolume,
      beardLength: c3d.beardLength
    },
    skinSet,
    irisTex,
    hairSet,
    suitHex,
    accentHex,
    track
  );
  body.headMount.add(head.headGroup);

  return {
    group: root,
    torsoGroup: body.torsoGroup,
    headMount: body.headMount,
    blinkPivots: head.blinkPivots,
    disposables
  };
}

export const ManagerAvatar3D: React.FC<Props> = ({
  appearance,
  config3d,
  height = 300,
  interactive = true,
  showControls = true,
  clubColor = '#2563eb'
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPresetId>('bust');

  const sceneCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    char: BuiltCharacter | null;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    pedestalMat: THREE.MeshStandardMaterial;
    rimRingMat: THREE.MeshStandardMaterial;
    backdropMat: THREE.MeshBasicMaterial;
    backdropTex: THREE.CanvasTexture | null;
    maxAniso: number;
    requestRender: () => void;
    setGoal: (pos: [number, number, number], target: [number, number, number]) => void;
    isSoftwareGl: boolean;
  } | null>(null);

  const merged3d: Required<Manager3DConfig> = { ...DEFAULT_MANAGER_3D_CONFIG, ...(config3d || {}) };

  const applyPreset = (p: CameraPresetId) => {
    setPreset(p);
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const targetCfg = CAMERA_PRESETS[p];
    ctx.setGoal(targetCfg.pos, targetCfg.target);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(180, container.clientWidth || 320);
    const h = Math.max(200, height);

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
        isSoftwareGl = /swiftshader|llvmpipe|softpipe|software/i.test(rendererStr);
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09101c');
    scene.fog = new THREE.Fog('#09101c', 4.8, 11.5);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;

    const camera = new THREE.PerspectiveCamera(30, width / h, 0.08, 28);
    camera.position.set(...CAMERA_PRESETS.bust.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.bust.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enabled = interactive;
    controls.minDistance = 0.56;
    controls.maxDistance = 3.8;
    controls.minPolarAngle = Math.PI * 0.24;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    // --- 4-Point Broadcast Portrait Lighting ---
    const hemiLight = new THREE.HemisphereLight('#c5d9f7', '#1a2232', 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.35);
    keyLight.position.set(1.85, 2.95, 2.55);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 9;
      keyLight.shadow.camera.left = -1.6;
      keyLight.shadow.camera.right = 1.6;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -0.6;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.015;
    }
    scene.add(keyLight);

    // Subtle soft cool fill so eye sockets & nose underside stay sculpted, never crushed black
    const fillLight = new THREE.DirectionalLight('#b4d0f5', 0.68);
    fillLight.position.set(-2.2, 1.8, 1.6);
    scene.add(fillLight);

    // Crisp rim/hair backlight separating silhouette from backdrop
    const rimLight = new THREE.DirectionalLight('#60a5fa', 1.65);
    rimLight.position.set(-1.6, 2.5, -2.1);
    scene.add(rimLight);

    // --- Atmospheric Curved Cyclorama Backdrop ---
    const backdropGeo = new THREE.CylinderGeometry(4.2, 4.2, 5.2, 40, 1, true, Math.PI * 0.58, Math.PI * 0.84);
    backdropGeo.scale(-1, 1, 1); // inward facing
    const initialBackdropTex = createBackdropTexture(merged3d.lighting, clubColor, maxAniso);
    const backdropMat = new THREE.MeshBasicMaterial({
      map: initialBackdropTex,
      fog: false,
      depthWrite: false
    });
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.position.set(0, 1.65, 0);
    scene.add(backdrop);

    // --- Sleek Stepped Showcase Pedestal ---
    const pedestalMat = new THREE.MeshStandardMaterial({ color: '#141d2c', roughness: 0.36, metalness: 0.68 });
    const pedestalGeo = new THREE.CylinderGeometry(0.56, 0.60, 0.05, 56);
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.set(0, -0.025, 0);
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const subBaseGeo = new THREE.CylinderGeometry(0.64, 0.67, 0.036, 56);
    const subBase = new THREE.Mesh(subBaseGeo, new THREE.MeshStandardMaterial({ color: '#0c121e', roughness: 0.52, metalness: 0.5 }));
    subBase.position.set(0, -0.068, 0);
    scene.add(subBase);

    const rimRingMat = new THREE.MeshStandardMaterial({
      color: safeHex(clubColor, '#3b82f6'),
      emissive: safeHex(clubColor, '#3b82f6'),
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.8
    });
    const rimRingGeo = new THREE.TorusGeometry(0.56, 0.0065, 10, 64);
    const rimRing = new THREE.Mesh(rimRingGeo, rimRingMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(0, 0.001, 0);
    scene.add(rimRing);

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.003, 0);
    scene.add(shadowPlane);

    const floorGeo = new THREE.CircleGeometry(6.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#090e18', roughness: 0.82, metalness: 0.18 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.086, 0);
    scene.add(floor);

    // --- Smooth Camera Damping & Alive Idle Animation Loop ---
    let camGoalPos: THREE.Vector3 | null = null;
    let camGoalTarget: THREE.Vector3 | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextBlinkAt = 2.8 + Math.random() * 2.4;
    let blinkProgress = -1; // -1 = open, [0..1] = closing/opening cycle
    let disposed = false;

    const setGoal = (pos: [number, number, number], target: [number, number, number]) => {
      if (isSoftwareGl) {
        camera.position.set(...pos);
        controls.target.set(...target);
        controls.update();
        requestRender();
      } else {
        camGoalPos = new THREE.Vector3(...pos);
        camGoalTarget = new THREE.Vector3(...target);
        requestRender();
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += delta;

      // Smoothly damp camera toward preset goal
      if (camGoalPos && camGoalTarget) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 7.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 7.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 7.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, 7.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, 7.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, 7.5, delta);
        if (camera.position.distanceTo(camGoalPos) < 0.006 && controls.target.distanceTo(camGoalTarget) < 0.004) {
          camera.position.copy(camGoalPos);
          controls.target.copy(camGoalTarget);
          camGoalPos = null;
          camGoalTarget = null;
        }
      }

      // Subtle alive idle breathing, micro head poise & natural periodic blink on GPU
      const ctx = sceneCtxRef.current;
      if (!isSoftwareGl && ctx?.char) {
        const breath = Math.sin(elapsed * 1.45);
        ctx.char.torsoGroup.position.y = 1.00 + breath * 0.0038;
        ctx.char.headMount.rotation.y = Math.sin(elapsed * 0.52) * 0.036;
        ctx.char.headMount.rotation.x = Math.sin(elapsed * 0.37) * 0.014;
        ctx.char.headMount.rotation.z = Math.cos(elapsed * 0.29) * 0.009;

        // Occasional natural blink
        if (blinkProgress < 0 && elapsed >= nextBlinkAt) {
          blinkProgress = 0;
        }
        let blinkAmount = 0;
        if (blinkProgress >= 0) {
          blinkProgress += delta / 0.17;
          if (blinkProgress >= 1) {
            blinkProgress = -1;
            nextBlinkAt = elapsed + 3.1 + Math.random() * 2.8;
            blinkAmount = 0;
          } else {
            blinkAmount = Math.sin(blinkProgress * Math.PI);
          }
        }
        for (const pv of ctx.char.blinkPivots) {
          const openBase = typeof pv.userData.openBase === 'number' ? pv.userData.openBase : 0.16;
          pv.rotation.x = openBase + blinkAmount * (1.12 - openBase);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (!isSoftwareGl || camGoalPos) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      if (!disposed && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    // Cancel camera preset damping immediately when user drags
    controls.addEventListener('start', () => {
      camGoalPos = null;
      camGoalTarget = null;
    });
    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(180, container.clientWidth);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    sceneCtxRef.current = {
      renderer,
      scene,
      camera,
      controls,
      char: null,
      keyLight,
      fillLight,
      rimLight,
      hemiLight,
      pedestalMat,
      rimRingMat,
      backdropMat,
      backdropTex: initialBackdropTex,
      maxAniso,
      requestRender,
      setGoal,
      isSoftwareGl
    };

    const built = buildManagerCharacter(appearance, merged3d, clubColor, maxAniso);
    scene.add(built.group);
    sceneCtxRef.current.char = built;
    requestRender();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      const ctx = sceneCtxRef.current;
      if (ctx) {
        if (ctx.char) {
          scene.remove(ctx.char.group);
          ctx.char.disposables.forEach(d => d.dispose());
        }
        ctx.backdropTex?.dispose();
      }
      backdropGeo.dispose();
      backdropMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      subBaseGeo.dispose();
      (subBase.material as THREE.Material).dispose();
      rimRingGeo.dispose();
      rimRingMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneCtxRef.current = null;
    };
    // Mount WebGL context strictly once per container height/interactivity change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, interactive]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const accent = safeHex(appearance.tieColor || clubColor, '#3b82f6');

    if (merged3d.lighting === 'stadium') {
      ctx.scene.background = new THREE.Color('#040c16');
      ctx.scene.fog = new THREE.Fog('#040c16', 4.8, 11.5);
      ctx.keyLight.color.set('#e8f4ff');
      ctx.keyLight.intensity = 2.65;
      ctx.fillLight.color.set('#38bdf8');
      ctx.fillLight.intensity = 0.62;
      ctx.rimLight.color.set('#7dd3fc');
      ctx.rimLight.intensity = 2.25;
      ctx.hemiLight.intensity = 0.68;
      ctx.pedestalMat.color.set('#112230');
    } else if (merged3d.lighting === 'press') {
      ctx.scene.background = new THREE.Color('#101116');
      ctx.scene.fog = new THREE.Fog('#101116', 4.8, 11.5);
      ctx.keyLight.color.set('#ffebd2');
      ctx.keyLight.intensity = 2.45;
      ctx.fillLight.color.set('#c7d2fe');
      ctx.fillLight.intensity = 0.80;
      ctx.rimLight.color.set('#fbbf24');
      ctx.rimLight.intensity = 1.15;
      ctx.hemiLight.intensity = 0.86;
      ctx.pedestalMat.color.set('#1a1822');
    } else {
      ctx.scene.background = new THREE.Color('#09101c');
      ctx.scene.fog = new THREE.Fog('#09101c', 4.8, 11.5);
      ctx.keyLight.color.set('#fff2e0');
      ctx.keyLight.intensity = 2.35;
      ctx.fillLight.color.set('#b4d0f5');
      ctx.fillLight.intensity = 0.68;
      ctx.rimLight.color.set('#60a5fa');
      ctx.rimLight.intensity = 1.65;
      ctx.hemiLight.intensity = 0.78;
      ctx.pedestalMat.color.set('#141d2c');
    }

    ctx.rimRingMat.color.set(accent);
    ctx.rimRingMat.emissive.set(accent);

    const newBackdropTex = createBackdropTexture(merged3d.lighting, accent, ctx.maxAniso);
    ctx.backdropTex?.dispose();
    ctx.backdropTex = newBackdropTex;
    ctx.backdropMat.map = newBackdropTex;
    ctx.backdropMat.needsUpdate = true;

    if (ctx.char) {
      ctx.scene.remove(ctx.char.group);
      ctx.char.disposables.forEach(d => d.dispose());
    }

    const built = buildManagerCharacter(appearance, merged3d, clubColor, ctx.maxAniso);
    ctx.scene.add(built.group);
    ctx.char = built;
    ctx.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appearance.faceShape,
    appearance.hairStyle,
    appearance.hairColor,
    appearance.skinTone,
    appearance.eyebrowStyle,
    appearance.eyeStyle,
    appearance.eyeColor,
    appearance.expression,
    appearance.beard,
    appearance.glasses,
    appearance.glassesStyle,
    appearance.bodyBuild,
    appearance.outfitStyle,
    appearance.suitColor,
    appearance.shirtColor,
    appearance.hasTie,
    appearance.tieColor,
    appearance.accessory,
    appearance.ageLines,
    merged3d.headWidth,
    merged3d.headHeight,
    merged3d.jawSharpness,
    merged3d.noseSize,
    merged3d.browHeight,
    merged3d.browAngle,
    merged3d.shoulderWidth,
    merged3d.hairVolume,
    merged3d.beardLength,
    merged3d.skinShine,
    merged3d.pose,
    merged3d.lighting,
    clubColor
  ]);

  const presetButtons: Array<{ id: CameraPresetId; label: string }> = [
    { id: 'face', label: '顔' },
    { id: 'bust', label: '上半身' },
    { id: 'angle', label: '斜め' },
    { id: 'profile', label: '横顔' },
    { id: 'full', label: '全身' }
  ];

  return (
    <div className="relative w-full bg-[#09101c] select-none">
      <div
        ref={mountRef}
        style={{ height }}
        className="w-full cursor-grab active:cursor-grabbing"
        aria-label="3D Manager Model Preview"
      />
      {showControls && (
        <div className="flex items-center justify-between gap-1 px-2.5 py-2 bg-[#0a0f18] border-t border-white/[0.08]">
          <div className="flex items-center gap-1 flex-wrap">
            {presetButtons.map(b => (
              <button
                key={b.id}
                type="button"
                onClick={() => applyPreset(b.id)}
                className={`px-2.5 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                  preset === b.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#121926] text-slate-300 hover:bg-[#1a2438]'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => applyPreset('bust')}
            title="視点リセット"
            className="p-1.5 rounded bg-[#121926] text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
