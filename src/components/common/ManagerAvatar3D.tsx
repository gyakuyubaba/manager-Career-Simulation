import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ManagerAppearanceConfig } from './ManagerAvatarSvg';
import { ManagerProfile } from '../../types/game';
import { RotateCcw } from 'lucide-react';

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

function safeHex(val: string | undefined, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) return val.trim();
  return fallback;
}

function adjustHex(hex: string, factor: number): string {
  const clean = safeHex(hex, '#64748b').replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function createSkinCanvasTexture(baseHex: string, ageLines: string, beardStyle: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle subsurface warmth on cheeks
  for (const cx of [0.34, 0.66]) {
    const blush = ctx.createRadialGradient(size * cx, size * 0.56, 8, size * cx, size * 0.56, 68);
    blush.addColorStop(0, 'rgba(205, 92, 86, 0.16)');
    blush.addColorStop(1, 'rgba(205, 92, 86, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine organic skin grain
  ctx.fillStyle = adjustHex(baseHex, 0.88);
  for (let i = 0; i < 650; i++) {
    ctx.globalAlpha = 0.05;
    ctx.fillRect((i * 73) % size, (i * 139 + 17) % size, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Age lines (forehead creases & nasolabial folds)
  if (ageLines === 'subtle' || ageLines === 'veteran') {
    const strong = ageLines === 'veteran';
    ctx.strokeStyle = adjustHex(baseHex, 0.66);
    ctx.lineCap = 'round';
    ctx.globalAlpha = strong ? 0.36 : 0.2;
    ctx.lineWidth = strong ? 2.6 : 1.7;
    for (let i = 0; i < (strong ? 3 : 2); i++) {
      const y = size * (0.24 + i * 0.032);
      ctx.beginPath();
      ctx.moveTo(size * 0.34, y);
      ctx.quadraticCurveTo(size * 0.5, y - 5, size * 0.66, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(size * 0.42, size * 0.54);
    ctx.quadraticCurveTo(size * 0.38, size * 0.63, size * 0.40, size * 0.70);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.58, size * 0.54);
    ctx.quadraticCurveTo(size * 0.62, size * 0.63, size * 0.60, size * 0.70);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Stubble shading directly on lower face
  if (beardStyle === 'stubble' || beardStyle === 'chinstrap') {
    const grd = ctx.createLinearGradient(0, size * 0.60, 0, size * 0.90);
    grd.addColorStop(0, 'rgba(28, 24, 22, 0)');
    grd.addColorStop(0.55, 'rgba(28, 24, 22, 0.22)');
    grd.addColorStop(1, 'rgba(28, 24, 22, 0.30)');
    ctx.fillStyle = grd;
    ctx.fillRect(size * 0.22, size * 0.60, size * 0.56, size * 0.32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIrisTexture(irisHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#f3f5f8';
  ctx.fillRect(0, 0, size, size);

  const scleraGrd = ctx.createRadialGradient(c, c, 28, c, c, c * 0.98);
  scleraGrd.addColorStop(0, 'rgba(255,255,255,0)');
  scleraGrd.addColorStop(1, 'rgba(130,145,165,0.22)');
  ctx.fillStyle = scleraGrd;
  ctx.fillRect(0, 0, size, size);

  const irisR = size * 0.24;
  const irisGrd = ctx.createRadialGradient(c, c, irisR * 0.25, c, c, irisR);
  irisGrd.addColorStop(0, adjustHex(irisHex, 1.38));
  irisGrd.addColorStop(0.75, irisHex);
  irisGrd.addColorStop(1, adjustHex(irisHex, 0.44));
  ctx.fillStyle = irisGrd;
  ctx.beginPath();
  ctx.arc(c, c, irisR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.arc(c, c, irisR * 0.46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(c - irisR * 0.36, c - irisR * 0.38, irisR * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(c + irisR * 0.28, c + irisR * 0.24, irisR * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFabricTexture(baseHex: string, stripeHex?: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = adjustHex(baseHex, 1.15);
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  if (stripeHex) {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = stripeHex;
    for (let x = 0; x < size; x += 24) {
      ctx.fillRect(x, 0, 2, size);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildManagerCharacter(
  app: ManagerAppearanceConfig,
  c3d: Required<Manager3DConfig>,
  clubColor: string
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const root = new THREE.Group();

  const skinHex = safeHex(app.skinTone, '#ecc29f');
  const hairHex = safeHex(app.hairColor, '#1f2329');
  const eyeHex = safeHex(app.eyeColor, '#3a2618');
  const suitHex = safeHex(app.suitColor, '#1e3a5f');
  const shirtHex = safeHex(app.shirtColor, '#f8fafc');
  const tieHex = safeHex(app.tieColor, '#38bdf8');
  const accentHex = safeHex(app.tieColor || clubColor, '#2563eb');
  const ageLines = app.ageLines || 'subtle';
  const beard = app.beard || 'none';
  const outfit = app.outfitStyle || 'suit';
  const glassesStyle = app.glassesStyle ?? (app.glasses ? 'square' : 'none');
  const accessory = app.accessory || 'none';

  const skinTex = track(createSkinCanvasTexture(skinHex, ageLines, beard));
  const irisTex = track(createIrisTexture(eyeHex));
  const suitTex = track(createFabricTexture(suitHex, adjustHex(suitHex, 1.45)));
  const pantsTex = track(createFabricTexture(adjustHex(suitHex, 0.85)));

  const skinRough = Math.max(0.42, 0.78 - c3d.skinShine * 0.34);
  const skinMat = track(new THREE.MeshStandardMaterial({ map: skinTex, roughness: skinRough, metalness: 0.02 }));
  const earMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(skinHex, 0.94), roughness: skinRough + 0.05, metalness: 0.02 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.62, metalness: 0.08 }));
  const beardMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(hairHex, 0.92), roughness: 0.76, metalness: 0.04 }));
  const suitMat = track(new THREE.MeshStandardMaterial({ map: suitTex, roughness: 0.84, metalness: 0.04 }));
  const suitTrimMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(suitHex, 0.72), roughness: 0.72, metalness: 0.1 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.86, metalness: 0.04 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78, metalness: 0.02 }));
  const tieMat = track(new THREE.MeshStandardMaterial({ color: tieHex, roughness: 0.40, metalness: 0.16 }));
  const metalMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.24, metalness: 0.92 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.32, metalness: 0.18 }));
  const accentMat = track(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.44, metalness: 0.18 }));

  const buildFactor = app.bodyBuild === 'slim' ? 0.90 : app.bodyBuild === 'broad' ? 1.13 : 1.0;
  const torsoWidthScale = buildFactor * c3d.shoulderWidth;

  // --- Grounded Legs & Shoes (y = 0 sole bottom) ---
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.115 * buildFactor, 0.095 * buildFactor, 0.82, 18)),
      pantsMat
    );
    leg.position.set(side * 0.135 * buildFactor, 0.46, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    root.add(leg);

    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.145, 0.085, 0.26)), shoeMat);
    shoe.position.set(side * 0.135 * buildFactor, 0.0425, 0.045);
    shoe.castShadow = true;
    root.add(shoe);

    const toeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.073, 14, 10)), shoeMat);
    toeCap.scale.set(1.0, 0.58, 1.05);
    toeCap.position.set(side * 0.135 * buildFactor, 0.04, 0.145);
    root.add(toeCap);
  }

  // --- Pelvis & Belt ---
  const pelvis = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24 * torsoWidthScale, 0.22 * buildFactor, 0.19, 22)),
    pantsMat
  );
  pelvis.scale.set(1.0, 1.0, 0.72);
  pelvis.position.set(0, 0.90, 0);
  pelvis.castShadow = true;
  root.add(pelvis);

  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.246 * torsoWidthScale, 0.246 * torsoWidthScale, 0.042, 24)),
    shoeMat
  );
  belt.scale.set(1.0, 1.0, 0.73);
  belt.position.set(0, 0.98, 0);
  root.add(belt);

  const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.044, 0.025)), metalMat);
  buckle.position.set(0, 0.98, 0.18 * torsoWidthScale);
  root.add(buckle);

  // --- Torso & Outfit ---
  const torso = new THREE.Group();
  torso.position.set(0, 1.24, 0);

  const chest = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.29 * torsoWidthScale, 0.23 * torsoWidthScale, 0.54, 24)),
    outfit === 'vest' ? shirtMat : suitMat
  );
  chest.scale.set(1.0, 1.0, 0.70);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.145 * buildFactor, 18, 14)),
      outfit === 'vest' ? shirtMat : suitMat
    );
    shoulder.scale.set(1.05, 0.92, 0.92);
    shoulder.position.set(side * 0.275 * torsoWidthScale, 0.22, 0);
    shoulder.castShadow = true;
    torso.add(shoulder);
  }

  if (outfit === 'suit') {
    const shirtFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.17 * torsoWidthScale, 0.34, 0.04)), shirtMat);
    shirtFront.position.set(0, 0.11, 0.18);
    torso.add(shirtFront);

    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.36, 0.032)), suitTrimMat);
      lapel.position.set(side * 0.098 * torsoWidthScale, 0.11, 0.195);
      lapel.rotation.z = side * 0.21;
      lapel.rotation.y = -side * 0.18;
      torso.add(lapel);
    }

    if (app.hasTie) {
      const knot = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.045, 0.03)), tieMat);
      knot.position.set(0, 0.22, 0.205);
      knot.rotation.z = Math.PI / 4;
      torso.add(knot);
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.26, 0.02)), tieMat);
      blade.position.set(0, 0.08, 0.204);
      torso.add(blade);
    }

    for (let i = 0; i < 2; i++) {
      const btn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 10)), metalMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, -0.09 - i * 0.085, 0.186);
      torso.add(btn);
    }

    const sq = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.032, 0.016)), accentMat);
    sq.position.set(0.145 * torsoWidthScale, 0.12, 0.186);
    sq.rotation.z = -0.14;
    torso.add(sq);
  } else if (outfit === 'turtleneck') {
    const innerMat = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.90 }));
    const turtleFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.175 * torsoWidthScale, 0.42, 0.04)), innerMat);
    turtleFront.position.set(0, 0.09, 0.18);
    torso.add(turtleFront);
    const turtleNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.098, 0.112, 0.11, 20)), innerMat);
    turtleNeck.position.set(0, 0.305, 0);
    torso.add(turtleNeck);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.38, 0.032)), suitTrimMat);
      lapel.position.set(side * 0.105 * torsoWidthScale, 0.10, 0.192);
      lapel.rotation.z = side * 0.18;
      torso.add(lapel);
    }
  } else if (outfit === 'vest') {
    const vest = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.26 * torsoWidthScale, 0.235 * torsoWidthScale, 0.48, 22)),
      suitMat
    );
    vest.scale.set(1.0, 1.0, 0.78);
    vest.position.set(0, -0.01, 0);
    torso.add(vest);
    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.48, 0.02)), metalMat);
    zip.position.set(0, 0, 0.205);
    torso.add(zip);
  } else {
    // Tracksuit
    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.50, 0.022)), metalMat);
    zip.position.set(0, 0.01, 0.205);
    torso.add(zip);
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.024, 0.16)), accentMat);
      stripe.position.set(side * 0.225 * torsoWidthScale, 0.26, 0);
      torso.add(stripe);
    }
    const crest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 16)), accentMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0.115 * torsoWidthScale, 0.125, 0.185);
    torso.add(crest);
  }

  if (accessory === 'badge') {
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.34, 0.012)), accentMat);
      strap.position.set(side * 0.06, 0.12, 0.208);
      strap.rotation.z = side * 0.22;
      torso.add(strap);
    }
    const pass = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.10, 0.01)), shirtMat);
    pass.position.set(0, -0.06, 0.214);
    torso.add(pass);
  } else if (accessory === 'scarf') {
    const scarfRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.135, 0.045, 14, 26)), accentMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.12;
    scarfRing.position.set(0, 0.26, 0.01);
    torso.add(scarfRing);
    const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.34, 0.032)), accentMat);
    tail.position.set(0.09, 0.09, 0.208);
    tail.rotation.z = -0.1;
    torso.add(tail);
  }

  root.add(torso);

  // --- Arms & Hands (Pose-driven) ---
  const armMat = outfit === 'vest' ? shirtMat : suitMat;
  for (const side of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.315 * torsoWidthScale, 1.44, 0);

    const upperArm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.088 * buildFactor, 0.075 * buildFactor, 0.34, 16)),
      armMat
    );
    upperArm.position.set(0, -0.16, 0);
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.32, 0);

    const forearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.072 * buildFactor, 0.056 * buildFactor, 0.30, 14)),
      armMat
    );
    forearm.position.set(0, -0.14, 0);
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 12, 12)), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.set(0, -0.31, 0);
    elbowPivot.add(hand);

    if (c3d.pose === 'arms_crossed') {
      armPivot.rotation.x = -0.58;
      armPivot.rotation.z = side * 0.20;
      elbowPivot.rotation.x = -0.78;
      elbowPivot.rotation.z = -side * 1.18;
      elbowPivot.rotation.y = side * (side === 1 ? -0.25 : 0.12);
      if (side === 1) elbowPivot.position.z += 0.04;
    } else if (c3d.pose === 'pointing' && side === 1) {
      armPivot.rotation.x = -1.25;
      armPivot.rotation.z = 0.28;
      elbowPivot.rotation.x = -0.32;
      elbowPivot.rotation.z = -0.12;
    } else {
      armPivot.rotation.z = side * 0.12;
      elbowPivot.rotation.x = -0.18;
    }

    armPivot.add(elbowPivot);
    root.add(armPivot);
  }

  // --- Neck & Head ---
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.104, 0.18, 18)), skinMat);
  neck.position.set(0, 1.56, -0.01);
  neck.castShadow = true;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.78, 0.01);

  const faceShapeScale = (() => {
    switch (app.faceShape) {
      case 'round': return { x: 1.07, y: 0.96, z: 1.02 };
      case 'square': return { x: 1.04, y: 0.98, z: 0.98 };
      case 'diamond': return { x: 0.93, y: 1.07, z: 0.96 };
      default: return { x: 0.98, y: 1.02, z: 1.0 }; // oval
    }
  })();
  const hw = faceShapeScale.x * c3d.headWidth;
  const hh = faceShapeScale.y * c3d.headHeight;
  const hd = faceShapeScale.z;

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.185, 32, 26)), skinMat);
  cranium.scale.set(hw, hh, hd);
  cranium.rotation.y = -Math.PI / 2;
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const jawW = (app.faceShape === 'square' ? 0.140 : app.faceShape === 'diamond' ? 0.095 : 0.112) * hw * (1 - c3d.jawSharpness * 0.15);
  const jaw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135 * hw, jawW, 0.125 * hh, 20)), skinMat);
  jaw.scale.set(1.0, 1.0, 0.88 * hd);
  jaw.position.set(0, -0.105 * hh, 0.025);
  jaw.castShadow = true;
  headGroup.add(jaw);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 12, 10)), earMat);
    ear.scale.set(0.45, 1.15, 0.78);
    ear.position.set(side * 0.182 * hw, -0.005, -0.01);
    headGroup.add(ear);
  }

  if (accessory === 'earpiece') {
    const earpiece = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.042, 0.03)), metalMat);
    earpiece.position.set(0.195 * hw, -0.01, 0.01);
    headGroup.add(earpiece);
    const mic = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8)), metalMat);
    mic.rotation.z = Math.PI / 2 - 0.35;
    mic.rotation.y = 0.6;
    mic.position.set(0.13 * hw, -0.055, 0.105);
    headGroup.add(mic);
  }

  const noseScale = c3d.noseSize;
  const noseBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.032 * noseScale, 0.072 * noseScale, 0.048 * noseScale)), earMat);
  noseBridge.position.set(0, -0.008, 0.188 * hd);
  noseBridge.rotation.x = -0.22;
  headGroup.add(noseBridge);
  const noseTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.025 * noseScale, 12, 10)), earMat);
  noseTip.scale.set(1.15, 0.8, 1.0);
  noseTip.position.set(0, -0.042, 0.205 * hd);
  headGroup.add(noseTip);

  const eyeMat = track(new THREE.MeshStandardMaterial({ map: irisTex, roughness: 0.14, metalness: 0.04 }));
  const eyeStyle = app.eyeStyle || 'standard';
  const eyeY = 0.036 * hh;
  for (const side of [-1, 1]) {
    const eyeball = new THREE.Mesh(track(new THREE.SphereGeometry(0.029, 18, 14)), eyeMat);
    eyeball.position.set(side * 0.064 * hw, eyeY, 0.163 * hd);
    eyeball.rotation.y = -Math.PI / 2;
    headGroup.add(eyeball);

    const lidH = eyeStyle === 'narrow' ? 0.018 : eyeStyle === 'focused' ? 0.014 : 0.010;
    const lid = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, lidH, 0.026)), earMat);
    lid.position.set(side * 0.064 * hw, eyeY + 0.021, 0.178 * hd);
    lid.rotation.z = eyeStyle === 'focused' ? -side * 0.16 : eyeStyle === 'gentle' ? side * 0.10 : 0;
    headGroup.add(lid);
  }

  const browStyle = app.eyebrowStyle || 'natural';
  const browThickness = browStyle === 'soft' ? 0.011 : browStyle === 'thick' ? 0.025 : 0.017;
  const browWidth = browStyle === 'soft' ? 0.066 : 0.075;
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(browWidth, browThickness, 0.022)), hairMat);
    const styleAngle = browStyle === 'sharp' ? -side * 0.24 : browStyle === 'arched' ? side * 0.15 : 0;
    brow.position.set(side * 0.066 * hw, eyeY + 0.052 + c3d.browHeight * 0.022, 0.180 * hd);
    brow.rotation.z = styleAngle + -side * c3d.browAngle * 0.28;
    headGroup.add(brow);
  }

  const expr = app.expression || 'calm';
  const mouthMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(skinHex, 0.62), roughness: 0.65 }));
  if (expr === 'smile') {
    const smile = new THREE.Mesh(track(new THREE.TorusGeometry(0.036, 0.0085, 8, 16, Math.PI)), mouthMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.092 * hh, 0.178 * hd);
    headGroup.add(smile);
    const teeth = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.012, 0.012)), shirtMat);
    teeth.position.set(0, -0.098 * hh, 0.176 * hd);
    headGroup.add(teeth);
  } else {
    const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, expr === 'determined' ? 0.013 : 0.011, 0.016)), mouthMat);
    lip.position.set(0, -0.102 * hh, 0.178 * hd);
    if (expr === 'smirk') {
      lip.rotation.z = 0.11;
      lip.position.x = 0.008;
    } else if (expr === 'determined') {
      lip.rotation.z = -0.02;
    }
    headGroup.add(lip);
  }

  // Beard
  const bLen = c3d.beardLength;
  if (beard === 'full' || beard === 'chinstrap') {
    const bh = (beard === 'full' ? 0.112 : 0.056) * bLen;
    const beardMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145 * hw, 0.108 * hw, bh, 20)), beardMat);
    beardMesh.scale.set(1.0, 1.0, 0.94 * hd);
    beardMesh.position.set(0, -0.125 * hh - (bh - 0.07) * 0.25, 0.055);
    headGroup.add(beardMesh);
  }
  if (beard === 'goatee' || beard === 'full') {
    const gPatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.088 * hw, 0.064 * bLen, 0.058)), beardMat);
    gPatch.position.set(0, -0.142 * hh, 0.155 * hd);
    headGroup.add(gPatch);
  }
  if (beard === 'mustache' || beard === 'goatee' || beard === 'full') {
    const stache = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.022 * Math.min(1.4, bLen), 0.028)), beardMat);
    stache.position.set(0, -0.072 * hh, 0.19 * hd);
    headGroup.add(stache);
  }

  // Glasses / Sunglasses
  if (glassesStyle !== 'none') {
    const isSun = glassesStyle === 'sunglasses';
    const frameHex = glassesStyle === 'rimless' ? '#94a3b8' : '#181c24';
    const frameMat = track(new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.26, metalness: glassesStyle === 'rimless' ? 0.85 : 0.35 }));
    const lensMat = track(new THREE.MeshPhysicalMaterial({
      color: isSun ? '#0f172a' : '#dbeafe',
      roughness: 0.08,
      metalness: isSun ? 0.55 : 0.1,
      transparent: true,
      opacity: isSun ? 0.88 : 0.22
    }));
    for (const side of [-1, 1]) {
      const fx = side * 0.064 * hw;
      const fy = eyeY;
      const fz = 0.198 * hd;
      if (glassesStyle === 'round') {
        const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.043, 0.0055, 8, 24)), frameMat);
        rim.position.set(fx, fy, fz);
        headGroup.add(rim);
        const lens = new THREE.Mesh(track(new THREE.CircleGeometry(0.041, 20)), lensMat);
        lens.position.set(fx, fy, fz - 0.002);
        headGroup.add(lens);
      } else {
        const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.092, 0.008, 0.012)), frameMat);
        topBar.position.set(fx, fy + 0.028, fz);
        headGroup.add(topBar);
        if (glassesStyle !== 'rimless') {
          const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.092, 0.007, 0.012)), frameMat);
          botBar.position.set(fx, fy - 0.028, fz);
          const leftBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.062, 0.012)), frameMat);
          leftBar.position.set(fx - 0.042, fy, fz);
          const rightBar = leftBar.clone();
          rightBar.position.x = fx + 0.042;
          headGroup.add(botBar, leftBar, rightBar);
        }
        const lens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.082, 0.052)), lensMat);
        lens.position.set(fx, fy, fz + (isSun ? 0.005 : 0.0));
        headGroup.add(lens);
      }
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.009, 0.21)), frameMat);
      arm.position.set(side * 0.145 * hw, fy + 0.01, 0.095);
      arm.rotation.y = side * -0.18;
      headGroup.add(arm);
    }
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.009, 0.012)), frameMat);
    bridge.position.set(0, eyeY + 0.006, 0.198 * hd);
    headGroup.add(bridge);
  }

  // Hair (10 styles matched to ManagerHairStyle)
  const hs = app.hairStyle || 'short';
  const hv = c3d.hairVolume;
  const hairGroup = new THREE.Group();
  if (hs !== 'bald') {
    const capR = 0.19 * (hs === 'buzz' ? 0.995 : 1.02 * (0.94 + hv * 0.06));
    const cap = new THREE.Mesh(
      track(new THREE.SphereGeometry(capR, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      hairMat
    );
    cap.scale.set(hw, hh, hd);
    cap.rotation.x = -0.18;
    cap.position.set(0, 0.025 * hh, -0.012);
    hairGroup.add(cap);

    if (hs !== 'buzz' && hs !== 'sidefade') {
      const backHair = new THREE.Mesh(track(new THREE.SphereGeometry(0.188 * (0.92 + hv * 0.06), 20, 14)), hairMat);
      backHair.scale.set(hw * 0.96, hh * 0.92, hd * 0.94);
      backHair.position.set(0, 0.01, -0.048);
      hairGroup.add(backHair);
    }

    if (hs === 'slicked' || hs === 'mohawk') {
      const ridge = new THREE.Mesh(track(new THREE.BoxGeometry((hs === 'mohawk' ? 0.11 : 0.22) * hw, 0.095 * hv, 0.20 * hd)), hairMat);
      ridge.position.set(0, 0.165 * hh, 0.065);
      ridge.rotation.x = hs === 'mohawk' ? -0.18 : -0.58;
      hairGroup.add(ridge);
    } else if (hs === 'curly') {
      for (let i = 0; i < 12; i++) {
        const theta = (i / 12) * Math.PI * 2;
        const puff = new THREE.Mesh(track(new THREE.SphereGeometry(0.064 * hv, 12, 10)), hairMat);
        puff.position.set(
          Math.cos(theta) * 0.12 * hw,
          0.145 * hh + (i % 3) * 0.022 * hv,
          Math.sin(theta) * 0.105 * hd
        );
        hairGroup.add(puff);
      }
    } else if (hs === 'spiky') {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.042 * hv, 0.12 * hv, 8)), hairMat);
        spike.position.set(i * 0.05 * hw, 0.195 * hh, 0.04 + Math.abs(i) * -0.012);
        spike.rotation.z = -i * 0.18;
        spike.rotation.x = 0.22;
        hairGroup.add(spike);
      }
    } else if (hs === 'parted' || hs === 'sidefade') {
      const wave = new THREE.Mesh(track(new THREE.BoxGeometry(0.24 * hw, 0.072 * hv, 0.13 * hd)), hairMat);
      wave.position.set(0.025, 0.155 * hh, 0.115 * hd);
      wave.rotation.z = -0.18;
      wave.rotation.x = 0.25;
      hairGroup.add(wave);
    } else if (hs === 'long') {
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055 * hv, 0.042 * hv, 0.28, 12)), hairMat);
        lock.position.set(side * 0.165 * hw, -0.04, -0.04);
        hairGroup.add(lock);
      }
    }
  }

  if (accessory === 'cap') {
    const capMat = track(new THREE.MeshStandardMaterial({ color: adjustHex(suitHex, 0.9), roughness: 0.72 }));
    const dome = new THREE.Mesh(track(new THREE.SphereGeometry(0.198, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)), capMat);
    dome.scale.set(hw, hh * 0.95, hd * 1.02);
    dome.position.set(0, 0.045 * hh, 0);
    headGroup.add(dome);
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17 * hw, 0.18 * hw, 0.018, 20, 1, false, -Math.PI / 2, Math.PI)), accentMat);
    brim.position.set(0, 0.068 * hh, 0.14 * hd);
    brim.rotation.x = 0.15;
    headGroup.add(brim);
  }

  headGroup.add(hairGroup);
  root.add(headGroup);

  return { group: root, disposables };
}

