import type { ReactNode } from 'react';
import {
  AVATAR_FRAME_BY_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
} from '@manhwa-arena/shared';

interface AvatarFrameProps {
  frameId?: string;
  children: ReactNode;
  className?: string;
  sizeClass?: string;
}

export function AvatarFrame({
  frameId = DEFAULT_EQUIPPED_FRAME_ID,
  children,
  className = '',
  sizeClass = 'h-12 w-12',
}: AvatarFrameProps) {
  const def =
    AVATAR_FRAME_BY_ID.get(frameId) ??
    AVATAR_FRAME_BY_ID.get(DEFAULT_EQUIPPED_FRAME_ID)!;

  return (
    <div
      className={`relative rounded-full p-[3px] shrink-0 ${sizeClass} ${className}`}
      style={{
        background: `linear-gradient(155deg, ${def.accentColor} 0%, ${def.primaryColor} 48%, ${def.secondaryColor} 100%)`,
        boxShadow: `0 6px 14px rgba(0,0,0,0.9), 0 0 12px ${def.glowColor}, 0 0 0 1.5px #07070d`,
      }}
      title={def.nameFa}
    >
      {/* جزئیات تزئینی SVG بر اساس نوع قاب */}
      {def.style !== 'stone' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className="pointer-events-none absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] z-10"
          fill="none"
        >
          <circle
            cx="32"
            cy="32"
            r="30"
            stroke={def.primaryColor}
            strokeWidth="1.6"
            strokeDasharray={def.style === 'shadow' ? '6 4' : def.style === 'lantern' ? '10 3' : undefined}
          />
          {def.style === 'monarch' && (
            <path d="M24 6l4-5 4 4 4-4 4 5" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {def.style === 'flame' && (
            <>
              <path d="M12 22c-2-5 1-9 3-11" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
              <path d="M52 22c2-5-1-9-3-11" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
            </>
          )}
          {def.style === 'blossom' && (
            <>
              <circle cx="10" cy="20" r="2.6" fill="#fecdd3" />
              <circle cx="54" cy="44" r="2.6" fill="#fda4af" />
            </>
          )}
          {def.style === 'lantern' && (
            <>
              <circle cx="32" cy="2.5" r="2.4" fill="#bae6fd" />
              <circle cx="32" cy="61.5" r="2.4" fill="#22d3ee" />
            </>
          )}
        </svg>
      )}

      <div className="relative z-0 h-full w-full rounded-full overflow-hidden flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
