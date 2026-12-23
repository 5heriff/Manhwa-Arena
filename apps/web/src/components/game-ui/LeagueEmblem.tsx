import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { getLeagueEmblemUrl } from '../../utils/assets';
import { SmartImage } from '../common/SmartImage';
import { GameIcon } from './GameIcon';

export type LeagueEmblemSize = 'xs' | 'sm' | 'md' | 'lg';

interface LeagueEmblemProps {
  leagueId: string;
  icon?: string;
  size?: LeagueEmblemSize;
  locked?: boolean;
  animated?: boolean;
  className?: string;
}

interface TierVisualConfig {
  defaultIcon: string;
  outerBorder: string;
  innerFace: string;
  topHighlight: string;
  iconColor: string;
  coreRing: string;
  animClass: string;
  auraBg: string;
}

const DEFAULT_TIER: TierVisualConfig = {
  defaultIcon: 'medal_bronze',
  outerBorder: 'linear-gradient(180deg, #D97706 0%, #78350F 55%, #451A03 100%)',
  innerFace: 'linear-gradient(180deg, #6B3611 0%, #3E1D08 55%, #1E0F05 100%)',
  topHighlight: 'rgba(253, 186, 116, 0.55)',
  iconColor: 'text-[#FED7AA]',
  coreRing: 'rgba(251, 146, 60, 0.4)',
  animClass: 'league-fx-bronze',
  auraBg: 'radial-gradient(circle, rgba(234, 88, 12, 0.36) 0%, rgba(230, 168, 58, 0.16) 44%, transparent 72%)',
};

const TIER_VISUALS: Record<string, TierVisualConfig> = {
  rank_e: DEFAULT_TIER,
  rank_c: {
    defaultIcon: 'medal_silver',
    outerBorder: 'linear-gradient(180deg, #F1F5F9 0%, #94A3B8 55%, #475569 100%)',
    innerFace: 'linear-gradient(180deg, #475569 0%, #1E293B 55%, #0F172A 100%)',
    topHighlight: 'rgba(241, 245, 249, 0.72)',
    iconColor: 'text-[#F1F5F9]',
    coreRing: 'rgba(203, 213, 225, 0.45)',
    animClass: 'league-fx-silver',
    auraBg: 'radial-gradient(circle, rgba(203, 213, 225, 0.36) 0%, rgba(148, 163, 184, 0.14) 46%, transparent 72%)',
  },
  rank_a: {
    defaultIcon: 'medal_gold',
    outerBorder: 'linear-gradient(180deg, #FEF08A 0%, #E6A83A 50%, #92400E 100%)',
    innerFace: 'linear-gradient(180deg, #92560E 0%, #562E06 55%, #231202 100%)',
    topHighlight: 'rgba(254, 240, 138, 0.85)',
    iconColor: 'text-[#FEF08A]',
    coreRing: 'rgba(250, 204, 21, 0.55)',
    animClass: 'league-fx-gold',
    auraBg: 'radial-gradient(circle, rgba(250, 204, 21, 0.44) 0%, rgba(230, 168, 58, 0.2) 45%, transparent 74%)',
  },
  rank_s: {
    defaultIcon: 'crystal',
    outerBorder: 'linear-gradient(180deg, #BAE6FD 0%, #38BDF8 50%, #1D4ED8 100%)',
    innerFace: 'linear-gradient(180deg, #1E3A8A 0%, #0C2340 58%, #071324 100%)',
    topHighlight: 'rgba(186, 230, 253, 0.9)',
    iconColor: 'text-[#E0F2FE]',
    coreRing: 'rgba(56, 189, 248, 0.65)',
    animClass: 'league-fx-diamond',
    auraBg: 'radial-gradient(circle, rgba(56, 189, 248, 0.48) 0%, rgba(37, 99, 235, 0.22) 46%, transparent 74%)',
  },
  shadow_king: {
    defaultIcon: 'crown',
    outerBorder: 'linear-gradient(145deg, #FDE68A 0%, #E6A83A 35%, #38BDF8 70%, #FDE68A 100%)',
    innerFace: 'linear-gradient(180deg, #271E3D 0%, #12152A 55%, #080A14 100%)',
    topHighlight: 'rgba(253, 230, 138, 0.95)',
    iconColor: 'text-[#FEF3C7]',
    coreRing: 'rgba(230, 168, 58, 0.72)',
    animClass: 'league-fx-monarch',
    auraBg: 'radial-gradient(circle, rgba(250, 204, 21, 0.44) 0%, rgba(99, 102, 241, 0.34) 44%, rgba(56, 189, 248, 0.16) 60%, transparent 76%)',
  },
};

