import { useEffect, useState } from 'react';
import {
  ARENA_THEME_BY_ID,
  BANNER_BY_ID,
  CHAT_STYLE_BY_ID,
  DEFAULT_ARENA_THEME_ID,
  DEFAULT_BANNER_ID,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_PROFILE_SKIN_ID,
  DEFAULT_SHOWCASE_AURA_ID,
  DEFAULT_TITLE_ID,
  PROFILE_BADGE_BY_ID,
  PROFILE_SKIN_BY_ID,
  SHOWCASE_AURA_BY_ID,
  TITLE_BY_ID,
} from '@manhwa-arena/shared';
import { ArenaWeatherCanvas } from '../arena/ArenaWeatherCanvas';
import { useSettingsStore } from '../../store/settingsStore';
import { GameIcon } from './GameIcon';

const TITLE_RARITY_META: Record<
  string,
  {
    icon: string;
    borderAlpha: string;
    innerBg: (bg: string, color: string) => string;
    hasSheen: boolean;
  }
> = {
  common: {
    icon: 'shield',
    borderAlpha: '66',
    innerBg: () => 'linear-gradient(135deg, rgba(24, 31, 46, 0.96) 0%, rgba(12, 16, 26, 0.96) 100%)',
    hasSheen: false,
  },
  rare: {
    icon: 'crystal',
    borderAlpha: '88',
    innerBg: (bg, c) => `linear-gradient(135deg, rgba(10, 15, 26, 0.96) 0%, ${bg} 55%, ${c}28 100%)`,
    hasSheen: false,
  },
  epic: {
    icon: 'sparkle',
    borderAlpha: '99',
    innerBg: (bg, c) => `linear-gradient(135deg, rgba(12, 10, 20, 0.96) 0%, ${bg} 52%, ${c}30 100%)`,
    hasSheen: true,
  },
  legendary: {
    icon: 'crown',
    borderAlpha: 'AA',
    innerBg: (bg, c) => `linear-gradient(135deg, rgba(18, 11, 24, 0.96) 0%, ${bg} 48%, ${c}36 100%)`,
    hasSheen: true,
  },
};

export function PlayerTitleBadge({
  titleId,
  compact = false,
  className = '',
}: {
  titleId?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const def = TITLE_BY_ID.get(titleId || DEFAULT_TITLE_ID) ?? TITLE_BY_ID.get(DEFAULT_TITLE_ID);
  if (!def) return null;

  const meta = TITLE_RARITY_META[def.rarity] ?? TITLE_RARITY_META.common!;

  return (
    <span
      title={def.descriptionFa}
      className={[
        'relative inline-flex items-center rounded-md border font-bold tracking-tight overflow-hidden select-none shrink-0',
        meta.hasSheen ? 'title-sheen' : '',
        compact
          ? 'gap-1.5 h-[22px] px-2 text-[9.5px] leading-none'
          : 'gap-1.5 h-[26px] px-2.5 text-[11px] leading-none',
        className,
      ].join(' ')}
      style={{
        color: def.textColor,
        background: meta.innerBg(def.badgeBg, def.textColor),
        borderColor: `${def.textColor}${meta.borderAlpha}`,
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(0,0,0,0.45), 0 2px 8px rgba(0,0,0,0.38)',
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none relative z-10 inline-flex items-center justify-center rounded-sm shrink-0"
        style={{
          color: def.textColor,
          background: `${def.textColor}1F`,
          width: compact ? '14px' : '16px',
          height: compact ? '14px' : '16px',
        }}
      >
        <GameIcon
          name={meta.icon}
          className={compact ? 'h-2.5 w-2.5 text-current' : 'h-3 w-3 text-current'}
        />
      </span>
      <span
        className="relative z-10 whitespace-nowrap"
        style={{ textShadow: '0 1px 1px rgba(0,0,0,0.85)' }}
      >
        {def.nameFa}
      </span>
    </span>
  );
}

export function BannerBackground({
  bannerId,
  className = '',
}: {
  bannerId?: string | null;
  className?: string;
}) {
  const def = BANNER_BY_ID.get(bannerId || DEFAULT_BANNER_ID) ?? BANNER_BY_ID.get(DEFAULT_BANNER_ID);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [bannerId]);
  if (!def) return null;

  const showImage = Boolean(def.imageUrl && !imgFailed);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={{ background: def.gradientCss }}
    >
      {showImage && (
        <>
          <img
            src={def.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center"
            onError={() => setImgFailed(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-l from-black/70 via-black/35 to-black/65" />
        </>
      )}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: `inset 0 0 36px ${def.glowColor}`,
        }}
      />
    </div>
  );
}

export function ChatStylePreview({
  chatStyleId,
  sampleName = 'شکارچی سایه',
  sampleText = 'آماده حمله به برج!',
  compact = false,
}: {
  chatStyleId?: string | null;
  sampleName?: string;
  sampleText?: string;
  compact?: boolean;
}) {
  const def =
    CHAT_STYLE_BY_ID.get(chatStyleId || DEFAULT_CHAT_STYLE_ID) ??
    CHAT_STYLE_BY_ID.get(DEFAULT_CHAT_STYLE_ID);
  if (!def) return null;

  return (
    <div
      className={[
        'w-full rounded-lg border text-right',
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5',
      ].join(' ')}
      style={{
        backgroundColor: def.bubbleBg,
        borderColor: def.bubbleBorder,
        boxShadow: def.nameGlow !== 'none' ? `0 0 12px ${def.bubbleBorder}` : undefined,
      }}
    >
      <div
        className="text-[10px] font-black truncate"
        style={{
          color: def.nameColor,
          textShadow: def.nameGlow !== 'none' ? def.nameGlow : undefined,
        }}
      >
        {sampleName}
      </div>
      <div className="text-[9.5px] text-slate-100/90 truncate">{sampleText}</div>
    </div>
  );
}

export function ArenaThemeOverlay({
  themeId,
  className = '',
  paused = false,
}: {
  themeId?: string | null;
  className?: string;
  paused?: boolean;
}) {
  const weatherParticlesEnabled = useSettingsStore((s) => s.weatherParticlesEnabled);
  const def =
    ARENA_THEME_BY_ID.get(themeId || DEFAULT_ARENA_THEME_ID) ??
    ARENA_THEME_BY_ID.get(DEFAULT_ARENA_THEME_ID);
  if (!def || def.style === 'default') return null;

  const weather = def.weatherEffect ?? 'none';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] overflow-hidden ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{ background: def.overlayGradient }}
      />
      <div
        className="absolute inset-x-0 top-0 h-28"
        style={{
          background: `radial-gradient(ellipse at 50% 0%, ${def.ambientColor} 0%, transparent 72%)`,
        }}
      />
      {weatherParticlesEnabled && weather !== 'none' && <ArenaWeatherCanvas effect={weather} paused={paused} />}
    </div>
  );
}

