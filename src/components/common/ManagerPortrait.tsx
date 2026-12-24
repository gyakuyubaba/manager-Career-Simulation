import React, { useState, lazy, Suspense } from 'react';
import { ManagerProfile } from '../../types/game';
import { ManagerAvatarSvg, parseManagerAppearance } from './ManagerAvatarSvg';

const LazyManagerAvatar3D = lazy(() =>
  import('./ManagerAvatar3D').then(m => ({ default: m.ManagerAvatar3D }))
);

interface Props {
  manager: ManagerProfile;
  clubColor?: string;
  size?: number;
  height?: number;
  className?: string;
  showModeToggle?: boolean;
  /** Default view keeps GPU idle at 0%: shows captured 3D snapshot when available, else exact 2D model. */
  defaultMode?: 'portrait' | '2d' | '3d';
}

/**
 * Lightweight manager portrait that always reflects the user's ACTUAL created 3D/2D model.
 * - Uses the saved 3D portrait snapshot (0ms GPU cost!) when available.
 * - Falls back cleanly to their exact configured 2D avatar SVG.
 * - Only mounts live interactive WebGL when the user explicitly selects `3D`.
 */
export const ManagerPortrait: React.FC<Props> = ({
  manager,
  clubColor = '#2563eb',
  size = 124,
  height,
  className = '',
  showModeToggle = false,
  defaultMode = 'portrait'
}) => {
  const hasSnapshot = Boolean(manager.avatarSnapshot && manager.avatarSnapshot.startsWith('data:image/'));
  const [mode, setMode] = useState<'portrait' | '2d' | '3d'>(defaultMode);
  const frameHeight = height ?? size;

  const appearance = parseManagerAppearance(manager.avatar);

  return (
    <div
      className={`relative overflow-hidden bg-[#0c1320] ${className}`}
      style={{ width: size, height: frameHeight }}
    >
      {mode === '3d' ? (
        <Suspense
          fallback={
            <div className="w-full h-full flex items-end justify-center manager-card-stripes">
              <ManagerAvatarSvg avatar={manager.avatar} size={Math.round(Math.min(size, frameHeight) * 0.92)} />
            </div>
          }
        >
          <LazyManagerAvatar3D
            appearance={appearance}
            config3d={{ ...(manager.avatar3d || {}), lighting: 'press' }}
            height={frameHeight}
            interactive
            showControls={false}
            clubColor={clubColor}
          />
        </Suspense>
      ) : mode === 'portrait' && hasSnapshot ? (
        <img
          src={manager.avatarSnapshot}
          alt={manager.name}
          className="w-full h-full object-cover object-top"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full manager-card-stripes flex items-end justify-center">
          <ManagerAvatarSvg avatar={manager.avatar} size={Math.round(Math.min(size, frameHeight) * 0.95)} />
        </div>
      )}

      {showModeToggle && (
        <div className="absolute bottom-1.5 right-1.5 z-10 inline-flex rounded bg-[#0b0f17]/90 border border-white/15 p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => setMode(hasSnapshot ? 'portrait' : '2d')}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-none cursor-pointer ${
              mode !== '3d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {hasSnapshot ? '写真' : '2D'}
          </button>
          <button
            type="button"
            onClick={() => setMode('3d')}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-none cursor-pointer ${
              mode === '3d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            3D
          </button>
        </div>
      )}
    </div>
  );
};