const SIZE_MAP: Record<LeagueEmblemSize, { box: string; icon: string; aura: string }> = {
  xs: { box: 'h-5 w-5', icon: 'h-3 w-3', aura: '-inset-0.5' },
  sm: { box: 'h-7 w-7', icon: 'h-4 w-4', aura: '-inset-0.5' },
  md: { box: 'h-12 w-12', icon: 'h-6 w-6', aura: '-inset-1' },
  lg: { box: 'h-14 w-14', icon: 'h-7 w-7', aura: '-inset-1.5' },
};

const SHIELD_CLIP =
  'polygon(50% 0%, 93% 18%, 93% 64%, 50% 100%, 7% 64%, 7% 18%)';

const HEX_CLIP =
  'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)';

const STAR_GLINT_CLIP =
  'polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%)';

const SHARD_CLIP =
  'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';

const RAY_CLIP =
  'polygon(50% 0%, 100% 100%, 0% 100%)';

const PLUME_CLIP =
  'polygon(52% 0%, 82% 34%, 100% 72%, 72% 100%, 28% 100%, 0% 68%, 22% 32%)';

export function LeagueEmblem({
  leagueId,
  icon,
  size = 'md',
  locked = false,
  animated = true,
  className = '',
}: LeagueEmblemProps) {
  const [imageLoaded, setImageLoaded] = useState(false);

  useLayoutEffect(() => {
    setImageLoaded(false);
  }, [leagueId]);
  const tier = TIER_VISUALS[leagueId] ?? DEFAULT_TIER;
  const sz = SIZE_MAP[size];
  const isHex = leagueId === 'rank_s' || leagueId === 'shadow_king';
  const clipShape = isHex ? HEX_CLIP : SHIELD_CLIP;
  const isLargeEnough = size === 'md' || size === 'lg';
  const showFx = animated && !locked && size !== 'xs';
  const isBronze = leagueId === 'rank_e' || !(leagueId in TIER_VISUALS);
  const isSilver = leagueId === 'rank_c';
  const isGold = leagueId === 'rank_a';
  const isDiamond = leagueId === 'rank_s';
  const isMonarch = leagueId === 'shadow_king';
  const showAura = showFx;
  const floatClass =
    showFx && isLargeEnough
      ? isMonarch
        ? 'league-float-monarch'
        : isGold
          ? 'league-float-gold'
          : ''
      : '';

  const sculptedFallback = (
    <div
      className="relative h-full w-full flex items-center justify-center overflow-hidden"
      style={{
        clipPath: clipShape,
        background: tier.outerBorder,
        padding: size === 'xs' ? '1px' : '1.5px',
      }}
    >
      <div
        className="relative h-full w-full flex items-center justify-center overflow-hidden"
        style={{
          clipPath: clipShape,
          background: tier.innerFace,
          boxShadow: `inset 0 1px 0 ${tier.topHighlight}`,
        }}
      >
        {/* نوار درخشش بالای نشان */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[38%]"
          style={{
            background: `linear-gradient(180deg, ${tier.topHighlight} 0%, transparent 100%)`,
            opacity: 0.35,
          }}
        />
        {/* حلقه درونی برای عمق بیشتر در اندازه‌های متوسط و بزرگ */}
        {(size === 'md' || size === 'lg') && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[14%] rounded-full border"
            style={{ borderColor: tier.coreRing }}
          />
        )}
        <GameIcon
          name={icon ?? tier.defaultIcon}
          className={`relative z-10 ${sz.icon} ${tier.iconColor}`}
        />
        {showFx && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 league-sheen-layer"
          />
        )}
      </div>
    </div>
  );

  return (
    <span
      className={[
        'relative inline-flex items-center justify-center shrink-0 select-none',
        sz.box,
        locked ? 'opacity-75' : '',
        showFx ? tier.animClass : '',
        className,
      ].join(' ')}
    >
      {/* هاله نورانی مخصوص هر رده در پشت نشان (GPU-only: فقط transform/opacity و radial-gradient) */}
      {showAura && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${sz.aura} rounded-full league-emblem-halo`}
          style={{ background: tier.auraBg }}
        />
      )}

      {/* برنز (سطح ۱): ساده و گرم — دو درخشش خطی مورب کهربایی و نامتقارن */}
      {showFx && isBronze && (
        <>
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-silver-slash',
              isLargeEnough ? 'top-1 -left-1.5 h-[2px] w-5' : 'top-0.5 -left-1 h-[1.5px] w-3',
            ].join(' ')}
            style={
              {
                background: 'linear-gradient(90deg, transparent 0%, #FDBA74 50%, transparent 100%)',
                '--lrot': '-38deg',
                '--ldur': '3.8s',
                '--ldelay': '0.1s',
              } as CSSProperties
            }
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-silver-slash',
              isLargeEnough ? 'bottom-1.5 -right-1 h-[1.5px] w-4' : 'bottom-1 -right-0.5 h-[1.5px] w-2.5',
            ].join(' ')}
            style={
              {
                background: 'linear-gradient(90deg, transparent 0%, #E6A83A 50%, transparent 100%)',
                '--lrot': '-44deg',
                '--ldur': '4.4s',
                '--ldelay': '2s',
              } as CSSProperties
            }
          />
        </>
      )}

      {/* نقره (سطح ۲): دو جرقه ریز نقره‌ای-یخی نامتقارن در پس‌زمینه */}
      {showFx && isSilver && (
        <>
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute rounded-full bg-[#F1F5F9] league-spark-dot',
              isLargeEnough ? 'top-0.5 right-0 h-1.5 w-1.5' : 'top-0 right-0 h-1 w-1',
            ].join(' ')}
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute rounded-full bg-[#CBD5E1] league-spark-dot league-spark-dot--delay',
              isLargeEnough ? 'bottom-1 left-0 h-1 w-1' : 'bottom-0.5 left-0 h-[3px] w-[3px]',
            ].join(' ')}
          />
        </>
      )}

      {/* طلا (سطح ۳): باشکوه و خورشیدی — پرتوهای نامتقارن زرین + یک شراره تاج */}
      {showFx && isGold && (
        <>
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-gold-ray',
              isLargeEnough ? '-top-1 right-2 h-3.5 w-1.5' : '-top-0.5 right-1 h-2 w-1',
            ].join(' ')}
            style={
              {
                clipPath: RAY_CLIP,
                background: 'linear-gradient(180deg, #FEF9C3 0%, rgba(250, 204, 21, 0.45) 55%, transparent 100%)',
                '--lrot': '26deg',
                '--ldur': '2.9s',
                '--ldelay': '0s',
              } as CSSProperties
            }
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-gold-ray',
              isLargeEnough ? 'top-1.5 -left-0.5 h-3 w-1' : 'top-1 -left-0.5 h-2 w-1',
            ].join(' ')}
            style={
              {
                clipPath: RAY_CLIP,
                background: 'linear-gradient(180deg, #FDE047 0%, rgba(230, 168, 58, 0.4) 60%, transparent 100%)',
                '--lrot': '-48deg',
                '--ldur': '3.5s',
                '--ldelay': '1.1s',
              } as CSSProperties
            }
          />
          {isLargeEnough && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 right-0 h-3 w-1 league-gold-ray"
                style={
                  {
                    clipPath: RAY_CLIP,
                    background: 'linear-gradient(180deg, #FACC15 0%, rgba(217, 119, 6, 0.3) 65%, transparent 100%)',
                    '--lrot': '128deg',
                    '--ldur': '3.8s',
                    '--ldelay': '1.8s',
                  } as CSSProperties
                }
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-0.5 right-0 h-2 w-2 bg-[#FEF08A] league-particle-glint"
                style={
                  {
                    clipPath: STAR_GLINT_CLIP,
                    '--ldur': '2.5s',
                    '--ldelay': '0.4s',
                  } as CSSProperties
                }
              />
            </>
          )}
        </>
      )}

      {/* استاد (سطح ۴): الکتریکی و بلورین — انفجار انرژی مرکزی + خرده‌بلورهای شناور نامتقارن */}
      {showFx && isDiamond && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[14%] league-diamond-surge"
            style={{
              clipPath: SHARD_CLIP,
              background:
                'radial-gradient(circle, rgba(186, 230, 253, 0.65) 0%, rgba(56, 189, 248, 0.34) 52%, transparent 80%)',
            }}
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute bg-[#BAE6FD] league-particle-shard',
              isLargeEnough ? '-top-0.5 -left-1 h-2.5 w-1' : '-top-0.5 -left-0.5 h-1.5 w-1',
            ].join(' ')}
            style={
              {
                clipPath: SHARD_CLIP,
                '--lrot': '-32deg',
                '--lx': '-2px',
                '--ldur': '3.1s',
                '--ldelay': '0s',
              } as CSSProperties
            }
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute bg-[#38BDF8] league-particle-shard',
              isLargeEnough ? 'top-2.5 -right-1 h-2.5 w-1' : 'bottom-0.5 -right-0.5 h-1.5 w-1',
            ].join(' ')}
            style={
              {
                clipPath: SHARD_CLIP,
                '--lrot': '38deg',
                '--lx': '2px',
                '--ldur': '3.6s',
                '--ldelay': '0.9s',
              } as CSSProperties
            }
          />
          {isLargeEnough && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-0.5 right-1 h-2 w-1 bg-[#7DD3FC] league-particle-shard"
                style={
                  {
                    clipPath: SHARD_CLIP,
                    '--lrot': '16deg',
                    '--lx': '2px',
                    '--ldur': '2.8s',
                    '--ldelay': '1.8s',
                  } as CSSProperties
                }
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 -left-1 h-2 w-1 bg-[#60A5FA] league-particle-shard"
                style={
                  {
                    clipPath: SHARD_CLIP,
                    '--lrot': '-54deg',
                    '--lx': '-2px',
                    '--ldur': '3.3s',
                    '--ldelay': '1.4s',
                  } as CSSProperties
                }
              />
            </>
          )}
        </>
      )}

      {/* پادشاه سایه‌ها (سطح ۵): افسانه‌ای و بدون دایره — زبانه آتش سایه‌ای + پرتوهای طلایی تاج + اخگرهای دوتایی */}
      {showFx && isMonarch && (
        <>
          {/* زبانه‌های شعله سایه‌ای بنفش-نیلی نامتقارن در پشت بال‌ها */}
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-monarch-plume',
              isLargeEnough ? '-top-1 -right-0.5 h-6 w-3' : '-top-0.5 -right-0.5 h-4 w-2',
            ].join(' ')}
            style={
              {
                clipPath: PLUME_CLIP,
                background:
                  'linear-gradient(180deg, rgba(167, 139, 250, 0.82) 0%, rgba(99, 102, 241, 0.5) 48%, transparent 100%)',
                '--lrot': '14deg',
                '--lx': '2px',
                '--ldur': '2.6s',
                '--ldelay': '0s',
              } as CSSProperties
            }
          />
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute league-monarch-plume',
              isLargeEnough ? 'top-0.5 -left-1 h-5.5 w-3.5' : 'top-0.5 -left-0.5 h-3.5 w-2',
            ].join(' ')}
            style={
              {
                clipPath: PLUME_CLIP,
                background:
                  'linear-gradient(180deg, rgba(129, 140, 248, 0.78) 0%, rgba(168, 85, 247, 0.48) 50%, transparent 100%)',
                '--lrot': '-18deg',
                '--lx': '-2px',
                '--ldur': '3.1s',
                '--ldelay': '1.2s',
              } as CSSProperties
            }
          />

          {/* پرتوهای سریع تاج سلطنتی */}
          {isLargeEnough && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1.5 right-3 h-3.5 w-1 league-monarch-ray"
                style={
                  {
                    clipPath: RAY_CLIP,
                    background: 'linear-gradient(180deg, #FEF9C3 0%, rgba(250, 204, 21, 0.52) 55%, transparent 100%)',
                    '--lrot': '18deg',
                    '--ldur': '3.2s',
                    '--ldelay': '0.4s',
                  } as CSSProperties
                }
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 left-2.5 h-3 w-1 league-monarch-ray"
                style={
                  {
                    clipPath: RAY_CLIP,
                    background: 'linear-gradient(180deg, #BAE6FD 0%, rgba(129, 140, 248, 0.5) 60%, transparent 100%)',
                    '--lrot': '-26deg',
                    '--ldur': '3.7s',
                    '--ldelay': '1.9s',
                  } as CSSProperties
                }
              />
            </>
          )}

          {/* اخگرهای دوتایی صعودی سایه‌ای-طلایی */}
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute rounded-full bg-[#A78BFA] league-particle-rise',
              isLargeEnough ? 'bottom-2 -left-1 h-1.5 w-1' : 'bottom-1 -left-0.5 h-1 w-1',
            ].join(' ')}
            style={
              {
                '--lx': '-3px',
                '--ldur': '2.8s',
                '--ldelay': '0.2s',
              } as CSSProperties
            }
          />
          {isLargeEnough && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0.5 -right-0.5 h-1 w-1 rounded-full bg-[#FACC15] league-particle-rise"
                style={
                  {
                    '--lx': '3px',
                    '--ldur': '3s',
                    '--ldelay': '1.4s',
                  } as CSSProperties
                }
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[46%] -right-1 h-1 w-1 rounded-full bg-[#60A5FA] league-particle-rise"
                style={
                  {
                    '--lx': '2px',
                    '--ldur': '2.5s',
                    '--ldelay': '0.8s',
                  } as CSSProperties
                }
              />
            </>
          )}
        </>
      )}

      {/* تصویر واقعی .webp بدون برش و کادر اضافی، یا نشان چندلایه CSS به‌عنوان fallback */}
      <span
        className={`relative z-10 h-full w-full flex items-center justify-center ${floatClass}`}
        style={imageLoaded ? undefined : { clipPath: clipShape }}
      >
        <SmartImage
          src={getLeagueEmblemUrl(leagueId)}
          alt={leagueId}
          className="h-full w-full object-contain"
          onLoadChange={setImageLoaded}
          fallback={sculptedFallback}
        />
      </span>
    </span>
  );
}
