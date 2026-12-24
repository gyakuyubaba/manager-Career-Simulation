import * as THREE from 'three';

export function safeHex(val: string | undefined, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) return val.trim();
  return fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = safeHex(hex, '#64748b').replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

export function adjustHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function applyAniso(tex: THREE.CanvasTexture, maxAniso: number, isColor: boolean, repeatX = 1, repeatY = 1) {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates anatomically aligned skin albedo + micro-pore bump + T-zone roughness maps.
 * Head geometry maps u=0.5 straight to +Z (front face center), v=0 at chin/bottom to v=1 at crown.
 */
export function createSkinTextureSet(
  baseHex: string,
  hairHex: string,
  ageLines: string,
  beardStyle: string,
  skinShine: number,
  maxAniso: number
): TextureSet {
  const size = 512;
  const rng = mulberry32(1337);

  // --- Albedo ---
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;

  c.fillStyle = baseHex;
  c.fillRect(0, 0, size, size);

  // Vertical skin warmth gradient (slightly warmer upper face, slightly darker under chin/neck)
  const vGrd = c.createLinearGradient(0, 0, 0, size);
  vGrd.addColorStop(0.0, 'rgba(255, 232, 195, 0.08)'); // forehead highlight
  vGrd.addColorStop(0.38, 'rgba(255, 210, 180, 0.03)');
  vGrd.addColorStop(0.68, 'rgba(130, 88, 66, 0.09)'); // lower jaw/beard zone slightly cooler
  vGrd.addColorStop(0.86, 'rgba(72, 42, 30, 0.28)'); // under-chin AO
  vGrd.addColorStop(1.0, 'rgba(48, 28, 22, 0.36)');
  c.fillStyle = vGrd;
  c.fillRect(0, 0, size, size);

  // Subtle subsurface warmth on cheekbones (u around 0.415 and 0.585, v around 0.47 from top => y = 0.53)
  const drawSoftBlob = (cx: number, cy: number, rx: number, ry: number, color: string, alpha: number) => {
    c.save();
    c.translate(cx * size, cy * size);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 1, 0, 0, rx * size);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx * size, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };

  // Forehead warm zone
  drawSoftBlob(0.5, 0.34, 0.11, 0.055, '#ffd9bc', 0.12);
  // Subtle forehead temple AO
  drawSoftBlob(0.35, 0.38, 0.06, 0.08, '#5a3324', 0.10);
  drawSoftBlob(0.65, 0.38, 0.06, 0.08, '#5a3324', 0.10);

  // Healthy rosy cheeks (subsurface scattering feel)
  drawSoftBlob(0.415, 0.54, 0.065, 0.05, '#d15a56', 0.18);
  drawSoftBlob(0.585, 0.54, 0.065, 0.05, '#d15a56', 0.18);

  // Nose bridge warm glow + tip blush
  drawSoftBlob(0.5, 0.52, 0.025, 0.045, '#d8665d', 0.14);
  drawSoftBlob(0.5, 0.56, 0.028, 0.015, '#3b1e16', 0.22); // under-nose AO

  // Eye socket ambient occlusion (crucial for realistic depth!)
  drawSoftBlob(0.445, 0.455, 0.040, 0.030, '#46261d', 0.25);
  drawSoftBlob(0.555, 0.455, 0.040, 0.030, '#46261d', 0.25);
  // Subtle tear-trough / lower eye shade
  drawSoftBlob(0.445, 0.482, 0.030, 0.012, '#6b4340', 0.14);
  drawSoftBlob(0.555, 0.482, 0.030, 0.012, '#6b4340', 0.14);

  // Philtrum & under-lip shadow
  drawSoftBlob(0.5, 0.59, 0.011, 0.022, '#5c3324', 0.16);
  drawSoftBlob(0.5, 0.655, 0.032, 0.015, '#4c261b', 0.20);
  // Chin center highlight
  drawSoftBlob(0.5, 0.70, 0.036, 0.025, '#ffe5cd', 0.10);

  // Back of neck gentle shading
  drawSoftBlob(0.0, 0.75, 0.22, 0.14, '#3a2018', 0.18);
  drawSoftBlob(1.0, 0.75, 0.22, 0.14, '#3a2018', 0.18);

  // Organic skin mottling / freckles / capillary variation
  for (let i = 0; i < 480; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.5;
    c.fillStyle = rng() > 0.5 ? adjustHex(baseHex, 0.90) : adjustHex(baseHex, 1.07);
    c.globalAlpha = 0.035 + rng() * 0.04;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // Age lines (forehead creases, crow's feet, nasolabial folds)
  if (ageLines === 'subtle' || ageLines === 'veteran') {
    const strong = ageLines === 'veteran';
    c.strokeStyle = adjustHex(baseHex, 0.56);
    c.lineCap = 'round';
    c.globalAlpha = strong ? 0.34 : 0.16;
    c.lineWidth = strong ? 2.1 : 1.3;
    const count = strong ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const y = size * (0.31 + i * 0.023);
      c.beginPath();
      c.moveTo(size * 0.41, y + 2);
      c.quadraticCurveTo(size * 0.5, y - 3.5, size * 0.59, y + 2);
      c.stroke();
    }
    // Nasolabial folds
    c.globalAlpha = strong ? 0.38 : 0.19;
    c.lineWidth = strong ? 2.2 : 1.4;
    c.beginPath();
    c.moveTo(size * 0.472, size * 0.545);
    c.quadraticCurveTo(size * 0.436, size * 0.595, size * 0.440, size * 0.648);
    c.stroke();
    c.beginPath();
    c.moveTo(size * 0.528, size * 0.545);
    c.quadraticCurveTo(size * 0.564, size * 0.595, size * 0.560, size * 0.648);
    c.stroke();

    // Glabella (frown lines between brows)
    c.globalAlpha = strong ? 0.28 : 0.12;
    c.beginPath();
    c.moveTo(size * 0.491, size * 0.405);
    c.lineTo(size * 0.493, size * 0.432);
    c.moveTo(size * 0.509, size * 0.405);
    c.lineTo(size * 0.507, size * 0.432);
    c.stroke();

    // Subtle crow's feet
    if (strong) {
      c.lineWidth = 1.4;
      c.globalAlpha = 0.24;
      for (const s of [-1, 1]) {
        const ex = size * (0.5 + s * 0.088);
        const ey = size * 0.455;
        for (const dy of [-5, 0, 5]) {
          c.beginPath();
          c.moveTo(ex, ey);
          c.lineTo(ex + s * 14, ey + dy * 1.4);
          c.stroke();
        }
      }
    }
    c.globalAlpha = 1;
  }

  // Painted stubble / follicle transition for stubble, chinstrap, goatee, full
  if (beardStyle === 'stubble' || beardStyle === 'chinstrap' || beardStyle === 'full' || beardStyle === 'goatee') {
    const isHeavy = beardStyle === 'full';
    const isStubble = beardStyle === 'stubble';
    const dotCount = isStubble ? 3400 : isHeavy ? 4200 : 1800;
    const [hr, hg, hb] = hexToRgb(mixHex(hairHex, '#1c1816', 0.25));
    for (let i = 0; i < dotCount; i++) {
      const u = 0.34 + rng() * 0.32;
      const v = 0.58 + rng() * 0.24; // y fraction from top
      const dx = (u - 0.5) / 0.145;
      const dy = (v - 0.70) / 0.125;
      if (dx * dx + dy * dy > 1.05) continue;
      // Leave upper cheekbones & mouth center cleaner
      if (Math.abs(u - 0.5) < 0.04 && v > 0.605 && v < 0.648) continue;
      if (beardStyle === 'goatee' && Math.abs(u - 0.5) > 0.068) continue;
      if (beardStyle === 'chinstrap' && v < 0.695 && Math.abs(u - 0.5) < 0.09) continue;
      const edgeFade = Math.max(0, 1 - (dx * dx + dy * dy) * 0.8);
      c.fillStyle = `rgba(${hr},${hg},${hb},${(isStubble ? 0.38 : 0.32) * edgeFade})`;
      c.fillRect(u * size, v * size, isStubble ? 1.5 : 1.8, isStubble ? 1.8 : 2.2);
    }
    if (isStubble) {
      // Soft overall cool shadow under stubble
      drawSoftBlob(0.5, 0.70, 0.115, 0.085, hairHex, 0.16);
      // Mustache stubble band
      drawSoftBlob(0.5, 0.598, 0.055, 0.014, hairHex, 0.18);
    }
  }

  // --- Bump Map (micro skin pores) ---
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d')!;
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const shade = rng() > 0.45 ? 108 : 148;
    b.fillStyle = `rgb(${shade},${shade},${shade})`;
    b.globalAlpha = 0.28;
    b.fillRect(x, y, 1.4, 1.4);
  }
  if (beardStyle === 'stubble') {
    b.fillStyle = '#505050';
    for (let i = 0; i < 2000; i++) {
      const u = 0.35 + rng() * 0.30;
      const v = 0.59 + rng() * 0.22;
      b.globalAlpha = 0.45;
      b.fillRect(u * size, v * size, 1.5, 2);
    }
  }
  b.globalAlpha = 1;

  // --- Roughness Map (brighter = rougher matte, darker = subtle oil sheen on T-zone) ---
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  const baseRoughVal = Math.round(Math.max(120, Math.min(230, 196 - skinShine * 65)));
  rctx.fillStyle = `rgb(${baseRoughVal},${baseRoughVal},${baseRoughVal})`;
  rctx.fillRect(0, 0, size, size);

  const glossZone = (cx: number, cy: number, rx: number, ry: number, darkness: number) => {
    rctx.save();
    rctx.translate(cx * size, cy * size);
    rctx.scale(1, ry / rx);
    const g = rctx.createRadialGradient(0, 0, 2, 0, 0, rx * size);
    const v = Math.max(70, baseRoughVal - darkness);
    g.addColorStop(0, `rgb(${v},${v},${v})`);
    g.addColorStop(1, `rgba(${baseRoughVal},${baseRoughVal},${baseRoughVal},0)`);
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(0, 0, rx * size, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  };
  // T-zone slight sheen: forehead, nose bridge/tip, cheekbones
  glossZone(0.5, 0.35, 0.085, 0.05, 42);
  glossZone(0.5, 0.50, 0.022, 0.06, 55);
  glossZone(0.42, 0.515, 0.036, 0.025, 28);
  glossZone(0.58, 0.515, 0.036, 0.025, 28);
  glossZone(0.5, 0.69, 0.025, 0.02, 24);

  return {
    map: applyAniso(new THREE.CanvasTexture(colorCanvas), maxAniso, true),
    bumpMap: applyAniso(new THREE.CanvasTexture(bumpCanvas), maxAniso, false),
    roughnessMap: applyAniso(new THREE.CanvasTexture(roughCanvas), maxAniso, false)
  };
}

