import React from 'react';

export type ManagerAvatarStyleId = 'short' | 'bald' | 'glasses' | 'long';
export type ManagerFaceShape = 'round' | 'oval' | 'square' | 'diamond';
export type ManagerHairStyle =
  | 'short'
  | 'parted'
  | 'buzz'
  | 'long'
  | 'slicked'
  | 'mohawk'
  | 'sidefade'
  | 'curly'
  | 'spiky'
  | 'bald';
export type ManagerBodyBuild = 'slim' | 'standard' | 'broad';
export type ManagerBeardStyle = 'none' | 'stubble' | 'mustache' | 'goatee' | 'full' | 'chinstrap';
export type ManagerEyebrowStyle = 'natural' | 'thick' | 'sharp' | 'arched' | 'soft';
export type ManagerEyeStyle = 'standard' | 'focused' | 'gentle' | 'narrow';
export type ManagerExpression = 'smile' | 'calm' | 'determined' | 'smirk';
export type ManagerGlassesStyle = 'none' | 'round' | 'square' | 'rimless' | 'sunglasses';
export type ManagerOutfitStyle = 'suit' | 'turtleneck' | 'tracksuit' | 'vest';
export type ManagerAccessory = 'none' | 'badge' | 'earpiece' | 'cap' | 'scarf';
export type ManagerAgeLines = 'none' | 'subtle' | 'veteran';

export interface ManagerAppearanceConfig {
  faceShape: ManagerFaceShape;
  hairStyle: ManagerHairStyle;
  hairColor: string;
  skinTone: string;
  bodyBuild: ManagerBodyBuild;
  beard: ManagerBeardStyle;
  glasses: boolean;
  hasTie: boolean;
  tieColor: string;
  suitColor: string;
  // Extended svg3 options (optional for backwards compatibility)
  eyebrowStyle?: ManagerEyebrowStyle;
  eyeStyle?: ManagerEyeStyle;
  eyeColor?: string;
  expression?: ManagerExpression;
  glassesStyle?: ManagerGlassesStyle;
  outfitStyle?: ManagerOutfitStyle;
  shirtColor?: string;
  accessory?: ManagerAccessory;
  ageLines?: ManagerAgeLines;
}

export interface ManagerSuitColorOption {
  id: string;
  label: string;
  hex: string;
  tieHex: string;
}

export const MANAGER_SUIT_COLORS: ManagerSuitColorOption[] = [
  { id: 'black', label: 'ブラック', hex: '#111827', tieHex: '#3b82f6' },
  { id: 'navy', label: 'ネイビー', hex: '#1e3a5f', tieHex: '#38bdf8' },
  { id: 'royal', label: 'ロイヤル', hex: '#1d4ed8', tieHex: '#f8fafc' },
  { id: 'charcoal', label: 'チャコール', hex: '#1f2937', tieHex: '#cbd5e1' },
  { id: 'slate', label: 'スレート', hex: '#475569', tieHex: '#93c5fd' },
  { id: 'burgundy', label: 'バーガンディ', hex: '#5b2131', tieHex: '#e2e8f0' },
  { id: 'forest', label: 'フォレスト', hex: '#1b4332', tieHex: '#fbbf24' },
  { id: 'camel', label: 'キャメル', hex: '#6f593f', tieHex: '#1e3a5f' }
];

export const MANAGER_SHIRT_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'white', label: 'ホワイト', hex: '#f8fafc' },
  { id: 'iceblue', label: 'アイスブルー', hex: '#dbeafe' },
  { id: 'sky', label: 'スカイ', hex: '#bae6fd' },
  { id: 'cream', label: 'クリーム', hex: '#fef3c7' },
  { id: 'charcoal', label: 'ダーク', hex: '#334155' }
];

export const MANAGER_TIE_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'sky', label: 'ブルー', hex: '#38bdf8' },
  { id: 'navy', label: 'ネイビー', hex: '#1e40af' },
  { id: 'red', label: 'レッド', hex: '#dc2626' },
  { id: 'burgundy', label: 'ワイン', hex: '#881337' },
  { id: 'gold', label: 'ゴールド', hex: '#d9a426' },
  { id: 'green', label: 'グリーン', hex: '#22a06b' },
  { id: 'purple', label: 'パープル', hex: '#7c5cbf' },
  { id: 'charcoal', label: 'チャコール', hex: '#2d333b' }
];

export const MANAGER_HAIR_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'black', label: 'ブラック', hex: '#1f2329' },
  { id: 'darkbrown', label: 'ダークブラウン', hex: '#3a2618' },
  { id: 'brown', label: 'ブラウン', hex: '#5c4033' },
  { id: 'auburn', label: '赤茶', hex: '#8c3b2b' },
  { id: 'blonde', label: 'ブロンド', hex: '#c8a24a' },
  { id: 'ash', label: 'アッシュ', hex: '#8d8072' },
  { id: 'gray', label: 'グレー', hex: '#737982' },
  { id: 'silver', label: 'シルバー', hex: '#cbd2d9' }
];

export const MANAGER_SKIN_TONES: Array<{ id: string; label: string; hex: string; shadow: string }> = [
  { id: 'porcelain', label: '色白', hex: '#f8dec8', shadow: '#e4c2a4' },
  { id: 'light', label: '明るめ', hex: '#f3d2b3', shadow: '#dcb491' },
  { id: 'warm', label: '標準', hex: '#e5ba96', shadow: '#cca07a' },
  { id: 'tan', label: '小麦', hex: '#d4a073', shadow: '#b9865c' },
  { id: 'olive', label: 'ブロンズ', hex: '#b87f52', shadow: '#9c673f' },
  { id: 'deep', label: 'ディープ', hex: '#845232', shadow: '#6b4026' }
];

export const MANAGER_EYE_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'dark', label: 'ブラック', hex: '#1e242d' },
  { id: 'brown', label: 'ブラウン', hex: '#5b3a29' },
  { id: 'hazel', label: 'ヘーゼル', hex: '#7c5e3a' },
  { id: 'blue', label: 'ブルー', hex: '#3b82f6' },
  { id: 'green', label: 'グリーン', hex: '#2d6a4f' },
  { id: 'gray', label: 'グレー', hex: '#64748b' }
];