export { FinisherVfxOverlay, type FinisherVfxIntensity, type FinisherVfxOverlayProps } from '../arena/FinisherVfxOverlay';

export function getProfileSkinClass(skinId?: string | null): string {
  const def =
    PROFILE_SKIN_BY_ID.get(skinId || DEFAULT_PROFILE_SKIN_ID) ??
    PROFILE_SKIN_BY_ID.get(DEFAULT_PROFILE_SKIN_ID);
  return def?.cssClass ?? 'profile-skin-default';
}

const MEDALLION_CLIP =
  'polygon(50% 0%, 92% 24%, 92% 76%, 50% 100%, 8% 76%, 8% 24%)';

export function ProfileBadgeChip({
  badgeId,
  compact = false,
}: {
  badgeId: string;
  compact?: boolean;
}) {
  const def = PROFILE_BADGE_BY_ID.get(badgeId);
  if (!def) return null;

  return (
    <span
      title={`${def.nameFa} — ${def.descriptionFa}`}
      className={[
        'inline-flex items-center p-[1px] select-none shrink-0',
        compact ? 'rounded-md' : 'rounded-lg',
      ].join(' ')}
      style={{
        background: `linear-gradient(135deg, ${def.accentColor}CC 0%, ${def.primaryColor}AA 52%, rgba(20, 26, 40, 0.95) 100%)`,
        boxShadow: `0 2px 8px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.22)`,
      }}
    >
      <span
        className={[
          'relative inline-flex items-center overflow-hidden font-bold',
          compact
            ? 'gap-1.5 rounded-[5px] pl-2 pr-1 py-[3px] text-[9.5px] leading-none'
            : 'gap-2 rounded-[7px] pl-3 pr-1.5 py-1 text-[11px] leading-tight',
        ].join(' ')}
        style={{
          color: def.accentColor,
          background: `linear-gradient(90deg, rgba(10, 14, 24, 0.96) 0%, rgba(16, 21, 34, 0.96) 58%, ${def.primaryColor}2E 100%)`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.55)`,
        }}
      >
        {/* مدالیون شش‌ضلعی میناکاری‌شده با قاب دوپله متالیک و هاله رنگی پشت آیکون */}
        <span
          aria-hidden="true"
          className={[
            'relative inline-flex items-center justify-center shrink-0 p-[1px]',
            compact ? 'h-5 w-5' : 'h-7 w-7',
          ].join(' ')}
          style={{
            clipPath: MEDALLION_CLIP,
            background: `linear-gradient(180deg, ${def.accentColor} 0%, ${def.primaryColor} 60%, #1E293B 100%)`,
          }}
        >
          <span
            className="relative h-full w-full flex items-center justify-center"
            style={{
              clipPath: MEDALLION_CLIP,
              background: `radial-gradient(circle at 50% 38%, ${def.primaryColor}55 0%, #090C14 82%)`,
            }}
          >
            <GameIcon
              name={def.icon}
              className={compact ? 'relative z-10 h-3 w-3' : 'relative z-10 h-4 w-4'}
            />
          </span>
        </span>
        <span
          className="relative z-10 whitespace-nowrap tracking-tight"
          style={{ textShadow: '0 1px 0 rgba(0,0,0,0.85)' }}
        >
          {def.nameFa}
        </span>
      </span>
    </span>
  );
}