/**
 * High-detail fibrous iris + scleral gradient texture.
 * No fake painted white highlight dots — real glossy cornea mesh produces authentic catchlights.
 */
export function createIrisTexture(irisHex: string, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const rng = mulberry32(9001);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Slightly warm off-white sclera (pure #fff looks unnatural/doll-like)
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, size, size);

  const scleraGrd = ctx.createRadialGradient(c, c, size * 0.14, c, c, size * 0.52);
  scleraGrd.addColorStop(0, 'rgba(255,255,255,0)');
  scleraGrd.addColorStop(0.55, 'rgba(218,200,196,0.18)');
  scleraGrd.addColorStop(1, 'rgba(130,120,130,0.42)');
  ctx.fillStyle = scleraGrd;
  ctx.fillRect(0, 0, size, size);

  // Delicate outer sclera capillaries
  ctx.strokeStyle = 'rgba(182, 92, 92, 0.22)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const r0 = size * 0.30;
    const r1 = size * 0.48;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.quadraticCurveTo(
      c + Math.cos(a + 0.12) * (r0 + r1) * 0.5,
      c + Math.sin(a + 0.12) * (r0 + r1) * 0.5,
      c + Math.cos(a - 0.05) * r0,
      c + Math.sin(a - 0.05) * r0
    );
    ctx.stroke();
  }

  // Iris disc with realistic dark limbal ring
  const irisR = size * 0.225;
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, irisR, 0, Math.PI * 2);
  ctx.clip();

  const irisBg = ctx.createRadialGradient(c, c, irisR * 0.18, c, c, irisR);
  irisBg.addColorStop(0, adjustHex(irisHex, 1.48));
  irisBg.addColorStop(0.35, adjustHex(irisHex, 1.15));
  irisBg.addColorStop(0.76, irisHex);
  irisBg.addColorStop(0.92, adjustHex(irisHex, 0.36));
  irisBg.addColorStop(1, '#0b0e14');
  ctx.fillStyle = irisBg;
  ctx.fillRect(c - irisR, c - irisR, irisR * 2, irisR * 2);

  // Radial fibrous iris crypts
  for (let i = 0; i < 160; i++) {
    const angle = (i / 160) * Math.PI * 2 + (rng() - 0.5) * 0.03;
    const inner = irisR * (0.34 + rng() * 0.12);
    const outer = irisR * (0.78 + rng() * 0.18);
    ctx.strokeStyle = rng() > 0.42 ? adjustHex(irisHex, 1.55) : adjustHex(irisHex, 0.45);
    ctx.globalAlpha = 0.22 + rng() * 0.32;
    ctx.lineWidth = 1.0 + rng() * 2.0;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle) * inner, c + Math.sin(angle) * inner);
    ctx.lineTo(c + Math.cos(angle + (rng() - 0.5) * 0.06) * outer, c + Math.sin(angle + (rng() - 0.5) * 0.06) * outer);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Inner golden-hazel collarette ring
  ctx.strokeStyle = mixHex(irisHex, '#d6a468', 0.35);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, irisR * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Crisp limbal ring
  ctx.strokeStyle = 'rgba(10, 14, 20, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, irisR - 2, 0, Math.PI * 2);
  ctx.stroke();

  // Deep pupil
  ctx.fillStyle = '#05070a';
  ctx.beginPath();
  ctx.arc(c, c, irisR * 0.41, 0, Math.PI * 2);
  ctx.fill();

  // Very subtle upper eyelid AO shadow baked onto top of iris
  const lidShadow = ctx.createLinearGradient(0, c - irisR, 0, c - irisR * 0.1);
  lidShadow.addColorStop(0, 'rgba(10,12,18,0.42)');
  lidShadow.addColorStop(1, 'rgba(10,12,18,0)');
  ctx.fillStyle = lidShadow;
  ctx.fillRect(c - irisR, c - irisR, irisR * 2, irisR * 0.9);
  ctx.restore();

  return applyAniso(new THREE.CanvasTexture(canvas), maxAniso, true);
}

