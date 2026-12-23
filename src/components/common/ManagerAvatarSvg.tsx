import React from 'react';

export type ManagerAvatarStyleId = 'short' | 'bald' | 'glasses' | 'long';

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
  { id: 'camel', label: 'キャメル', hex: '#6f593f', tieHex: '#1e3a5f' }
];

export const MANAGER_AVATAR_STYLES: Array<{ id: ManagerAvatarStyleId; label: string }> = [
  { id: 'short', label: '短髪' },
  { id: 'bald', label: '坊主・髭' },
  { id: 'glasses', label: '眼鏡' },
  { id: 'long', label: '長髪' }
];

export function encodeManagerAvatar(style: ManagerAvatarStyleId, suitHex: string): string {
  return `svg:${style}:${suitHex}`;
}

export function parseManagerAvatar(avatar?: string): {
  style: ManagerAvatarStyleId;
  suitHex: string;
  tieHex: string;
  isCustomSvg: boolean;
} {
  if (avatar && avatar.startsWith('svg:')) {
    const parts = avatar.split(':');
    const rawStyle = parts[1] as ManagerAvatarStyleId;
    const rawSuit = parts[2] || MANAGER_SUIT_COLORS[0].hex;
    const style: ManagerAvatarStyleId = ['short', 'bald', 'glasses', 'long'].includes(rawStyle) ? rawStyle : 'short';
    const matched = MANAGER_SUIT_COLORS.find(c => c.hex.toLowerCase() === rawSuit.toLowerCase());
    return {
      style,
      suitHex: rawSuit,
      tieHex: matched?.tieHex || '#38bdf8',
      isCustomSvg: true
    };
  }
  return {
    style: 'short',
    suitHex: MANAGER_SUIT_COLORS[0].hex,
    tieHex: MANAGER_SUIT_COLORS[0].tieHex,
    isCustomSvg: false
  };
}

interface Props {
  avatar?: string;
  styleId?: ManagerAvatarStyleId;
  suitColor?: string;
  size?: number;
  className?: string;
}

export const ManagerAvatarSvg: React.FC<Props> = ({
  avatar,
  styleId,
  suitColor,
  size = 120,
  className = ''
}) => {
  const parsed = parseManagerAvatar(avatar);
  const activeStyle: ManagerAvatarStyleId = styleId || parsed.style;
  const activeSuit = suitColor || parsed.suitHex;
  const activeTie =
    MANAGER_SUIT_COLORS.find(c => c.hex.toLowerCase() === activeSuit.toLowerCase())?.tieHex || parsed.tieHex;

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
        d="M16 120C16 96 34 83 60 83C86 83 104 96 104 120H16Z"
        fill={activeSuit}
      />
      {/* Subtle jacket lapels */}
      <path d="M44 85L60 118L42 118L36 92L44 85Z" fill="rgba(0,0,0,0.22)" />
      <path d="M76 85L60 118L78 118L84 92L76 85Z" fill="rgba(0,0,0,0.22)" />
      {/* Shirt collar */}
      <path d="M47 84L60 107L73 84L60 87L47 84Z" fill="#f8fafc" />
      {/* Tie */}
      <path d="M57 88H63L65 94L60 116L55 94L57 88Z" fill={activeTie} />
      {/* Neck */}
      <rect x="52" y="70" width="16" height="19" rx="7" fill="#d8aa86" />
      <path d="M52 75C55 79 65 79 68 75V72H52V75Z" fill="rgba(0,0,0,0.12)" />

      {/* Ears */}
      <ellipse cx="36" cy="52" rx="4.5" ry="6.5" fill="#d8aa86" />
      <ellipse cx="84" cy="52" rx="4.5" ry="6.5" fill="#d8aa86" />

      {/* Long hair behind face */}
      {activeStyle === 'long' && (
        <path
          d="M32 45C32 24 44 16 60 16C76 16 88 24 88 45V78C88 81 84 83 78 83H42C36 83 32 81 32 78V45Z"
          fill="#22252a"
        />
      )}

      {/* Face */}
      <ellipse cx="60" cy="51" rx="22" ry="25" fill="#e5ba96" />

      {/* Hair styles */}
      {activeStyle === 'short' && (
        <path
          d="M37 47C36 30 46 21 60 21C74 21 84 30 83 47C80 39 74 34 65 33C56 32 45 35 37 47Z"
          fill="#272b33"
        />
      )}
      {activeStyle === 'glasses' && (
        <path
          d="M37 45C37 28 46 20 61 20C74 20 83 28 83 45C78 36 69 32 58 33C49 34 42 38 37 45Z"
          fill="#20252d"
        />
      )}
      {activeStyle === 'long' && (
        <path
          d="M36 47C36 28 46 19 60 19C74 19 84 28 84 47C79 37 72 33 60 33C48 33 41 37 36 47Z"
          fill="#22252a"
        />
      )}
      {activeStyle === 'bald' && (
        <>
          <path d="M48 28C54 25 65 25 71 28" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" strokeLinecap="round" />
          {/* Subtle beard / stubble */}
          <path
            d="M40 55C40 69 49 76 60 76C71 76 80 69 80 55C77 62 70 67 60 67C50 67 43 62 40 55Z"
            fill="rgba(35,38,44,0.68)"
          />
        </>
      )}

      {/* Eyebrows */}
      <path d="M47 44C49.5 42.3 53 42.3 55.5 43.8" stroke="#22262e" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M64.5 43.8C67 42.3 70.5 42.3 73 44" stroke="#22262e" strokeWidth="2.3" strokeLinecap="round" />

      {/* Eyes */}
      <circle cx="51.5" cy="50.5" r="2.5" fill="#1e242d" />
      <circle cx="68.5" cy="50.5" r="2.5" fill="#1e242d" />

      {/* Glasses frame */}
      {activeStyle === 'glasses' && (
        <g stroke="#1e293b" strokeWidth="2.2" fill="rgba(255,255,255,0.08)">
          <rect x="44" y="45" width="13.5" height="10" rx="3" />
          <rect x="62.5" y="45" width="13.5" height="10" rx="3" />
          <line x1="57.5" y1="49.5" x2="62.5" y2="49.5" />
          <line x1="39" y1="49" x2="44" y2="49" />
          <line x1="76" y1="49" x2="81" y2="49" />
        </g>
      )}

      {/* Nose */}
      <path d="M60 51.5L58.5 58.5H61.5" stroke="#b98662" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Calm confident smile */}
      <path
        d="M53.5 64C56.8 66.8 63.2 66.8 66.5 64"
        stroke={activeStyle === 'bald' ? '#f1e4d6' : '#85583a'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
};
