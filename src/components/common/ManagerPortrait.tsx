import React from 'react';
import { ManagerProfile } from '../../types/game';
import { ManagerAvatarSvg } from './ManagerAvatarSvg';

interface Props {
  manager: ManagerProfile;
  clubColor?: string;
  size?: number;
  height?: number;
  className?: string;
  showModeToggle?: boolean;
  defaultMode?: 'portrait' | '2d' | '3d';
}

/**
 * Lightweight 2D manager portrait reflecting the user's configured avatar.
 */
export const ManagerPortrait: React.FC<Props> = ({
  manager,
  size = 124,
  height,
  className = ''
}) => {
  const frameHeight = height ?? size;

  return (
    <div
      className={`relative overflow-hidden bg-[#0c1320] manager-card-stripes flex items-end justify-center ${className}`}
      style={{ width: size, height: frameHeight }}
    >
      <ManagerAvatarSvg
        avatar={manager.avatar}
        size={Math.round(Math.min(size, frameHeight) * 0.95)}
      />
    </div>
  );
};