/**
 * Generates realistic fabric PBR sets: wool (herringbone/twill), knit (ribbed), nylon, cotton, silk.
 */
export function createFabricTextureSet(
  baseHex: string,
  style: 'wool' | 'knit' | 'nylon' | 'cotton' | 'silk',
  maxAniso: number,
  stripeHex?: string,
  repeat = 4
): TextureSet {
  const size = 256;
  const rng = mulberry32(style.length * 419);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const r = roughCanvas.getContext('2d')!;

  c.fillStyle = baseHex;
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);
  const baseRough = style === 'silk' ? 105 : style === 'nylon' ? 132 : style === 'cotton' ? 204 : 216;
  r.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  r.fillRect(0, 0, size, size);

  if (style === 'wool') {
    // Diagonal herringbone / twill weave
    c.lineWidth = 1.5;
    b.lineWidth = 1.6;
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 12) {
        const up = (x / 12) % 2 === 0;
        const y2 = up ? y - 4 : y + 4;
        c.strokeStyle = adjustHex(baseHex, up ? 1.12 : 0.88);
        c.globalAlpha = 0.24;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 12, y2);
        c.stroke();

        b.strokeStyle = up ? '#a8a8a8' : '#5e5e5e';
        b.globalAlpha = 0.55;
        b.beginPath();
        b.moveTo(x, y);
        b.lineTo(x + 12, y2);
        b.stroke();
      }
    }
    if (stripeHex) {
      c.fillStyle = stripeHex;
      c.globalAlpha = 0.16;
      for (let x = 16; x < size; x += 48) {
        c.fillRect(x, 0, 2, size);
      }
    }
  } else if (style === 'knit') {
    // Vertical chunky knit ribs
    for (let x = 0; x < size; x += 10) {
      const grad = c.createLinearGradient(x, 0, x + 10, 0);
      grad.addColorStop(0, adjustHex(baseHex, 0.72));
      grad.addColorStop(0.5, adjustHex(baseHex, 1.14));
      grad.addColorStop(1, adjustHex(baseHex, 0.72));
      c.fillStyle = grad;
      c.fillRect(x, 0, 10, size);

      const bg = b.createLinearGradient(x, 0, x + 10, 0);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.5, '#d8d8d8');
      bg.addColorStop(1, '#383838');
      b.fillStyle = bg;
      b.fillRect(x, 0, 10, size);

      c.strokeStyle = adjustHex(baseHex, 0.65);
      c.globalAlpha = 0.25;
      for (let y = 0; y < size; y += 8) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 5, y + 4);
        c.lineTo(x + 10, y);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  } else if (style === 'nylon') {
    // Subtle ripstop crossgrid + soft matte-satin sheen variation
    b.strokeStyle = '#9e9e9e';
    b.globalAlpha = 0.3;
    b.lineWidth = 1;
    for (let i = 0; i < size; i += 8) {
      b.beginPath();
      b.moveTo(i, 0);
      b.lineTo(i, size);
      b.moveTo(0, i);
      b.lineTo(size, i);
      b.stroke();
    }
    for (let i = 0; i < 600; i++) {
      c.fillStyle = rng() > 0.5 ? adjustHex(baseHex, 1.06) : adjustHex(baseHex, 0.94);
      c.globalAlpha = 0.08;
      c.fillRect(rng() * size, rng() * size, 3, 3);
    }
  } else if (style === 'silk') {
    // Diagonal sleek micro-twill
    c.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 10) {
      c.strokeStyle = adjustHex(baseHex, 1.22);
      c.globalAlpha = 0.14;
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + size, size);
      c.stroke();
      b.strokeStyle = '#9d9d9d';
      b.globalAlpha = 0.32;
      b.beginPath();
      b.moveTo(i, 0);
      b.lineTo(i + size, size);
      b.stroke();
    }
  } else {
    // Crisp cotton poplin
    b.globalAlpha = 0.22;
    for (let i = 0; i < size; i += 4) {
      b.fillStyle = i % 8 === 0 ? '#969696' : '#6c6c6c';
      b.fillRect(i, 0, 1, size);
      b.fillRect(0, i, size, 1);
    }
  }
  c.globalAlpha = 1;
  b.globalAlpha = 1;

  return {
    map: applyAniso(new THREE.CanvasTexture(colorCanvas), maxAniso, true, repeat, repeat),
    bumpMap: applyAniso(new THREE.CanvasTexture(bumpCanvas), maxAniso, false, repeat, repeat),
    roughnessMap: applyAniso(new THREE.CanvasTexture(roughCanvas), maxAniso, false, repeat, repeat)
  };
}

