import React from 'react';
import { getContrastInkColor } from './FootballVisuals';

interface Props {
  name?: string;
  shortName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  size?: number;
  className?: string;
}

export const ClubEmblem: React.FC<Props> = ({
  shortName = 'CLB',
  primaryColor = '#1e3a5f',
  secondaryColor = '#f8fafc',
  size = 40,
  className = ''
}) => {
  const safePrimary = primaryColor || '#1e3a5f';
  const safeSecondary = secondaryColor || '#f8fafc';
  const ink = getContrastInkColor(safePrimary);
  const label = (shortName || 'CLB').slice(0, 3).toUpperCase();
  const fontSize = label.length >= 3 ? 11.5 : 13.5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Shield Outer */}
      <path
        d="M24 2L43 9V25.5C43 37.5 34.8 45.8 24 50C13.2 45.8 5 37.5 5 25.5V9L24 2Z"
        fill={safePrimary}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.8"
      />
      {/* Diagonal Accent Band */}
      <path
        d="M7.5 28L40.5 15V22.5L7.5 35.5V28Z"
        fill={safeSecondary}
        fillOpacity="0.18"
      />
      {/* Inner Crest Rim */}
      <path
        d="M24 5.5L39.5 11.2V25.3C39.5 35.2 32.8 42.4 24 46.2C15.2 42.4 8.5 35.2 8.5 25.3V11.2L24 5.5Z"
        stroke={safeSecondary}
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      {/* Top Crown Bar */}
      <path d="M18 11.5H30" stroke={safeSecondary} strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" />
      {/* Short Name */}
      <text
        x="24"
        y="30.5"
        textAnchor="middle"
        fill={ink}
        fontSize={fontSize}
        fontWeight="800"
        fontFamily="Barlow Condensed, Plus Jakarta Sans, sans-serif"
        letterSpacing="0.04em"
      >
        {label}
      </text>
    </svg>
  );
};
