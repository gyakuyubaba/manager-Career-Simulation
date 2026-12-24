import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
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

export interface ManagerAvatar3DHandle {
  /** Renders a clean bust portrait directly from the live 3D model and returns a lightweight WebP/JPEG data URL. */
  captureSnapshot: () => string | null;
}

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
  bust:    { pos: [0.22, 1.56, 1.18], target: [0.0, 1.48, 0.0] },
  angle:   { pos: [0.78, 1.56, 1.04], target: [0.0, 1.46, 0.0] },
  profile: { pos: [1.14, 1.68, 0.14], target: [0.0, 1.65, 0.0] },
  full:    { pos: [0.42, 1.22, 2.75], target: [0.0, 0.94, 0.0] }
};

interface TextureCache {
  skinKey: string; skinSet: TextureSet | null;
  irisKey: string; irisTex: THREE.CanvasTexture | null;
  hairKey: string; hairSet: TextureSet | null;
  suitKey: string; suitSet: TextureSet | null;
  pantsKey: string; pantsSet: TextureSet | null;
  shirtKey: string; shirtSet: TextureSet | null;
  knitKey: string; knitSet: TextureSet | null;
  tieKey: string; tieSet: TextureSet | null;
  leatherSet: TextureSet | null;
  crestKey: string; crestTex: THREE.CanvasTexture | null;
  passKey: string; passTex: THREE.CanvasTexture | null;
  watchDialTex: THREE.CanvasTexture | null;
  backdropKey: string; backdropTex: THREE.CanvasTexture | null;
}

function createEmptyTextureCache(): TextureCache {
  return {
    skinKey: '', skinSet: null,
    irisKey: '', irisTex: null,
    hairKey: '', hairSet: null,
    suitKey: '', suitSet: null,
    pantsKey: '', pantsSet: null,
    shirtKey: '', shirtSet: null,
    knitKey: '', knitSet: null,
    tieKey: '', tieSet: null,
    leatherSet: null,
    crestKey: '', crestTex: null,
    passKey: '', passTex: null,
    watchDialTex: null,
    backdropKey: '', backdropTex: null
  };
}

function disposeTextureSet(set: TextureSet | null) {
  if (!set) return;
  set.map.dispose();
  set.bumpMap.dispose();
  set.roughnessMap.dispose();
}

function disposeTextureCache(cache: TextureCache) {
  disposeTextureSet(cache.skinSet);
  cache.irisTex?.dispose();
  disposeTextureSet(cache.hairSet);
  disposeTextureSet(cache.suitSet);
  disposeTextureSet(cache.pantsSet);
  disposeTextureSet(cache.shirtSet);
  disposeTextureSet(cache.knitSet);
  disposeTextureSet(cache.tieSet);
  disposeTextureSet(cache.leatherSet);
  cache.crestTex?.dispose();
  cache.passTex?.dispose();
  cache.watchDialTex?.dispose();
  cache.backdropTex?.dispose();
}

