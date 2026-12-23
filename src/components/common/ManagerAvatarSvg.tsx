import React from 'react';

export type ManagerAvatarStyleId = 'short' | 'bald' | 'glasses' | 'long';
export type ManagerFaceShape = 'round' | 'oval' | 'square';
export type ManagerHairStyle = 'short' | 'parted' | 'buzz' | 'long' | 'slicked' | 'mohawk';
export type ManagerBodyBuild = 'slim' | 'standard' | 'broad';
export type ManagerBeardStyle = 'none' | 'mustache' | 'full';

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
}

export interface ManagerSuitColorOption {
  id: string;
  label: string;
  hex: string;
  tieHex: string;
}

export const MANAGER_SUIT_COLORS: ManagerSuitColorOption[] = [
  { id: 'navy', label: 'ネイビー', hex: '#1e3a5f', tieHex: '#38bdf8' },
  { id: 'charcoal', label: 'チャコール', hex: '#1f2937', tieHex: '#cbd5e1' },
  { id: 'slate', label: 'スレート', hex: '#475569', tieHex: '#93c5fd' },
  { id: 'burgundy', label: 'バーガンディ', hex: '#5b2131', tieHex: '#e2e8f0' },
  { id: 'forest', label: 'フォレスト', hex: '#1b4332', tieHex: '#fbbf24' },
  { id: 'camel', label: 'キャメル', hex: '#6f593f', tieHex: '#1e3a5f' }
];

export const MANAGER_TIE_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'sky', label: 'ブルー', hex: '#38bdf8' },
  { id: 'red', label: 'レッド', hex: '#dc2626' },
  { id: 'gold', label: 'ゴールド', hex: '#d9a426' },
  { id: 'green', label: 'グリーン', hex: '#22a06b' },
  { id: 'purple', label: 'パープル', hex: '#7c5cbf' },
  { id: 'charcoal', label: 'チャコール', hex: '#2d333b' }
];

export const MANAGER_HAIR_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'black', label: 'ブラック', hex: '#1f2329' },
  { id: 'brown', label: 'ブラウン', hex: '#5c4033' },
  { id: 'blonde', label: 'ブロンド', hex: '#c8a24a' },
  { id: 'gray', label: 'グレー', hex: '#737982' },
  { id: 'silver', label: 'シルバー', hex: '#cbd2d9' },
  { id: 'auburn', label: '赤茶', hex: '#8c3b2b' }
];

export const MANAGER_SKIN_TONES: Array<{ id: string; label: string; hex: string; shadow: string }> = [
  { id: 'light', label: '明るめ', hex: '#f3d2b3', shadow: '#dcb491' },
  { id: 'warm', label: '標準', hex: '#e5ba96', shadow: '#cca07a' },
  { id: 'tan', label: '小麦', hex: '#d4a073', shadow: '#b9865c' },
  { id: 'olive', label: 'ブロンズ', hex: '#b87f52', shadow: '#9c673f' },
  { id: 'deep', label: 'ディープ', hex: '#845232', shadow: '#6b4026' }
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
  suitColor: '#1e3a5f'
};

export function encodeManagerAvatar(style: ManagerAvatarStyleId, suitHex: string): string {
  return `svg:${style}:${suitHex}`;
}

export function encodeManagerAppearance(cfg: ManagerAppearanceConfig): string {
  const f = cfg.faceShape;
  const h = cfg.hairStyle;
  const hc = cfg.hairColor.replace('#', '');
  const sc = cfg.skinTone.replace('#', '');
  const b = cfg.bodyBuild;
  const bd = cfg.beard;
  const g = cfg.glasses ? '1' : '0';
  const t = cfg.hasTie ? '1' : '0';
  const tc = cfg.tieColor.replace('#', '');
  const su = cfg.suitColor.replace('#', '');
  return `svg2:${f}:${h}:${hc}:${sc}:${b}:${bd}:${g}:${t}:${tc}:${su}`;
}

