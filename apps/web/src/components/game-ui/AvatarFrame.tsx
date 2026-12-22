import { useEffect, useState, type ReactNode } from 'react';
import {
  AVATAR_FRAME_BY_ID,
  COLLECTOR_AVATAR_BY_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
} from '@manhwa-arena/shared';

interface AvatarFrameProps {
  frameId?: string;
  collectorAvatarId?: string | null;
  children: ReactNode;
  className?: string;
  sizeClass?: string;
}

export function AvatarFrame({
  frameId = DEFAULT_EQUIPPED_FRAME_ID,
  collectorAvatarId,
  children,
  className = '',
  sizeClass = 'h-12 w-12',
}: AvatarFrameProps) {
  const def =
    AVATAR_FRAME_BY_ID.get(frameId) ??
    AVATAR_FRAME_BY_ID.get(DEFAULT_EQUIPPED_FRAME_ID)!;
  const collectorDef = collectorAvatarId
    ? COLLECTOR_AVATAR_BY_ID.get(collectorAvatarId)
    : undefined;
  const [collectorFailed, setCollectorFailed] = useState(false);

  useEffect(() => {
    setCollectorFailed(false);
  }, [collectorAvatarId]);

  const tier =
    def.tier ??
    (def.rarity === 'legendary' || def.style === 'monarch' || def.style === 'flame' || def.style === 'lantern'
      ? 'legendary'
      : def.unlockedByDefault || def.style === 'stone'
        ? 'base'
        : 'metallic');

  const isLegendary = tier === 'legendary';
  const isMetallic = tier === 'metallic';

  const frameBackground = isLegendary
    ? `conic-gradient(from var(--frame-angle), ${def.accentColor} 0deg, ${def.primaryColor} 75deg, ${def.secondaryColor} 150deg, ${def.accentColor} 220deg, ${def.primaryColor} 295deg, ${def.accentColor} 360deg)`
    : isMetallic
      ? `linear-gradient(145deg, ${def.accentColor} 0%, ${def.primaryColor} 40%, ${def.secondaryColor} 72%, ${def.accentColor} 100%)`
      : `linear-gradient(155deg, ${def.accentColor} 0%, ${def.primaryColor} 48%, ${def.secondaryColor} 100%)`;

  const showCollectorImage = Boolean(collectorDef && !collectorFailed);

  return (
    <div
      className={[
        'relative rounded-full p-[3px] shrink-0',
        isLegendary ? 'avatar-frame-tier-legendary' : isMetallic ? 'avatar-frame-tier-metallic' : '',
        sizeClass,
        className,
      ].join(' ')}
      style={{
        background: frameBackground,
        boxShadow: isLegendary
          ? `0 6px 16px rgba(0,0,0,0.92), 0 0 18px ${def.glowColor}, 0 0 0 1.5px #07070d`
          : isMetallic
            ? `0 6px 14px rgba(0,0,0,0.9), 0 0 13px ${def.glowColor}, 0 0 0 1.5px #07070d`
            : `0 4px 12px rgba(0,0,0,0.85), 0 0 0 1.5px #07070d`,
      }}
      title={collectorDef ? `${def.nameFa} — ${collectorDef.nameFa}` : def.nameFa}
    >
      {/* عبور بازتاب نور مورب (Specular Sheen) برای سطح متالیک درخشان و افسانه‌ای */}
      {(isMetallic || isLegendary) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full overflow-hidden z-[5]"
        >
          <div className="avatar-frame-sheen" />
        </div>
      )}

      {/* تزئینات SVG برداری تیز با حرکت stroke-dashoffset (بدون Canvas) */}
      {tier !== 'base' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className="pointer-events-none absolute -inset-[4px] w-[calc(100%+8px)] h-[calc(100%+8px)] z-10 overflow-visible"
          fill="none"
        >
          <circle
            cx="32"
            cy="32"
            r="30.5"
            stroke={def.primaryColor}
            strokeWidth={isLegendary ? '1.8' : '1.4'}
            strokeOpacity={isLegendary ? '0.9' : '0.65'}
            strokeDasharray={isLegendary ? '18 12' : '8 6'}
            className={isLegendary ? 'avatar-frame-svg-energy' : undefined}
          />
          {def.style === 'monarch' && (
            <path
              d="M22 6l4.5-5.5L32 5l5.5-4.5L42 6l-1.5 3h-17L22 6z"
              fill={def.primaryColor}
              stroke="#090a10"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          )}
          {def.style === 'flame' && (
            <>
              <path
                d="M11 21c-2.5-5.5.8-10.5 3.5-12.5-0.3 3.2 1 5.2 2.2 6.8"
                stroke="#fde047"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M53 21c2.5-5.5-.8-10.5-3.5-12.5 0.3 3.2-1 5.2-2.2 6.8"
                stroke="#fde047"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
          {def.style === 'blossom' && (
            <>
              <polygon points="10,16 12,20 10,24 8,20" fill="#fecdd3" stroke="#090a10" strokeWidth="0.6" />
              <polygon points="54,40 56,44 54,48 52,44" fill="#fda4af" stroke="#090a10" strokeWidth="0.6" />
            </>
          )}
          {def.style === 'lantern' && (
            <>
              <polygon points="32,-1 35,3.5 32,7.5 29,3.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="0.9" />
              <polygon points="32,56.5 35,61 32,65 29,61" fill="#22d3ee" stroke="#083344" strokeWidth="0.9" />
              <polygon points="2,32 5.5,29.5 7,32 5.5,34.5" fill="#7dd3fc" />
              <polygon points="62,32 58.5,29.5 57,32 58.5,34.5" fill="#7dd3fc" />
            </>
          )}
          {def.style === 'shadow' && (
            <>
              <path d="M12 12l5 2M52 12l-5 2M12 52l5-2M52 52l-5-2" stroke="#c084fc" strokeWidth="1.6" strokeLinecap="round" />
            </>
          )}
        </svg>
      )}

      <div className="relative z-0 h-full w-full rounded-full overflow-hidden flex items-center justify-center bg-[#0d0f18]">
        {showCollectorImage && collectorDef ? (
          <img
            src={collectorDef.imageUrl}
            alt={collectorDef.nameFa}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center"
            onError={() => setCollectorFailed(true)}
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