interface BuiltCharacter {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Builds the sculpted 3D manager using cached PBR textures so geometry sliders
 * (head shape, nose, brow, shoulders, hair volume, pose) rebuild in ~1-3ms with ZERO canvas work.
 */
function buildManagerCharacter(
  app: ManagerAppearanceConfig,
  c3d: Required<Manager3DConfig>,
  clubColor: string,
  maxAniso: number,
  cache: TextureCache
): BuiltCharacter {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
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
  // Quantize skinShine to 0.1 buckets so slider dragging stays instant
  const shineBucket = Math.round(c3d.skinShine * 10) / 10;

  const skinKey = `${skinHex}|${hairHex}|${ageLines}|${beard}|${shineBucket}`;
  if (!cache.skinSet || cache.skinKey !== skinKey) {
    disposeTextureSet(cache.skinSet);
    cache.skinSet = createSkinTextureSet(skinHex, hairHex, ageLines, beard, shineBucket, maxAniso);
    cache.skinKey = skinKey;
  }

  if (!cache.irisTex || cache.irisKey !== eyeHex) {
    cache.irisTex?.dispose();
    cache.irisTex = createIrisTexture(eyeHex, maxAniso);
    cache.irisKey = eyeHex;
  }

  if (!cache.hairSet || cache.hairKey !== hairHex) {
    disposeTextureSet(cache.hairSet);
    cache.hairSet = createHairTextureSet(hairHex, maxAniso);
    cache.hairKey = hairHex;
  }

  const suitKey = `${suitHex}|${outfit}`;
  if (!cache.suitSet || cache.suitKey !== suitKey) {
    disposeTextureSet(cache.suitSet);
    cache.suitSet = createFabricTextureSet(
      suitHex,
      outfit === 'tracksuit' || outfit === 'vest' ? 'nylon' : 'wool',
      maxAniso,
      outfit === 'suit' ? adjustHex(suitHex, 1.48) : undefined,
      outfit === 'vest' ? 3 : 4
    );
    cache.suitKey = suitKey;
  }

  const pantsKey = `${suitHex}|${outfit}`;
  if (!cache.pantsSet || cache.pantsKey !== pantsKey) {
    disposeTextureSet(cache.pantsSet);
    cache.pantsSet = createFabricTextureSet(
      adjustHex(suitHex, outfit === 'vest' ? 0.42 : 0.88),
      outfit === 'tracksuit' ? 'nylon' : 'wool',
      maxAniso,
      undefined,
      3
    );
    cache.pantsKey = pantsKey;
  }

  if (!cache.shirtSet || cache.shirtKey !== shirtHex) {
    disposeTextureSet(cache.shirtSet);
    cache.shirtSet = createFabricTextureSet(shirtHex, 'cotton', maxAniso, undefined, 4);
    cache.shirtKey = shirtHex;
  }

  if (!cache.knitSet || cache.knitKey !== shirtHex) {
    disposeTextureSet(cache.knitSet);
    cache.knitSet = createFabricTextureSet(shirtHex, 'knit', maxAniso, undefined, 3);
    cache.knitKey = shirtHex;
  }

  if (!cache.tieSet || cache.tieKey !== tieHex) {
    disposeTextureSet(cache.tieSet);
    cache.tieSet = createFabricTextureSet(tieHex, 'silk', maxAniso, undefined, 2);
    cache.tieKey = tieHex;
  }

  if (!cache.leatherSet) {
    cache.leatherSet = createLeatherTextureSet('#13161b', maxAniso);
  }

  if (!cache.crestTex || cache.crestKey !== accentHex) {
    cache.crestTex?.dispose();
    cache.crestTex = createCrestTexture(accentHex, maxAniso);
    cache.crestKey = accentHex;
  }

  if (!cache.passTex || cache.passKey !== accentHex) {
    cache.passTex?.dispose();
    cache.passTex = createPressPassTexture(accentHex, maxAniso);
    cache.passKey = accentHex;
  }

  if (!cache.watchDialTex) {
    cache.watchDialTex = createWatchDialTexture(maxAniso);
  }

  const body = buildTailoredBody(
    app,
    c3d.shoulderWidth,
    c3d.pose,
    cache.skinSet,
    cache.suitSet,
    cache.pantsSet,
    cache.shirtSet,
    cache.tieSet,
    cache.knitSet,
    cache.leatherSet,
    cache.crestTex,
    cache.passTex,
    cache.watchDialTex,
    skinHex,
    suitHex,
    shirtHex,
    tieHex,
    accentHex,
    track
  );
  root.add(body.lowerGroup);
  root.add(body.torsoGroup);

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
    cache.skinSet,
    cache.irisTex,
    cache.hairSet,
    suitHex,
    accentHex,
    track
  );
  body.headMount.add(head.headGroup);

  return { group: root, disposables };
}