export const MANAGER_AVATAR_STYLES: Array<{ id: ManagerAvatarStyleId; label: string }> = [
  { id: 'short', label: '短髪' },
  { id: 'bald', label: '坊主・髭' },
  { id: 'glasses', label: '眼鏡' },
  { id: 'long', label: '長髪' }
];

export const DEFAULT_MANAGER_APPEARANCE: ManagerAppearanceConfig = {
  faceShape: 'oval',
  hairStyle: 'short',
  hairColor: '#1f2329',
  skinTone: '#e5ba96',
  bodyBuild: 'standard',
  beard: 'none',
  glasses: false,
  hasTie: true,
  tieColor: '#38bdf8',
  suitColor: '#1e3a5f',
  eyebrowStyle: 'natural',
  eyeStyle: 'standard',
  eyeColor: '#1e242d',
  expression: 'smile',
  glassesStyle: 'none',
  outfitStyle: 'suit',
  shirtColor: '#f8fafc',
  accessory: 'none',
  ageLines: 'subtle'
};

const VALID_FACE_SHAPES: ManagerFaceShape[] = ['round', 'oval', 'square', 'diamond'];
const VALID_HAIR_STYLES: ManagerHairStyle[] = [
  'short', 'parted', 'buzz', 'long', 'slicked', 'mohawk', 'sidefade', 'curly', 'spiky', 'bald'
];
const VALID_BUILDS: ManagerBodyBuild[] = ['slim', 'standard', 'broad'];
const VALID_BEARDS: ManagerBeardStyle[] = ['none', 'stubble', 'mustache', 'goatee', 'full', 'chinstrap'];
const VALID_EYEBROWS: ManagerEyebrowStyle[] = ['natural', 'thick', 'sharp', 'arched', 'soft'];
const VALID_EYES: ManagerEyeStyle[] = ['standard', 'focused', 'gentle', 'narrow'];
const VALID_EXPRESSIONS: ManagerExpression[] = ['smile', 'calm', 'determined', 'smirk'];
const VALID_GLASSES: ManagerGlassesStyle[] = ['none', 'round', 'square', 'rimless', 'sunglasses'];
const VALID_OUTFITS: ManagerOutfitStyle[] = ['suit', 'turtleneck', 'tracksuit', 'vest'];
const VALID_ACCESSORIES: ManagerAccessory[] = ['none', 'badge', 'earpiece', 'cap', 'scarf'];
const VALID_AGE_LINES: ManagerAgeLines[] = ['none', 'subtle', 'veteran'];

export function encodeManagerAvatar(style: ManagerAvatarStyleId, suitHex: string): string {
  return `svg:${style}:${suitHex}`;
}

export function encodeManagerAppearance(cfg: ManagerAppearanceConfig): string {
  const gs: ManagerGlassesStyle = cfg.glassesStyle ?? (cfg.glasses ? 'square' : 'none');
  const g = gs !== 'none' ? '1' : '0';
  const f = cfg.faceShape;
  const h = cfg.hairStyle;
  const hc = cfg.hairColor.replace('#', '');
  const sc = cfg.skinTone.replace('#', '');
  const b = cfg.bodyBuild;
  const bd = cfg.beard;
  const t = cfg.hasTie ? '1' : '0';
  const tc = cfg.tieColor.replace('#', '');
  const su = cfg.suitColor.replace('#', '');
  const eb = cfg.eyebrowStyle || 'natural';
  const es = cfg.eyeStyle || 'standard';
  const ec = (cfg.eyeColor || '#1e242d').replace('#', '');
  const ex = cfg.expression || 'smile';
  const os = cfg.outfitStyle || 'suit';
  const sh = (cfg.shirtColor || '#f8fafc').replace('#', '');
  const ac = cfg.accessory || 'none';
  const al = cfg.ageLines || 'subtle';
  return `svg3:${f}:${h}:${hc}:${sc}:${b}:${bd}:${g}:${t}:${tc}:${su}:${eb}:${es}:${ec}:${ex}:${gs}:${os}:${sh}:${ac}:${al}`;
}