/**
 * Anisotropic fine hair strand texture set (eliminates plastic blob hair).
 */
export function createHairTextureSet(baseHex: string, maxAniso: number): TextureSet {
  const w = 256;
  const h = 256;
  const rng = mulberry32(4242);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const c = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const b = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const r = roughCanvas.getContext('2d')!;

  c.fillStyle = adjustHex(baseHex, 0.72);
  c.fillRect(0, 0, w, h);
  b.fillStyle = '#404040';
  b.fillRect(0, 0, w, h);
  r.fillStyle = '#b4b4b4';
  r.fillRect(0, 0, w, h);

  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const width = 1 + rng() * 2.2;
    const brightness = 0.72 + rng() * 0.62;
    c.strokeStyle = adjustHex(baseHex, brightness);
    c.globalAlpha = 0.45 + rng() * 0.4;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + (rng() - 0.5) * 6, h * 0.35, x + (rng() - 0.5) * 6, h * 0.7, x + (rng() - 0.5) * 3, h);
    c.stroke();

    const bv = Math.round(90 + rng() * 145);
    b.strokeStyle = `rgb(${bv},${bv},${bv})`;
    b.globalAlpha = 0.65;
    b.lineWidth = width;
    b.beginPath();
    b.moveTo(x, 0);
    b.lineTo(x + (rng() - 0.5) * 3, h);
    b.stroke();

    const rv = Math.round(95 + rng() * 90);
    r.strokeStyle = `rgb(${rv},${rv},${rv})`;
    r.globalAlpha = 0.5;
    r.lineWidth = width;
    r.beginPath();
    r.moveTo(x, 0);
    r.lineTo(x, h);
    r.stroke();
  }
  c.globalAlpha = 1;
  b.globalAlpha = 1;
  r.globalAlpha = 1;

  // Root-to-tip slight sheen band
  const sheen = c.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(0,0,0,0.22)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  c.fillStyle = sheen;
  c.fillRect(0, 0, w, h);

  return {
    map: applyAniso(new THREE.CanvasTexture(colorCanvas), maxAniso, true, 2, 1),
    bumpMap: applyAniso(new THREE.CanvasTexture(bumpCanvas), maxAniso, false, 2, 1),
    roughnessMap: applyAniso(new THREE.CanvasTexture(roughCanvas), maxAniso, false, 2, 1)
  };
}