export interface ShowcaseAuraAtmosphere {
  rimLightFilter: string;
  fogColor: string;
  vignetteColor: string;
  groundShadowColor: string;
}

const SHOWCASE_AURA_ATMOSPHERE: Record<string, ShowcaseAuraAtmosphere> = {
  aura_void_rift: {
    rimLightFilter:
      'drop-shadow(0 0 14px rgba(192,132,252,0.52)) drop-shadow(0 0 3px rgba(216,180,254,0.68)) drop-shadow(0 12px 22px rgba(9,4,20,0.85))',
    fogColor: 'rgba(19, 7, 36, 0.94)',
    vignetteColor: 'rgba(12, 4, 24, 0.72)',
    groundShadowColor: 'rgba(8, 2, 18, 0.88)',
  },
  aura_golden_flame: {
    rimLightFilter:
      'drop-shadow(0 0 14px rgba(251,146,60,0.52)) drop-shadow(0 0 3px rgba(253,224,71,0.68)) drop-shadow(0 12px 22px rgba(24,10,2,0.85))',
    fogColor: 'rgba(28, 12, 4, 0.94)',
    vignetteColor: 'rgba(20, 8, 2, 0.7)',
    groundShadowColor: 'rgba(14, 5, 1, 0.88)',
  },
  aura_frost_storm: {
    rimLightFilter:
      'drop-shadow(0 0 14px rgba(56,189,248,0.52)) drop-shadow(0 0 3px rgba(186,230,253,0.7)) drop-shadow(0 12px 22px rgba(4,16,28,0.85))',
    fogColor: 'rgba(6, 20, 34, 0.94)',
    vignetteColor: 'rgba(4, 14, 26, 0.72)',
    groundShadowColor: 'rgba(2, 10, 20, 0.88)',
  },
  aura_sword_circle: {
    rimLightFilter:
      'drop-shadow(0 0 14px rgba(52,211,153,0.48)) drop-shadow(0 0 3px rgba(209,250,229,0.65)) drop-shadow(0 12px 22px rgba(4,20,16,0.85))',
    fogColor: 'rgba(6, 22, 18, 0.94)',
    vignetteColor: 'rgba(4, 15, 13, 0.72)',
    groundShadowColor: 'rgba(2, 10, 8, 0.88)',
  },
  aura_default: {
    rimLightFilter:
      'drop-shadow(0 0 10px rgba(167,139,250,0.28)) drop-shadow(0 12px 22px rgba(0,0,0,0.88))',
    fogColor: 'rgba(10, 10, 20, 0.94)',
    vignetteColor: 'rgba(6, 6, 14, 0.72)',
    groundShadowColor: 'rgba(3, 3, 8, 0.88)',
  },
};

export function getShowcaseAuraAtmosphere(auraId?: string | null): ShowcaseAuraAtmosphere {
  return (
    SHOWCASE_AURA_ATMOSPHERE[auraId || DEFAULT_SHOWCASE_AURA_ID] ??
    SHOWCASE_AURA_ATMOSPHERE.aura_default!
  );
}

export function ShowcaseAuraBackground({
  auraId,
  className = '',
  cinematic = false,
}: {
  auraId?: string | null;
  className?: string;
  cinematic?: boolean;
}) {
  const def =
    SHOWCASE_AURA_BY_ID.get(auraId || DEFAULT_SHOWCASE_AURA_ID) ??
    SHOWCASE_AURA_BY_ID.get(DEFAULT_SHOWCASE_AURA_ID);
  const atmosphere = getShowcaseAuraAtmosphere(auraId);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [auraId]);
  if (!def) return null;

  const showImage = Boolean(def.imageUrl && !imgFailed);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-xl ${className}`}
      style={{ background: def.gradientCss }}
    >
      {showImage && (
        <>
          <img
            src={def.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className={[
              'absolute inset-0 h-full w-full object-cover object-center',
              cinematic ? 'opacity-95 blur-[0.5px] scale-[1.03]' : 'opacity-85',
            ].join(' ')}
            onError={() => setImgFailed(true)}
          />
          {cinematic ? (
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse at 50% 44%, transparent 32%, ${atmosphere.vignetteColor} 100%)`,
              }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-t from-[#090a12]/80 via-transparent to-[#090a12]/35" />
          )}
        </>
      )}
    </div>
  );
}