export function parseManagerAppearance(avatar?: string): ManagerAppearanceConfig {
  if (avatar && avatar.startsWith('svg3:')) {
    const p = avatar.split(':');
    if (p.length >= 20) {
      const faceShape: ManagerFaceShape = VALID_FACE_SHAPES.includes(p[1] as ManagerFaceShape)
        ? (p[1] as ManagerFaceShape)
        : 'oval';
      const hairStyle: ManagerHairStyle = VALID_HAIR_STYLES.includes(p[2] as ManagerHairStyle)
        ? (p[2] as ManagerHairStyle)
        : 'short';
      const bodyBuild: ManagerBodyBuild = VALID_BUILDS.includes(p[5] as ManagerBodyBuild)
        ? (p[5] as ManagerBodyBuild)
        : 'standard';
      const beard: ManagerBeardStyle = VALID_BEARDS.includes(p[6] as ManagerBeardStyle)
        ? (p[6] as ManagerBeardStyle)
        : 'none';
      const eyebrowStyle: ManagerEyebrowStyle = VALID_EYEBROWS.includes(p[11] as ManagerEyebrowStyle)
        ? (p[11] as ManagerEyebrowStyle)
        : 'natural';
      const eyeStyle: ManagerEyeStyle = VALID_EYES.includes(p[12] as ManagerEyeStyle)
        ? (p[12] as ManagerEyeStyle)
        : 'standard';
      const expression: ManagerExpression = VALID_EXPRESSIONS.includes(p[14] as ManagerExpression)
        ? (p[14] as ManagerExpression)
        : 'smile';
      const glassesStyle: ManagerGlassesStyle = VALID_GLASSES.includes(p[15] as ManagerGlassesStyle)
        ? (p[15] as ManagerGlassesStyle)
        : p[7] === '1'
          ? 'square'
          : 'none';
      const outfitStyle: ManagerOutfitStyle = VALID_OUTFITS.includes(p[16] as ManagerOutfitStyle)
        ? (p[16] as ManagerOutfitStyle)
        : 'suit';
      const accessory: ManagerAccessory = VALID_ACCESSORIES.includes(p[18] as ManagerAccessory)
        ? (p[18] as ManagerAccessory)
        : 'none';
      const ageLines: ManagerAgeLines = VALID_AGE_LINES.includes(p[19] as ManagerAgeLines)
        ? (p[19] as ManagerAgeLines)
        : 'subtle';
      return {
        faceShape,
        hairStyle,
        hairColor: p[3] ? `#${p[3]}` : DEFAULT_MANAGER_APPEARANCE.hairColor,
        skinTone: p[4] ? `#${p[4]}` : DEFAULT_MANAGER_APPEARANCE.skinTone,
        bodyBuild,
        beard,
        glasses: glassesStyle !== 'none',
        hasTie: p[8] !== '0',
        tieColor: p[9] ? `#${p[9]}` : DEFAULT_MANAGER_APPEARANCE.tieColor,
        suitColor: p[10] ? `#${p[10]}` : DEFAULT_MANAGER_APPEARANCE.suitColor,
        eyebrowStyle,
        eyeStyle,
        eyeColor: p[13] ? `#${p[13]}` : DEFAULT_MANAGER_APPEARANCE.eyeColor,
        expression,
        glassesStyle,
        outfitStyle,
        shirtColor: p[17] ? `#${p[17]}` : DEFAULT_MANAGER_APPEARANCE.shirtColor,
        accessory,
        ageLines
      };
    }
  }
  if (avatar && avatar.startsWith('svg2:')) {
    const p = avatar.split(':');
    if (p.length >= 11) {
      const faceShape: ManagerFaceShape = VALID_FACE_SHAPES.includes(p[1] as ManagerFaceShape)
        ? (p[1] as ManagerFaceShape)
        : 'oval';
      const hairStyle: ManagerHairStyle = VALID_HAIR_STYLES.includes(p[2] as ManagerHairStyle)
        ? (p[2] as ManagerHairStyle)
        : 'short';
      const bodyBuild: ManagerBodyBuild = VALID_BUILDS.includes(p[5] as ManagerBodyBuild)
        ? (p[5] as ManagerBodyBuild)
        : 'standard';
      const beard: ManagerBeardStyle = VALID_BEARDS.includes(p[6] as ManagerBeardStyle)
        ? (p[6] as ManagerBeardStyle)
        : 'none';
      const hasGlasses = p[7] === '1';
      return {
        ...DEFAULT_MANAGER_APPEARANCE,
        faceShape,
        hairStyle,
        hairColor: p[3] ? `#${p[3]}` : DEFAULT_MANAGER_APPEARANCE.hairColor,
        skinTone: p[4] ? `#${p[4]}` : DEFAULT_MANAGER_APPEARANCE.skinTone,
        bodyBuild,
        beard,
        glasses: hasGlasses,
        glassesStyle: hasGlasses ? 'square' : 'none',
        hasTie: p[8] !== '0',
        tieColor: p[9] ? `#${p[9]}` : DEFAULT_MANAGER_APPEARANCE.tieColor,
        suitColor: p[10] ? `#${p[10]}` : DEFAULT_MANAGER_APPEARANCE.suitColor
      };
    }
  }
  if (avatar && avatar.startsWith('svg:')) {
    const parts = avatar.split(':');
    const rawStyle = parts[1] as ManagerAvatarStyleId;
    const rawSuit = parts[2] || MANAGER_SUIT_COLORS[0].hex;
    const matched = MANAGER_SUIT_COLORS.find(c => c.hex.toLowerCase() === rawSuit.toLowerCase());
    const hasGlasses = rawStyle === 'glasses';
    return {
      ...DEFAULT_MANAGER_APPEARANCE,
      hairStyle: rawStyle === 'long' ? 'long' : rawStyle === 'bald' ? 'buzz' : 'short',
      beard: rawStyle === 'bald' ? 'full' : 'none',
      glasses: hasGlasses,
      glassesStyle: hasGlasses ? 'square' : 'none',
      suitColor: rawSuit,
      tieColor: matched?.tieHex || DEFAULT_MANAGER_APPEARANCE.tieColor
    };
  }
  return DEFAULT_MANAGER_APPEARANCE;
}

export function parseManagerAvatar(avatar?: string): {
  style: ManagerAvatarStyleId;
  suitHex: string;
  tieHex: string;
  isCustomSvg: boolean;
} {
  const cfg = parseManagerAppearance(avatar);
  const style: ManagerAvatarStyleId = cfg.glasses
    ? 'glasses'
    : cfg.hairStyle === 'long'
      ? 'long'
      : cfg.hairStyle === 'buzz' || cfg.hairStyle === 'bald'
        ? 'bald'
        : 'short';
  return {
    style,
    suitHex: cfg.suitColor,
    tieHex: cfg.tieColor,
    isCustomSvg: Boolean(
      avatar && (avatar.startsWith('svg:') || avatar.startsWith('svg2:') || avatar.startsWith('svg3:'))
    )
  };
}

export function randomizeManagerAppearance(): ManagerAppearanceConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const glassesStyle = pick<ManagerGlassesStyle>(['none', 'none', 'none', 'round', 'square', 'rimless', 'sunglasses']);
  const outfitStyle = pick<ManagerOutfitStyle>(VALID_OUTFITS);
  const suitObj = pick(MANAGER_SUIT_COLORS);
  return {
    faceShape: pick(VALID_FACE_SHAPES),
    hairStyle: pick(VALID_HAIR_STYLES),
    hairColor: pick(MANAGER_HAIR_COLORS).hex,
    skinTone: pick(MANAGER_SKIN_TONES).hex,
    bodyBuild: pick(VALID_BUILDS),
    beard: pick(VALID_BEARDS),
    glasses: glassesStyle !== 'none',
    glassesStyle,
    hasTie: outfitStyle === 'suit' || outfitStyle === 'vest' ? Math.random() > 0.25 : false,
    tieColor: pick(MANAGER_TIE_COLORS).hex,
    suitColor: suitObj.hex,
    shirtColor: pick(MANAGER_SHIRT_COLORS).hex,
    eyebrowStyle: pick(VALID_EYEBROWS),
    eyeStyle: pick(VALID_EYES),
    eyeColor: pick(MANAGER_EYE_COLORS).hex,
    expression: pick(VALID_EXPRESSIONS),
    outfitStyle,
    accessory: pick<ManagerAccessory>(['none', 'none', 'badge', 'earpiece', 'cap', 'scarf']),
    ageLines: pick(VALID_AGE_LINES)
  };
}