/**
 * Pebbled leather grain for dress shoes, belt & watch strap.
 */
export function createLeatherTextureSet(baseHex: string, maxAniso: number): TextureSet {
  const size = 256;
  const rng = mulberry32(777);
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d')!;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const r = roughCanvas.getContext('2d')!;

  c.fillStyle = baseHex;
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#707070';
  b.fillRect(0, 0, size, size);
  r.fillStyle = '#585858';
  r.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 1.2 + rng() * 2.4;
    b.fillStyle = rng() > 0.3 ? '#a0a0a0' : '#4a4a4a';
    b.globalAlpha = 0.45;
    b.beginPath();
    b.arc(x, y, rad, 0, Math.PI * 2);
    b.fill();

    c.fillStyle = rng() > 0.5 ? adjustHex(baseHex, 1.15) : adjustHex(baseHex, 0.85);
    c.globalAlpha = 0.12;
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  b.globalAlpha = 1;

  return {
    map: applyAniso(new THREE.CanvasTexture(colorCanvas), maxAniso, true, 2, 2),
    bumpMap: applyAniso(new THREE.CanvasTexture(bumpCanvas), maxAniso, false, 2, 2),
    roughnessMap: applyAniso(new THREE.CanvasTexture(roughCanvas), maxAniso, false, 2, 2)
  };
}