export const ManagerAvatar3D = React.forwardRef<ManagerAvatar3DHandle, Props>(({
  appearance,
  config3d,
  height = 300,
  interactive = true,
  showControls = true,
  clubColor = '#2563eb'
}, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rebuildRafRef = useRef(0);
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
    texCache: TextureCache;
    maxAniso: number;
    requestRender: () => void;
    renderNow: () => void;
    setGoal: (pos: [number, number, number], target: [number, number, number]) => void;
    isSoftwareGl: boolean;
  } | null>(null);

  const merged3d: Required<Manager3DConfig> = { ...DEFAULT_MANAGER_3D_CONFIG, ...(config3d || {}) };

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return null;
      const { renderer, scene, camera, controls } = ctx;
      const prevPos = camera.position.clone();
      const prevTarget = controls.target.clone();
      try {
        camera.position.set(0.14, 1.62, 0.96);
        controls.target.set(0.0, 1.56, 0.0);
        controls.update();
        renderer.render(scene, camera);

        // Downscale to crisp lightweight 320px portrait so saves stay super small (~12-18KB)
        const src = renderer.domElement;
        const out = document.createElement('canvas');
        const tw = 320;
        const th = Math.max(240, Math.round((src.height / Math.max(1, src.width)) * tw));
        out.width = tw;
        out.height = th;
        const octx = out.getContext('2d');
        if (!octx) return null;
        octx.drawImage(src, 0, 0, tw, th);
        let url = '';
        try {
          url = out.toDataURL('image/webp', 0.80);
        } catch {
          url = out.toDataURL('image/jpeg', 0.82);
        }
        return url && url.startsWith('data:image/') ? url : null;
      } catch {
        return null;
      } finally {
        camera.position.copy(prevPos);
        controls.target.copy(prevTarget);
        controls.update();
        renderer.render(scene, camera);
      }
    }
  }));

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
    const h = Math.max(180, height);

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
      powerPreference: 'default'
    });
    // Cap DPR at 1.5 to slash Retina/mobile fragment cost by ~44% while staying sharp
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Shadows disabled to avoid an extra full-scene pass every frame (contact shadow + 4-point lighting handles depth!)
    renderer.shadowMap.enabled = false;

    const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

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
    scene.environmentIntensity = 0.62;

    const camera = new THREE.PerspectiveCamera(30, width / h, 0.08, 24);
    camera.position.set(...CAMERA_PRESETS.bust.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.bust.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.09;
    controls.enablePan = false;
    controls.enabled = interactive;
    controls.minDistance = 0.56;
    controls.maxDistance = 3.8;
    controls.minPolarAngle = Math.PI * 0.24;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    // --- 4-Point Broadcast Portrait Lighting (Zero shadow-pass cost) ---
    const hemiLight = new THREE.HemisphereLight('#c5d9f7', '#1a2232', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.25);
    keyLight.position.set(1.85, 2.95, 2.55);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#b4d0f5', 0.72);
    fillLight.position.set(-2.2, 1.8, 1.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 1.65);
    rimLight.position.set(-1.6, 2.5, -2.1);
    scene.add(rimLight);

    const texCache = createEmptyTextureCache();
    const initialAccent = safeHex(appearance.tieColor || clubColor, '#3b82f6');
    const backdropKey = `${merged3d.lighting}|${initialAccent}`;
    texCache.backdropTex = createBackdropTexture(merged3d.lighting, initialAccent, maxAniso);
    texCache.backdropKey = backdropKey;

    const backdropGeo = new THREE.CylinderGeometry(4.2, 4.2, 5.2, 24, 1, true, Math.PI * 0.58, Math.PI * 0.84);
    backdropGeo.scale(-1, 1, 1);
    const backdropMat = new THREE.MeshBasicMaterial({
      map: texCache.backdropTex,
      fog: false,
      depthWrite: false
    });
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.position.set(0, 1.65, 0);
    scene.add(backdrop);

    const pedestalMat = new THREE.MeshStandardMaterial({ color: '#141d2c', roughness: 0.36, metalness: 0.68 });
    const pedestalGeo = new THREE.CylinderGeometry(0.56, 0.60, 0.05, 36);
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.set(0, -0.025, 0);
    scene.add(pedestal);

    const rimRingMat = new THREE.MeshStandardMaterial({
      color: initialAccent,
      emissive: initialAccent,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.8
    });
    const rimRingGeo = new THREE.TorusGeometry(0.56, 0.0065, 8, 40);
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

    const floorGeo = new THREE.CircleGeometry(6.0, 32);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#090e18', roughness: 0.82, metalness: 0.18 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.052, 0);
    scene.add(floor);

    // --- Strictly On-Demand Render Loop (0% GPU usage when idle!) ---
    let camGoalPos: THREE.Vector3 | null = null;
    let camGoalTarget: THREE.Vector3 | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let isDragging = false;
    let settleFrames = 0;
    let disposed = false;

    const renderNow = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let needsMore = false;
      if (camGoalPos && camGoalTarget) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 9.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 9.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 9.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, 9.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, 9.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, 9.5, delta);
        if (camera.position.distanceTo(camGoalPos) < 0.008 && controls.target.distanceTo(camGoalTarget) < 0.005) {
          camera.position.copy(camGoalPos);
          controls.target.copy(camGoalTarget);
          camGoalPos = null;
          camGoalTarget = null;
        } else {
          needsMore = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isDragging || settleFrames > 0) {
        if (!isDragging) settleFrames--;
        needsMore = true;
      }

      if (needsMore) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      if (!disposed && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const setGoal = (pos: [number, number, number], target: [number, number, number]) => {
      if (isSoftwareGl) {
        camera.position.set(...pos);
        controls.target.set(...target);
        controls.update();
        renderNow();
      } else {
        camGoalPos = new THREE.Vector3(...pos);
        camGoalTarget = new THREE.Vector3(...target);
        requestRender();
      }
    };

    controls.addEventListener('start', () => {
      camGoalPos = null;
      camGoalTarget = null;
      isDragging = true;
      requestRender();
    });
    controls.addEventListener('end', () => {
      isDragging = false;
      settleFrames = isSoftwareGl ? 0 : 28; // short smooth damping tail, then stops completely at 0% GPU!
      requestRender();
    });
    controls.addEventListener('change', () => {
      if (!isDragging && !camGoalPos) {
        requestRender();
      }
    });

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
      texCache,
      maxAniso,
      requestRender,
      renderNow,
      setGoal,
      isSoftwareGl
    };

    const built = buildManagerCharacter(appearance, merged3d, clubColor, maxAniso, texCache);
    scene.add(built.group);
    sceneCtxRef.current.char = built;
    requestRender();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (rebuildRafRef.current) window.cancelAnimationFrame(rebuildRafRef.current);
      resizeObserver.disconnect();
      controls.dispose();
      const ctx = sceneCtxRef.current;
      if (ctx) {
        if (ctx.char) {
          scene.remove(ctx.char.group);
          ctx.char.disposables.forEach(d => d.dispose());
        }
        disposeTextureCache(ctx.texCache);
      }
      backdropGeo.dispose();
      backdropMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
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
    // Mount WebGL context strictly once per height/interactive configuration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, interactive]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    // Coalesce rapid slider drags into at most 1 geometry rebuild per animation frame
    if (rebuildRafRef.current) window.cancelAnimationFrame(rebuildRafRef.current);
    rebuildRafRef.current = window.requestAnimationFrame(() => {
      rebuildRafRef.current = 0;
      const live = sceneCtxRef.current;
      if (!live) return;

      const accent = safeHex(appearance.tieColor || clubColor, '#3b82f6');
      if (merged3d.lighting === 'stadium') {
        live.scene.background = new THREE.Color('#040c16');
        live.scene.fog = new THREE.Fog('#040c16', 4.8, 11.5);
        live.keyLight.color.set('#e8f4ff');
        live.keyLight.intensity = 2.55;
        live.fillLight.color.set('#38bdf8');
        live.fillLight.intensity = 0.65;
        live.rimLight.color.set('#7dd3fc');
        live.rimLight.intensity = 2.15;
        live.hemiLight.intensity = 0.72;
        live.pedestalMat.color.set('#112230');
      } else if (merged3d.lighting === 'press') {
        live.scene.background = new THREE.Color('#101116');
        live.scene.fog = new THREE.Fog('#101116', 4.8, 11.5);
        live.keyLight.color.set('#ffebd2');
        live.keyLight.intensity = 2.35;
        live.fillLight.color.set('#c7d2fe');
        live.fillLight.intensity = 0.85;
        live.rimLight.color.set('#fbbf24');
        live.rimLight.intensity = 1.15;
        live.hemiLight.intensity = 0.92;
        live.pedestalMat.color.set('#1a1822');
      } else {
        live.scene.background = new THREE.Color('#09101c');
        live.scene.fog = new THREE.Fog('#09101c', 4.8, 11.5);
        live.keyLight.color.set('#fff2e0');
        live.keyLight.intensity = 2.25;
        live.fillLight.color.set('#b4d0f5');
        live.fillLight.intensity = 0.72;
        live.rimLight.color.set('#60a5fa');
        live.rimLight.intensity = 1.65;
        live.hemiLight.intensity = 0.85;
        live.pedestalMat.color.set('#141d2c');
      }

      live.rimRingMat.color.set(accent);
      live.rimRingMat.emissive.set(accent);

      const backdropKey = `${merged3d.lighting}|${accent}`;
      if (!live.texCache.backdropTex || live.texCache.backdropKey !== backdropKey) {
        live.texCache.backdropTex?.dispose();
        live.texCache.backdropTex = createBackdropTexture(merged3d.lighting, accent, live.maxAniso);
        live.texCache.backdropKey = backdropKey;
        live.backdropMat.map = live.texCache.backdropTex;
        live.backdropMat.needsUpdate = true;
      }

      if (live.char) {
        live.scene.remove(live.char.group);
        live.char.disposables.forEach(d => d.dispose());
      }

      const built = buildManagerCharacter(appearance, merged3d, clubColor, live.maxAniso, live.texCache);
      live.scene.add(built.group);
      live.char = built;
      live.renderNow();
    });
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
});

ManagerAvatar3D.displayName = 'ManagerAvatar3D';