interface Props {
  avatar?: string;
  appearance?: Partial<ManagerAppearanceConfig>;
  styleId?: ManagerAvatarStyleId;
  suitColor?: string;
  size?: number;
  className?: string;
}

export const ManagerAvatarSvg: React.FC<Props> = ({
  avatar,
  appearance,
  styleId,
  suitColor,
  size = 120,
  className = ''
}) => {
  const baseCfg = parseManagerAppearance(avatar);
  const merged: ManagerAppearanceConfig = {
    ...baseCfg,
    ...(styleId
      ? {
          hairStyle: styleId === 'long' ? 'long' : styleId === 'bald' ? 'buzz' : baseCfg.hairStyle,
          beard: styleId === 'bald' ? 'full' : baseCfg.beard,
          glasses: styleId === 'glasses' ? true : baseCfg.glasses,
          glassesStyle: styleId === 'glasses' ? (baseCfg.glassesStyle && baseCfg.glassesStyle !== 'none' ? baseCfg.glassesStyle : 'square') : baseCfg.glassesStyle
        }
      : {}),
    ...(suitColor ? { suitColor } : {}),
    ...(appearance || {})
  };

  const cfg = {
    ...DEFAULT_MANAGER_APPEARANCE,
    ...merged,
    eyebrowStyle: merged.eyebrowStyle || 'natural',
    eyeStyle: merged.eyeStyle || 'standard',
    eyeColor: merged.eyeColor || '#1e242d',
    expression: merged.expression || 'smile',
    glassesStyle: merged.glassesStyle ?? (merged.glasses ? 'square' : 'none'),
    outfitStyle: merged.outfitStyle || 'suit',
    shirtColor: merged.shirtColor || '#f8fafc',
    accessory: merged.accessory || 'none',
    ageLines: merged.ageLines || 'subtle'
  };

  const skinObj = MANAGER_SKIN_TONES.find(s => s.hex.toLowerCase() === cfg.skinTone.toLowerCase());
  const skinShadow = skinObj?.shadow || '#b98662';

  const shoulderWidth = cfg.bodyBuild === 'slim' ? 37 : cfg.bodyBuild === 'broad' ? 49 : 43;
  const shoulderTopY = cfg.bodyBuild === 'slim' ? 84 : cfg.bodyBuild === 'broad' ? 79.5 : 82;

  const faceRx = cfg.faceShape === 'round' ? 23.5 : cfg.faceShape === 'square' ? 22.5 : cfg.faceShape === 'diamond' ? 21.5 : 21;
  const faceRy = cfg.faceShape === 'round' ? 22.5 : cfg.faceShape === 'square' ? 23.5 : cfg.faceShape === 'diamond' ? 25 : 25.5;

  const renderFaceShape = () => {
    if (cfg.faceShape === 'square') {
      return <rect x={60 - faceRx} y={51 - faceRy} width={faceRx * 2} height={faceRy * 2} rx="12" fill={cfg.skinTone} />;
    }
    if (cfg.faceShape === 'diamond') {
      return (
        <path
          d={`M60 ${51 - faceRy}C72 ${51 - faceRy} 81 39 81.5 51C81.8 60 72 71 63 75.5C61 76.5 59 76.5 57 75.5C48 71 38.2 60 38.5 51C39 39 48 ${51 - faceRy} 60 ${51 - faceRy}Z`}
          fill={cfg.skinTone}
        />
      );
    }
    return <ellipse cx="60" cy="51" rx={faceRx} ry={faceRy} fill={cfg.skinTone} />;
  };

  const renderBackHair = () => {
    if (cfg.hairStyle === 'long' && cfg.accessory !== 'cap') {
      return (
        <path
          d={`M${60 - faceRx - 5} 45C${60 - faceRx - 5} 23 44 15 60 15C76 15 ${60 + faceRx + 5} 23 ${60 + faceRx + 5} 45V78C${60 + faceRx + 5} 82 ${60 + faceRx} 84 78 84H42C${60 - faceRx} 84 ${60 - faceRx - 5} 82 ${60 - faceRx - 5} 78V45Z`}
          fill={cfg.hairColor}
        />
      );
    }
    if (cfg.hairStyle === 'curly' && cfg.accessory !== 'cap') {
      return (
        <g fill={cfg.hairColor}>
          <circle cx={60 - faceRx - 2} cy="39" r="7" />
          <circle cx={60 + faceRx + 2} cy="39" r="7" />
          <circle cx={60 - faceRx - 1} cy="48" r="5" />
          <circle cx={60 + faceRx + 1} cy="48" r="5" />
        </g>
      );
    }
    return null;
  };

  const renderFrontHair = () => {
    if (cfg.accessory === 'cap') {
      return (
        <g>
          {/* Cap dome */}
          <path
            d={`M${60 - faceRx - 1.5} 37C${60 - faceRx - 2} 21 45 14 60 14C75 14 ${60 + faceRx + 2} 21 ${60 + faceRx + 1.5} 37Z`}
            fill={cfg.suitColor}
          />
          {/* Subtle cap seams */}
          <path d="M60 14L50 37" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <path d="M60 14L70 37" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          {/* Visor */}
          <path
            d={`M${60 - faceRx - 3} 36.5Q60 31.5 ${60 + faceRx + 3} 36.5Q60 40.5 ${60 - faceRx - 3} 36.5Z`}
            fill="rgba(0,0,0,0.45)"
          />
          {/* Cap emblem dot */}
          <circle cx="60" cy="27" r="3" fill={cfg.tieColor} opacity="0.9" />
        </g>
      );
    }

    switch (cfg.hairStyle) {
      case 'bald':
        return (
          <path
            d={`M48 30C53 26 67 26 72 30`}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        );
      case 'buzz':
        return (
          <path
            d={`M${60 - faceRx + 1} 42C${60 - faceRx} 28 46 21 60 21C74 21 ${60 + faceRx} 28 ${60 + faceRx - 1} 42C77 32 70 28 60 28C50 28 43 32 ${60 - faceRx + 1} 42Z`}
            fill={cfg.hairColor}
            opacity="0.58"
          />
        );
      case 'sidefade':
        return (
          <>
            <path
              d={`M${60 - faceRx + 1} 46C${60 - faceRx + 1} 37 42 32 45 27V37C41 39 40 42 ${60 - faceRx + 1} 46Z`}
              fill={cfg.hairColor}
              opacity="0.32"
            />
            <path
              d={`M${60 + faceRx - 1} 46C${60 + faceRx - 1} 37 78 32 75 27V37C79 39 80 42 ${60 + faceRx - 1} 46Z`}
              fill={cfg.hairColor}
              opacity="0.32"
            />
            <path
              d="M44 33C44 20 51 15 62 15C73 15 77 21 76 31C71 27 62 25 51 28C48 29 46 31 44 33Z"
              fill={cfg.hairColor}
            />
            <path d="M47 26C54 22 65 21 73 24" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" strokeLinecap="round" />
          </>
        );
      case 'parted':
        return (
          <>
            <path
              d={`M${60 - faceRx} 46C${60 - faceRx - 2} 28 46 18 60 18C74 18 ${60 + faceRx + 2} 28 ${60 + faceRx} 46C79 37 73 32 61 31C56 31 53 33 50 38C45 34 41 37 ${60 - faceRx} 46Z`}
              fill={cfg.hairColor}
            />
            <path d="M51 25C51 22 52 20 53 19" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          </>
        );
      case 'slicked':
        return (
          <>
            <path
              d={`M${60 - faceRx - 1} 44C${60 - faceRx - 2} 25 45 16 60 16C75 16 ${60 + faceRx + 2} 25 ${60 + faceRx + 1} 44C77 32 70 26 60 26C50 26 43 32 ${60 - faceRx - 1} 44Z`}
              fill={cfg.hairColor}
            />
            <path d="M49 23C55 20 65 20 71 23" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" strokeLinecap="round" />
          </>
        );
      case 'curly':
        return (
          <g fill={cfg.hairColor}>
            <circle cx="44" cy="30" r="7.5" />
            <circle cx="52" cy="23" r="8" />
            <circle cx="62" cy="21" r="8.5" />
            <circle cx="71" cy="25" r="7.5" />
            <circle cx="77" cy="32" r="6.5" />
            <circle cx="47" cy="35" r="5" />
            <circle cx="57" cy="29" r="5.5" />
            <circle cx="68" cy="30" r="5.2" />
          </g>
        );
      case 'spiky':
        return (
          <path
            d={`M${60 - faceRx} 45L40 31L46 31L44 21L52 25L55 13L60 21L65 13L68 25L76 21L74 31L80 31L${60 + faceRx} 45C78 36 70 30 60 30C50 30 42 36 ${60 - faceRx} 45Z`}
            fill={cfg.hairColor}
          />
        );
      case 'mohawk':
        return (
          <>
            <path d="M52 29L55 11L60 9L65 11L68 29Z" fill={cfg.hairColor} />
            <path d={`M${60 - faceRx} 44C${60 - faceRx} 36 44 30 52 29V36C45 36 41 39 ${60 - faceRx} 44Z`} fill={cfg.hairColor} opacity="0.35" />
            <path d={`M${60 + faceRx} 44C${60 + faceRx} 36 76 30 68 29V36C75 36 79 39 ${60 + faceRx} 44Z`} fill={cfg.hairColor} opacity="0.35" />
          </>
        );
      case 'long':
        return (
          <path
            d={`M${60 - faceRx - 1} 47C${60 - faceRx - 1} 27 46 18 60 18C74 18 ${60 + faceRx + 1} 27 ${60 + faceRx + 1} 47C79 37 72 32 60 32C48 32 41 37 ${60 - faceRx - 1} 47Z`}
            fill={cfg.hairColor}
          />
        );
      case 'short':
      default:
        return (
          <path
            d={`M${60 - faceRx} 47C${60 - faceRx - 1} 29 46 20 60 20C74 20 ${60 + faceRx + 1} 29 ${60 + faceRx} 47C79 39 73 33 64 32C55 31 45 35 ${60 - faceRx} 47Z`}
            fill={cfg.hairColor}
          />
        );
    }
  };

  const renderEyebrows = () => {
    const strokeW = cfg.eyebrowStyle === 'thick' ? 3.2 : cfg.eyebrowStyle === 'soft' ? 1.7 : 2.3;
    switch (cfg.eyebrowStyle) {
      case 'sharp':
        return (
          <>
            <path d="M46 42.2L52.5 41.2L56 44.2" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M64 44.2L67.5 41.2L74 42.2" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'arched':
        return (
          <>
            <path d="M46 44.2Q51 39.2 56 43.2" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" />
            <path d="M64 43.2Q69 39.2 74 44.2" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" />
          </>
        );
      case 'soft':
        return (
          <>
            <path d="M46.5 44C49.5 42.6 53 42.6 55.5 43.6" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" opacity="0.85" />
            <path d="M64.5 43.6C67 42.6 70.5 42.6 73.5 44" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" opacity="0.85" />
          </>
        );
      case 'thick':
      case 'natural':
      default:
        return (
          <>
            <path d="M46.5 43.5C49.5 41.8 53 41.8 55.5 43.2" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" />
            <path d="M64.5 43.2C67 41.8 70.5 41.8 73.5 43.5" stroke={cfg.hairColor} strokeWidth={strokeW} strokeLinecap="round" />
          </>
        );
    }
  };

  const renderEyes = () => {
    const r = cfg.eyeStyle === 'focused' ? 2.1 : cfg.eyeStyle === 'narrow' ? 1.8 : 2.3;
    return (
      <g>
        {/* Subtle eye whites for sharper realism */}
        <ellipse cx="51.5" cy="50" rx="4.2" ry={cfg.eyeStyle === 'narrow' ? 1.7 : cfg.eyeStyle === 'gentle' ? 2.8 : 2.4} fill="rgba(255,255,255,0.88)" />
        <ellipse cx="68.5" cy="50" rx="4.2" ry={cfg.eyeStyle === 'narrow' ? 1.7 : cfg.eyeStyle === 'gentle' ? 2.8 : 2.4} fill="rgba(255,255,255,0.88)" />
        <circle cx="51.5" cy="50" r={r} fill={cfg.eyeColor} />
        <circle cx="68.5" cy="50" r={r} fill={cfg.eyeColor} />
        {/* Tiny pupil & glint */}
        <circle cx="51.5" cy="50" r={r * 0.45} fill="#0b0f17" />
        <circle cx="68.5" cy="50" r={r * 0.45} fill="#0b0f17" />
        <circle cx="52.3" cy="49.2" r="0.65" fill="#ffffff" />
        <circle cx="69.3" cy="49.2" r="0.65" fill="#ffffff" />
        {/* Upper lid */}
        {cfg.eyeStyle === 'focused' && (
          <>
            <path d="M47 48.2L56 49" stroke="#1f2937" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M64 49L73 48.2" stroke="#1f2937" strokeWidth="1.2" strokeLinecap="round" />
          </>
        )}
        {cfg.eyeStyle === 'narrow' && (
          <>
            <path d="M47.2 48.4L55.8 48.4" stroke="#1f2937" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M64.2 48.4L72.8 48.4" stroke="#1f2937" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}
      </g>
    );
  };

  const renderGlasses = () => {
    if (cfg.glassesStyle === 'none') return null;
    if (cfg.glassesStyle === 'round') {
      return (
        <g stroke="#1e293b" strokeWidth="2" fill="rgba(255,255,255,0.08)">
          <circle cx="51.2" cy="49.8" r="6.2" />
          <circle cx="68.8" cy="49.8" r="6.2" />
          <path d="M57.4 49.5Q60 47.8 62.6 49.5" />
          <line x1={60 - faceRx} y1="48.5" x2="45" y2="48.8" />
          <line x1="75" y1="48.8" x2={60 + faceRx} y2="48.5" />
        </g>
      );
    }
    if (cfg.glassesStyle === 'rimless') {
      return (
        <g>
          <rect x="44.5" y="45.2" width="13" height="9.2" rx="2.5" fill="rgba(219,234,254,0.14)" stroke="rgba(148,163,184,0.7)" strokeWidth="1.1" />
          <rect x="62.5" y="45.2" width="13" height="9.2" rx="2.5" fill="rgba(219,234,254,0.14)" stroke="rgba(148,163,184,0.7)" strokeWidth="1.1" />
          <line x1="57.5" y1="49" x2="62.5" y2="49" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1={60 - faceRx} y1="48.5" x2="44.5" y2="48.5" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1="75.5" y1="48.5" x2={60 + faceRx} y2="48.5" stroke="#cbd5e1" strokeWidth="1.4" />
        </g>
      );
    }
    if (cfg.glassesStyle === 'sunglasses') {
      return (
        <g>
          <path d="M43 45.2H58L56.8 54.6C56.5 55.8 55.4 56.5 54 56.5H46.8C45.3 56.5 44.2 55.5 44 54.2L43 45.2Z" fill="#0f172a" stroke="#1e293b" strokeWidth="1.6" />
          <path d="M62 45.2H77L76 54.2C75.8 55.5 74.7 56.5 73.2 56.5H66C64.6 56.5 63.5 55.8 63.2 54.6L62 45.2Z" fill="#0f172a" stroke="#1e293b" strokeWidth="1.6" />
          <path d="M45.5 47.2L49.5 47.2L46.8 52.5Z" fill="rgba(255,255,255,0.18)" />
          <path d="M64.5 47.2L68.5 47.2L65.8 52.5Z" fill="rgba(255,255,255,0.18)" />
          <line x1="58" y1="47.2" x2="62" y2="47.2" stroke="#1e293b" strokeWidth="2.2" />
          <line x1={60 - faceRx} y1="47.5" x2="43.5" y2="47.5" stroke="#1e293b" strokeWidth="2" />
          <line x1="76.5" y1="47.5" x2={60 + faceRx} y2="47.5" stroke="#1e293b" strokeWidth="2" />
        </g>
      );
    }
    // Default square frame
    return (
      <g stroke="#1e293b" strokeWidth="2.2" fill="rgba(255,255,255,0.1)">
        <rect x="44" y="44.5" width="13.5" height="10" rx="2.8" />
        <rect x="62.5" y="44.5" width="13.5" height="10" rx="2.8" />
        <line x1="57.5" y1="49" x2="62.5" y2="49" />
        <line x1={60 - faceRx} y1="48.5" x2="44" y2="48.5" />
        <line x1="76" y1="48.5" x2={60 + faceRx} y2="48.5" />
      </g>
    );
  };

  const renderBeard = () => {
    switch (cfg.beard) {
      case 'stubble':
        return (
          <path
            d={`M${60 - faceRx + 2.5} 56C${60 - faceRx + 2.5} 69 49.5 76 60 76C70.5 76 ${60 + faceRx - 2.5} 69 ${60 + faceRx - 2.5} 56C74 63 68 67.5 60 67.5C52 67.5 46 63 ${60 - faceRx + 2.5} 56Z`}
            fill={cfg.hairColor}
            opacity="0.28"
          />
        );
      case 'goatee':
        return (
          <>
            <path d="M54 66.5C54 71.5 56.5 76 60 76C63.5 76 66 71.5 66 66.5C64 68 56 68 54 66.5Z" fill={cfg.hairColor} opacity="0.88" />
            <path d="M53 61.5C55.5 59.8 58.5 60 60 61C61.5 60 64.5 59.8 67 61.5C64.8 63 62.2 63.1 60 62.4C57.8 63.1 55.2 63 53 61.5Z" fill={cfg.hairColor} />
          </>
        );
      case 'chinstrap':
        return (
          <path
            d={`M${60 - faceRx + 1.5} 52C${60 - faceRx + 2} 69 49 76.5 60 76.5C71 76.5 ${60 + faceRx - 2} 69 ${60 + faceRx - 1.5} 52L${60 + faceRx - 4} 53C${60 + faceRx - 4.5} 66 69.5 72.5 60 72.5C50.5 72.5 ${60 - faceRx + 4.5} 66 ${60 - faceRx + 4} 53Z`}
            fill={cfg.hairColor}
            opacity="0.85"
          />
        );
      case 'full':
        return (
          <>
            <path
              d={`M${60 - faceRx + 2} 55C${60 - faceRx + 2} 69 49 77 60 77C71 77 ${60 + faceRx - 2} 69 ${60 + faceRx - 2} 55C76 62 69 68 60 68C51 68 44 62 ${60 - faceRx + 2} 55Z`}
              fill={cfg.hairColor}
              opacity="0.84"
            />
            <path
              d="M52 61.5C55 59.5 58.5 59.8 60 61C61.5 59.8 65 59.5 68 61.5C65.5 63.2 62.5 63.4 60 62.5C57.5 63.4 54.5 63.2 52 61.5Z"
              fill={cfg.hairColor}
            />
          </>
        );
      case 'mustache':
        return (
          <path
            d="M52 61.5C55 59.5 58.5 59.8 60 61C61.5 59.8 65 59.5 68 61.5C65.5 63.2 62.5 63.4 60 62.5C57.5 63.4 54.5 63.2 52 61.5Z"
            fill={cfg.hairColor}
          />
        );
      case 'none':
      default:
        return null;
    }
  };

  const renderMouth = () => {
    const stroke = cfg.beard === 'full' || cfg.beard === 'goatee' ? '#f1e4d6' : '#85583a';
    switch (cfg.expression) {
      case 'calm':
        return <line x1="54.5" y1="65.2" x2="65.5" y2="65.2" stroke={stroke} strokeWidth="2" strokeLinecap="round" />;
      case 'determined':
        return <path d="M54 66.2Q60 63.8 66 66.2" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />;
      case 'smirk':
        return <path d="M54 65.5C58 66.5 63 66.2 66.5 63.6" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />;
      case 'smile':
      default:
        return <path d="M53.5 64.8C56.8 67.4 63.2 67.4 66.5 64.8" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />;
    }
  };

  const renderOutfit = () => {
    if (cfg.outfitStyle === 'tracksuit') {
      return (
        <>
          <path
            d={`M${60 - shoulderWidth} 120C${60 - shoulderWidth} ${shoulderTopY + 12} ${60 - shoulderWidth * 0.58} ${shoulderTopY} 60 ${shoulderTopY}C${60 + shoulderWidth * 0.58} ${shoulderTopY} ${60 + shoulderWidth} ${shoulderTopY + 12} ${60 + shoulderWidth} 120H${60 - shoulderWidth}Z`}
            fill={cfg.suitColor}
          />
          {/* Shoulder sport stripes */}
          <path d={`M${60 - shoulderWidth + 6} ${shoulderTopY + 15}L${60 - shoulderWidth * 0.52} ${shoulderTopY + 2}`} stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" />
          <path d={`M${60 + shoulderWidth - 6} ${shoulderTopY + 15}L${60 + shoulderWidth * 0.52} ${shoulderTopY + 2}`} stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" />
          {/* Tracksuit zip collar */}
          <rect x="49" y={shoulderTopY - 2} width="22" height="10" rx="3" fill={cfg.suitColor} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <line x1="60" y1={shoulderTopY + 6} x2="60" y2="120" stroke="rgba(255,255,255,0.4)" strokeWidth="1.8" />
          {/* Inner accent line */}
          <path d={`M50 ${shoulderTopY + 7}L60 ${shoulderTopY + 18}L70 ${shoulderTopY + 7}`} stroke={cfg.tieColor} strokeWidth="2" opacity="0.85" />
        </>
      );
    }

    if (cfg.outfitStyle === 'turtleneck') {
      return (
        <>
          <path
            d={`M${60 - shoulderWidth} 120C${60 - shoulderWidth} ${shoulderTopY + 12} ${60 - shoulderWidth * 0.58} ${shoulderTopY} 60 ${shoulderTopY}C${60 + shoulderWidth * 0.58} ${shoulderTopY} ${60 + shoulderWidth} ${shoulderTopY + 12} ${60 + shoulderWidth} 120H${60 - shoulderWidth}Z`}
            fill={cfg.suitColor}
          />
          <path d={`M44 ${shoulderTopY + 2}L60 118L42 118L36 ${shoulderTopY + 10}L44 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />
          <path d={`M76 ${shoulderTopY + 2}L60 118L78 118L84 ${shoulderTopY + 10}L76 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />
          {/* Turtleneck sweater body & collar */}
          <path d={`M47 ${shoulderTopY + 1}L60 119L73 ${shoulderTopY + 1}Z`} fill={cfg.shirtColor === '#f8fafc' ? '#1e293b' : cfg.shirtColor} />
          <rect x="49" y={shoulderTopY - 4} width="22" height="12" rx="4" fill={cfg.shirtColor === '#f8fafc' ? '#0f172a' : cfg.shirtColor} stroke="rgba(255,255,255,0.08)" strokeWidth="0.8" />
        </>
      );
    }

    if (cfg.outfitStyle === 'vest') {
      return (
        <>
          {/* Shirt sleeves */}
          <path
            d={`M${60 - shoulderWidth} 120C${60 - shoulderWidth} ${shoulderTopY + 12} ${60 - shoulderWidth * 0.58} ${shoulderTopY} 60 ${shoulderTopY}C${60 + shoulderWidth * 0.58} ${shoulderTopY} ${60 + shoulderWidth} ${shoulderTopY + 12} ${60 + shoulderWidth} 120H${60 - shoulderWidth}Z`}
            fill={cfg.shirtColor}
          />
          {/* Knit vest overlay */}
          <path
            d={`M${60 - shoulderWidth * 0.65} ${shoulderTopY + 2}L60 105L${60 + shoulderWidth * 0.65} ${shoulderTopY + 2}L${60 + shoulderWidth * 0.62} 120H${60 - shoulderWidth * 0.62}Z`}
            fill={cfg.suitColor}
          />
          {/* V-neck shirt insert */}
          <path d={`M47 ${shoulderTopY + 1}L60 105L73 ${shoulderTopY + 1}L60 ${shoulderTopY + 4}Z`} fill={cfg.shirtColor} />
          {cfg.hasTie && (
            <path d={`M57 ${shoulderTopY + 5}H63L65 ${shoulderTopY + 11}L60 112L55 ${shoulderTopY + 11}L57 ${shoulderTopY + 5}Z`} fill={cfg.tieColor} />
          )}
        </>
      );
    }

    // Classic suit jacket
    return (
      <>
        <path
          d={`M${60 - shoulderWidth} 120C${60 - shoulderWidth} ${shoulderTopY + 12} ${60 - shoulderWidth * 0.58} ${shoulderTopY} 60 ${shoulderTopY}C${60 + shoulderWidth * 0.58} ${shoulderTopY} ${60 + shoulderWidth} ${shoulderTopY + 12} ${60 + shoulderWidth} 120H${60 - shoulderWidth}Z`}
          fill={cfg.suitColor}
        />
        <path d={`M44 ${shoulderTopY + 2}L60 118L42 118L36 ${shoulderTopY + 10}L44 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />
        <path d={`M76 ${shoulderTopY + 2}L60 118L78 118L84 ${shoulderTopY + 10}L76 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />
        {/* Shirt collar */}
        <path d={`M47 ${shoulderTopY + 1}L60 107L73 ${shoulderTopY + 1}L60 ${shoulderTopY + 4}L47 ${shoulderTopY + 1}Z`} fill={cfg.shirtColor} />
        {!cfg.hasTie && (
          <path d={`M57 ${shoulderTopY + 4}L60 95L63 ${shoulderTopY + 4}`} stroke="rgba(15,23,42,0.35)" strokeWidth="1.6" />
        )}
        {cfg.hasTie && (
          <path d={`M57 ${shoulderTopY + 5}H63L65 ${shoulderTopY + 11}L60 116L55 ${shoulderTopY + 11}L57 ${shoulderTopY + 5}Z`} fill={cfg.tieColor} />
        )}
      </>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outfit / Shoulders */}
      {renderOutfit()}

      {/* Club lapel badge */}
      {cfg.accessory === 'badge' && (
        <g>
          <circle cx="75" cy={shoulderTopY + 16} r="3.2" fill={cfg.tieColor} stroke="#f8fafc" strokeWidth="0.9" />
          <circle cx="75" cy={shoulderTopY + 16} r="1.2" fill="#f8fafc" />
        </g>
      )}

      {/* Scarf accessory */}
      {cfg.accessory === 'scarf' && (
        <g>
          <path d={`M45 ${shoulderTopY - 2}Q60 ${shoulderTopY + 8} 75 ${shoulderTopY - 2}L77 ${shoulderTopY + 7}Q60 ${shoulderTopY + 17} 43 ${shoulderTopY + 7}Z`} fill={cfg.tieColor} />
          <path d={`M51 ${shoulderTopY + 6}L49 120H57L58 ${shoulderTopY + 9}Z`} fill={cfg.tieColor} opacity="0.9" />
          <path d={`M50 ${shoulderTopY + 20}H57.5`} stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" />
          <path d={`M49.5 110H57.2`} stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" />
        </g>
      )}

      {/* Neck */}
      <rect x="52" y="70" width="16" height="19" rx="7" fill={skinShadow} />
      <path d="M52 75C55 79 65 79 68 75V72H52V75Z" fill="rgba(0,0,0,0.14)" />

      {/* Ears */}
      <ellipse cx={60 - faceRx - 1.5} cy="52" rx="4.2" ry="6.2" fill={skinShadow} />
      <ellipse cx={60 + faceRx + 1.5} cy="52" rx="4.2" ry="6.2" fill={skinShadow} />

      {/* Back Hair */}
      {renderBackHair()}

      {/* Face */}
      {renderFaceShape()}

      {/* Age lines (forehead & smile creases) */}
      {cfg.ageLines === 'subtle' && (
        <g stroke={skinShadow} strokeWidth="0.9" strokeLinecap="round" opacity="0.55">
          <path d="M47 62Q46 64 47.5 65.8" />
          <path d="M73 62Q74 64 72.5 65.8" />
        </g>
      )}
      {cfg.ageLines === 'veteran' && (
        <g stroke={skinShadow} strokeWidth="1.1" strokeLinecap="round" opacity="0.72">
          <path d="M48 35.5Q60 33.8 72 35.5" />
          <path d="M51 38.2Q60 36.8 69 38.2" />
          <path d="M46.5 60.5Q45.5 63.5 47.5 66.5" />
          <path d="M73.5 60.5Q74.5 63.5 72.5 66.5" />
          <path d="M44 50.5L46 51.5" />
          <path d="M76 50.5L74 51.5" />
        </g>
      )}

      {/* Beard */}
      {renderBeard()}

      {/* Front Hair / Cap */}
      {renderFrontHair()}

      {/* Eyebrows */}
      {renderEyebrows()}

      {/* Eyes */}
      {renderEyes()}

      {/* Glasses / Sunglasses */}
      {renderGlasses()}

      {/* Nose */}
      <path d="M60 51L58.5 58H61.5" stroke={skinShadow} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Mouth / Expression */}
      {renderMouth()}

      {/* Earpiece / Comms mic */}
      {cfg.accessory === 'earpiece' && (
        <g>
          <rect x={60 + faceRx - 0.5} y="49.5" width="3.5" height="6" rx="1.5" fill="#1e293b" stroke="#64748b" strokeWidth="0.6" />
          <path d={`M${60 + faceRx + 1} 55.5Q${60 + faceRx - 1} 64 66 66.5`} stroke="#1e293b" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="65.5" cy="66.5" r="1.4" fill="#334155" />
        </g>
      )}
    </svg>
  );
};