/**
 * Curved studio/stadium/press backdrop graphic behind the manager.
 */
export function createBackdropTexture(
  mode: 'studio' | 'stadium' | 'press',
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const rng = mulberry32(mode === 'stadium' ? 2027 : mode === 'press' ? 1998 : 303);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (mode === 'stadium') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040a14');
    sky.addColorStop(0.55, '#081b2f');
    sky.addColorStop(1, '#051118');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle stadium floodlight bokeh glow behind manager
    for (const [fx, fy, rad, col] of [
      [0.24, 0.25, 220, '#38bdf8'],
      [0.76, 0.22, 240, '#60a5fa'],
      [0.5, 0.56, 300, '#10b981']
    ] as Array<[number, number, number, string]>) {
      const g = ctx.createRadialGradient(w * fx, h * fy, 10, w * fx, h * fy, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.20;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    // Distant stand bokeh dots
    for (let i = 0; i < 65; i++) {
      const bx = rng() * w;
      const by = h * (0.28 + rng() * 0.44);
      const br = 3 + rng() * 14;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(220, 242, 255, 0.5)');
      g.addColorStop(1, 'rgba(220, 242, 255, 0)');
      ctx.globalAlpha = 0.14 + rng() * 0.22;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (mode === 'press') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0e1118');
    bg.addColorStop(0.55, '#171b26');
    bg.addColorStop(1, '#0b0e14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle press conference wall diagonal tiles
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += step * 1.5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Warm spotlight behind head
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, 340);
    spot.addColorStop(0, '#fde6c8');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  } else {
    // Sleek editorial broadcast studio gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1120');
    bg.addColorStop(0.52, '#131f36');
    bg.addColorStop(1, '#080e1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft halo spotlight directly behind bust for strong silhouette pop
    const halo = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, 330);
    halo.addColorStop(0, mixHex('#38bdf8', accentHex, 0.45));
    halo.addColorStop(0.45, '#1e3a5f');
    halo.addColorStop(1, 'rgba(8,14,26,0)');
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical light architectural ribs
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.05)';
    ctx.lineWidth = 2;
    for (let x = 64; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return applyAniso(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createCrestTexture(accentHex: string, maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Shield path
  ctx.beginPath();
  ctx.moveTo(64, 12);
  ctx.lineTo(106, 26);
  ctx.quadraticCurveTo(108, 76, 64, 114);
  ctx.quadraticCurveTo(20, 76, 22, 26);
  ctx.closePath();
  ctx.fillStyle = safeHex(accentHex, '#2563eb');
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();

  // Inner diagonal sash + star
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 90);
  ctx.lineTo(128, 22);
  ctx.lineTo(128, 46);
  ctx.lineTo(0, 114);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(64, 58, 12, 0, Math.PI * 2);
  ctx.fill();

  return applyAniso(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createPressPassTexture(accentHex: string, maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = safeHex(accentHex, '#2563eb');
  ctx.fillRect(0, 0, w, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAFF', w / 2, 26);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(28, 52, 72, 72);
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(64, 78, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 122, 28, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 140, 80, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(36, 158, 56, 6);
  ctx.fillStyle = safeHex(accentHex, '#2563eb');
  ctx.fillRect(0, h - 14, w, 14);
  return applyAniso(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createWatchDialTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 44, c + Math.sin(a) * 44);
    ctx.lineTo(c + Math.cos(a) * 56, c + Math.sin(a) * 56);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c - 18, c - 26);
  ctx.moveTo(c, c);
  ctx.lineTo(c + 26, c - 14);
  ctx.stroke();
  return applyAniso(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