export const ManagerAvatar3D: React.FC<Props> = ({
  appearance,
  config3d,
  height = 280,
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
    charGroup: THREE.Group | null;
    charDisposables: Array<{ dispose: () => void }>;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    pedestalMat: THREE.MeshStandardMaterial;
    requestRender: () => void;
    isSoftwareGl: boolean;
  } | null>(null);

  const merged3d: Required<Manager3DConfig> = { ...DEFAULT_MANAGER_3D_CONFIG, ...(config3d || {}) };

  const applyPreset = (p: CameraPresetId) => {
    setPreset(p);
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { camera, controls, requestRender } = ctx;
    if (p === 'face') {
      camera.position.set(0.08, 1.79, 0.92);
      controls.target.set(0, 1.75, 0.02);
    } else if (p === 'bust') {
      camera.position.set(0.28, 1.62, 1.62);
      controls.target.set(0, 1.48, 0);
    } else if (p === 'angle') {
      camera.position.set(0.95, 1.62, 1.38);
      controls.target.set(0, 1.48, 0);
    } else if (p === 'profile') {
      camera.position.set(1.52, 1.74, 0.16);
      controls.target.set(0, 1.70, 0);
    } else {
      camera.position.set(0.45, 1.32, 3.15);
      controls.target.set(0, 0.96, 0);
    }
    controls.update();
    requestRender();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(160, container.clientWidth || 320);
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
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1320');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(32, width / h, 0.1, 40);
    camera.position.set(0.28, 1.62, 1.62);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.48, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enabled = interactive;
    controls.minDistance = 0.75;
    controls.maxDistance = 4.5;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    const hemiLight = new THREE.HemisphereLight('#c7d9f2', '#172030', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2df', 2.15);
    keyLight.position.set(2.4, 3.6, 3.1);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 3;
      keyLight.shadow.camera.bottom = -1;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#5ea3ff', 1.45);
    rimLight.position.set(-2.5, 2.5, -2.2);
    scene.add(rimLight);

    const pedestalMat = new THREE.MeshStandardMaterial({ color: '#141d2e', roughness: 0.42, metalness: 0.65 });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.08, 48), pedestalMat);
    pedestal.position.set(0, -0.04, 0);
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.012, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.25, metalness: 0.85 })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(0, 0.002, 0);
    scene.add(rimRing);

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.004, 0);
    scene.add(shadowPlane);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 48),
      new THREE.MeshStandardMaterial({ color: '#0b101b', roughness: 0.86, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.082, 0);
    scene.add(floor);

    let rafId = 0;
    const renderFrame = () => {
      rafId = 0;
      renderer.render(scene, camera);
    };
    const requestRender = () => {
      if (!rafId) rafId = window.requestAnimationFrame(renderFrame);
    };

    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(160, container.clientWidth);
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
      charGroup: null,
      charDisposables: [],
      keyLight,
      rimLight,
      hemiLight,
      pedestalMat,
      requestRender,
      isSoftwareGl
    };

    const built = buildManagerCharacter(appearance, merged3d, clubColor);
    scene.add(built.group);
    sceneCtxRef.current.charGroup = built.group;
    sceneCtxRef.current.charDisposables = built.disposables;
    requestRender();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      const ctx = sceneCtxRef.current;
      if (ctx) {
        if (ctx.charGroup) scene.remove(ctx.charGroup);
        ctx.charDisposables.forEach(d => d.dispose());
      }
      shadowTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneCtxRef.current = null;
    };
    // Mount WebGL context strictly once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, interactive]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    if (merged3d.lighting === 'stadium') {
      ctx.scene.background = new THREE.Color('#06111c');
      ctx.keyLight.color.set('#e8f4ff');
      ctx.keyLight.intensity = 2.45;
      ctx.rimLight.color.set('#38bdf8');
      ctx.rimLight.intensity = 2.0;
      ctx.hemiLight.intensity = 0.72;
      ctx.pedestalMat.color.set('#12242c');
    } else if (merged3d.lighting === 'press') {
      ctx.scene.background = new THREE.Color('#131116');
      ctx.keyLight.color.set('#ffebd2');
      ctx.keyLight.intensity = 2.35;
      ctx.rimLight.color.set('#93c5fd');
      ctx.rimLight.intensity = 1.15;
      ctx.hemiLight.intensity = 1.05;
      ctx.pedestalMat.color.set('#1d1924');
    } else {
      ctx.scene.background = new THREE.Color('#0c1320');
      ctx.keyLight.color.set('#fff2df');
      ctx.keyLight.intensity = 2.15;
      ctx.rimLight.color.set('#5ea3ff');
      ctx.rimLight.intensity = 1.45;
      ctx.hemiLight.intensity = 0.95;
      ctx.pedestalMat.color.set('#141d2e');
    }

    if (ctx.charGroup) {
      ctx.scene.remove(ctx.charGroup);
    }
    ctx.charDisposables.forEach(d => d.dispose());

    const built = buildManagerCharacter(appearance, merged3d, clubColor);
    ctx.scene.add(built.group);
    ctx.charGroup = built.group;
    ctx.charDisposables = built.disposables;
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
    <div className="relative w-full bg-[#0c1320] select-none">
      <div
        ref={mountRef}
        style={{ height }}
        className="w-full cursor-grab active:cursor-grabbing"
        aria-label="3D Manager Model Preview"
      />
      {showControls && (
        <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-[#0a0f18] border-t border-white/[0.08]">
          <div className="flex items-center gap-1 flex-wrap">
            {presetButtons.map(b => (
              <button
                key={b.id}
                type="button"
                onClick={() => applyPreset(b.id)}
                className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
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
            className="p-1 rounded bg-[#121926] text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