export function parseManagerAppearance(avatar?: string): ManagerAppearanceConfig {
  if (avatar && avatar.startsWith('svg2:')) {
    const p = avatar.split(':');
    if (p.length >= 11) {
      const faceShape: ManagerFaceShape = ['round', 'oval', 'square'].includes(p[1]) ? (p[1] as ManagerFaceShape) : 'oval';
      const hairStyle: ManagerHairStyle = ['short', 'parted', 'buzz', 'long', 'slicked', 'mohawk'].includes(p[2])
        ? (p[2] as ManagerHairStyle)
        : 'short';
      const bodyBuild: ManagerBodyBuild = ['slim', 'standard', 'broad'].includes(p[5])
        ? (p[5] as ManagerBodyBuild)
        : 'standard';
      const beard: ManagerBeardStyle = ['none', 'mustache', 'full'].includes(p[6])
        ? (p[6] as ManagerBeardStyle)
        : 'none';
      return {
        faceShape,
        hairStyle,
        hairColor: p[3] ? `#${p[3]}` : DEFAULT_MANAGER_APPEARANCE.hairColor,
        skinTone: p[4] ? `#${p[4]}` : DEFAULT_MANAGER_APPEARANCE.skinTone,
        bodyBuild,
        beard,
        glasses: p[7] === '1',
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
    return {
      ...DEFAULT_MANAGER_APPEARANCE,
      hairStyle: rawStyle === 'long' ? 'long' : rawStyle === 'bald' ? 'buzz' : 'short',
      beard: rawStyle === 'bald' ? 'full' : 'none',
      glasses: rawStyle === 'glasses',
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
      : cfg.hairStyle === 'buzz'
        ? 'bald'
        : 'short';
  return {
    style,
    suitHex: cfg.suitColor,
    tieHex: cfg.tieColor,
    isCustomSvg: Boolean(avatar && (avatar.startsWith('svg:') || avatar.startsWith('svg2:')))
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
  const cfg: ManagerAppearanceConfig = {
    ...baseCfg,
    ...(styleId
      ? {
          hairStyle: styleId === 'long' ? 'long' : styleId === 'bald' ? 'buzz' : baseCfg.hairStyle,
          beard: styleId === 'bald' ? 'full' : baseCfg.beard,
          glasses: styleId === 'glasses' ? true : baseCfg.glasses
        }
      : {}),
    ...(suitColor ? { suitColor } : {}),
    ...(appearance || {})
  };

  const skinObj = MANAGER_SKIN_TONES.find(s => s.hex.toLowerCase() === cfg.skinTone.toLowerCase());
  const skinShadow = skinObj?.shadow || '#b98662';

  const shoulderWidth = cfg.bodyBuild === 'slim' ? 37 : cfg.bodyBuild === 'broad' ? 48 : 43;
  const shoulderTopY = cfg.bodyBuild === 'slim' ? 84 : cfg.bodyBuild === 'broad' ? 80 : 82;

  const faceRx = cfg.faceShape === 'round' ? 23.5 : cfg.faceShape === 'square' ? 22.5 : 21;
  const faceRy = cfg.faceShape === 'round' ? 22.5 : cfg.faceShape === 'square' ? 23.5 : 25.5;

  const renderFaceShape = () => {
    if (cfg.faceShape === 'square') {
      return <rect x={60 - faceRx} y={51 - faceRy} width={faceRx * 2} height={faceRy * 2} rx="13" fill={cfg.skinTone} />;
    }
    return <ellipse cx="60" cy="51" rx={faceRx} ry={faceRy} fill={cfg.skinTone} />;
  };

  const renderBackHair = () => {
    if (cfg.hairStyle === 'long') {
      return (
        <path
          d={`M${60 - faceRx - 5} 45C${60 - faceRx - 5} 23 44 15 60 15C76 15 ${60 + faceRx + 5} 23 ${60 + faceRx + 5} 45V78C${60 + faceRx + 5} 82 ${60 + faceRx} 84 78 84H42C${60 - faceRx} 84 ${60 - faceRx - 5} 82 ${60 - faceRx - 5} 78V45Z`}
          fill={cfg.hairColor}
        />
      );
    }
    return null;
  };

  const renderFrontHair = () => {
    switch (cfg.hairStyle) {
      case 'buzz':
        return (
          <path
            d={`M${60 - faceRx + 1} 42C${60 - faceRx} 28 46 21 60 21C74 21 ${60 + faceRx} 28 ${60 + faceRx - 1} 42C77 32 70 28 60 28C50 28 43 32 ${60 - faceRx + 1} 42Z`}
            fill={cfg.hairColor}
            opacity="0.55"
          />
        );
      case 'parted':
        return (
          <path
            d={`M${60 - faceRx} 46C${60 - faceRx - 2} 28 46 18 60 18C74 18 ${60 + faceRx + 2} 28 ${60 + faceRx} 46C79 37 73 32 61 31C56 31 53 33 50 38C45 34 41 37 ${60 - faceRx} 46Z`}
            fill={cfg.hairColor}
          />
        );
      case 'slicked':
        return (
          <path
            d={`M${60 - faceRx - 1} 44C${60 - faceRx - 2} 25 45 16 60 16C75 16 ${60 + faceRx + 2} 25 ${60 + faceRx + 1} 44C77 32 70 26 60 26C50 26 43 32 ${60 - faceRx - 1} 44Z`}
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
      {/* Shoulders & Suit Jacket */}
      <path
        d={`M${60 - shoulderWidth} 120C${60 - shoulderWidth} ${shoulderTopY + 12} ${60 - shoulderWidth * 0.58} ${shoulderTopY} 60 ${shoulderTopY}C${60 + shoulderWidth * 0.58} ${shoulderTopY} ${60 + shoulderWidth} ${shoulderTopY + 12} ${60 + shoulderWidth} 120H${60 - shoulderWidth}Z`}
        fill={cfg.suitColor}
      />
      {/* Jacket lapels */}
      <path d={`M44 ${shoulderTopY + 2}L60 118L42 118L36 ${shoulderTopY + 10}L44 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />
      <path d={`M76 ${shoulderTopY + 2}L60 118L78 118L84 ${shoulderTopY + 10}L76 ${shoulderTopY + 2}Z`} fill="rgba(0,0,0,0.22)" />

      {/* Shirt collar */}
      <path d={`M47 ${shoulderTopY + 1}L60 107L73 ${shoulderTopY + 1}L60 ${shoulderTopY + 4}L47 ${shoulderTopY + 1}Z`} fill="#f8fafc" />
      {!cfg.hasTie && (
        <path d={`M57 ${shoulderTopY + 4}L60 95L63 ${shoulderTopY + 4}`} stroke="rgba(15,23,42,0.35)" strokeWidth="1.6" />
      )}

      {/* Optional Tie */}
      {cfg.hasTie && (
        <path d={`M57 ${shoulderTopY + 5}H63L65 ${shoulderTopY + 11}L60 116L55 ${shoulderTopY + 11}L57 ${shoulderTopY + 5}Z`} fill={cfg.tieColor} />
      )}

      {/* Neck */}
      <rect x="52" y="70" width="16" height="19" rx="7" fill={skinShadow} />
      <path d="M52 75C55 79 65 79 68 75V72H52V75Z" fill="rgba(0,0,0,0.14)" />

      {/* Ears */}
      <ellipse cx={60 - faceRx - 1.5} cy="52" rx="4.2" ry="6.2" fill={skinShadow} />
      <ellipse cx={60 + faceRx + 1.5} cy="52" rx="4.2" ry="6.2" fill={skinShadow} />

      {/* Back Hair (Long) */}
      {renderBackHair()}

      {/* Face */}
      {renderFaceShape()}

      {/* Full Beard */}
      {cfg.beard === 'full' && (
        <path
          d={`M${60 - faceRx + 2} 55C${60 - faceRx + 2} 69 49 77 60 77C71 77 ${60 + faceRx - 2} 69 ${60 + faceRx - 2} 55C76 62 69 68 60 68C51 68 44 62 ${60 - faceRx + 2} 55Z`}
          fill={cfg.hairColor}
          opacity="0.82"
        />
      )}

      {/* Hair */}
      {renderFrontHair()}

      {/* Eyebrows */}
      <path d="M46.5 43.5C49.5 41.8 53 41.8 55.5 43.2" stroke={cfg.hairColor} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M64.5 43.2C67 41.8 70.5 41.8 73.5 43.5" stroke={cfg.hairColor} strokeWidth="2.3" strokeLinecap="round" />

      {/* Eyes */}
      <circle cx="51.5" cy="50" r="2.4" fill="#1e242d" />
      <circle cx="68.5" cy="50" r="2.4" fill="#1e242d" />

      {/* Optional Glasses */}
      {cfg.glasses && (
        <g stroke="#1e293b" strokeWidth="2.2" fill="rgba(255,255,255,0.1)">
          <rect x="44" y="44.5" width="13.5" height="10" rx="3" />
          <rect x="62.5" y="44.5" width="13.5" height="10" rx="3" />
          <line x1="57.5" y1="49" x2="62.5" y2="49" />
          <line x1={60 - faceRx} y1="48.5" x2="44" y2="48.5" />
          <line x1="76" y1="48.5" x2={60 + faceRx} y2="48.5" />
        </g>
      )}

      {/* Nose */}
      <path d="M60 51L58.5 58H61.5" stroke={skinShadow} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Mustache / Beard Mustache */}
      {(cfg.beard === 'mustache' || cfg.beard === 'full') && (
        <path
          d="M52 61.5C55 59.5 58.5 59.8 60 61C61.5 59.8 65 59.5 68 61.5C65.5 63.2 62.5 63.4 60 62.5C57.5 63.4 54.5 63.2 52 61.5Z"
          fill={cfg.hairColor}
        />
      )}

      {/* Smile */}
      <path
        d="M53.5 64.8C56.8 67.4 63.2 67.4 66.5 64.8"
        stroke={cfg.beard === 'full' ? '#f1e4d6' : '#85583a'}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
};
