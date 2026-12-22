import { useEffect, useState, type CSSProperties } from 'react';
import { STICKER_BY_ID, type StickerAnimationPreset } from '@manhwa-arena/shared';
import { GameIcon } from './GameIcon';

export interface AnimatedStickerProps {
  stickerId: string;
  /** اندازه تصویر برش‌آزاد استیکر (مثلاً h-12 w-12 یا h-24 w-24) */
  sizeClass?: string;
  /** کلاس اضافه برای رپر بیرونی */
  className?: string;
  /** نمایش برچسب نام استیکر زیر تصویر */
  showLabel?: boolean;
  /** نمایش حباب کری‌خوانی کمیک */
  showCallout?: boolean;
  /** حالت نمایش حباب: floating کنار صورت (نبرد) یا compact زیر استیکر (فروشگاه/انتخابگر) */
  calloutVariant?: 'floating' | 'compact';
  /** جهت باز شدن حباب شناور نسبت به صورت (سازگاری با نسخه‌های قبلی) */
  calloutSide?: 'start' | 'end' | 'top';
  /** جهت فیزیکی قرارگیری حباب کمیک نسبت به استیکر (پیش‌فرض: left) */
  bubbleSide?: 'left' | 'right' | 'top';
  /** چیدمان استیکر و حباب: floating (مطلق روی نبرد) یا inline (کنار هم در چت بدون بریدگی) */
  layout?: 'floating' | 'inline';
  /** رنگ تم حباب کمیک */
  calloutTone?: 'amber' | 'rose' | 'neutral';
  /** کلید برای پخش مجدد انیمیشن ورود فنری و حباب */
  replayKey?: number;
  /** فعال/غیرفعال کردن انیمیشن ورود کشسانی */
  animateEnter?: boolean;
  /** اجرای انیمیشن بی‌نهایت فقط هنگام هاور یا کلیک (مناسب گرید فروشگاه) */
  hoverOnly?: boolean;
}

const DIE_CUT_FILTER =
  'drop-shadow(0 0 1.5px rgba(255,255,255,0.85)) drop-shadow(0 6px 14px rgba(0,0,0,0.65))';

const PRESET_THEME: Record<
  StickerAnimationPreset,
  {
    accent: string;
    glow: string;
    icon: string;
    motionClass: string;
  }
> = {
  smirk: {
    accent: '#e9d5ff',
    glow: 'rgba(168, 85, 247, 0.5)',
    icon: 'crown',
    motionClass: 'sticker-motion-smirk',
  },
  shock: {
    accent: '#fef08a',
    glow: 'rgba(250, 204, 21, 0.52)',
    icon: 'lightning',
    motionClass: 'sticker-motion-shock',
  },
  gg: {
    accent: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.5)',
    icon: 'trophy',
    motionClass: 'sticker-motion-gg',
  },
  sweat: {
    accent: '#bae6fd',
    glow: 'rgba(56, 189, 248, 0.45)',
    icon: 'shield',
    motionClass: 'sticker-motion-sweat',
  },
  rage: {
    accent: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.65)',
    icon: 'flame',
    motionClass: 'sticker-motion-rage',
  },
  respect: {
    accent: '#c4b5fd',
    glow: 'rgba(129, 140, 248, 0.5)',
    icon: 'yin_yang',
    motionClass: 'sticker-motion-respect',
  },
  yawn: {
    accent: '#cbd5e1',
    glow: 'rgba(148, 163, 184, 0.45)',
    icon: 'hourglass',
    motionClass: 'sticker-motion-yawn',
  },
  laugh: {
    accent: '#fde047',
    glow: 'rgba(251, 191, 36, 0.55)',
    icon: 'sparkle',
    motionClass: 'sticker-motion-laugh',
  },
  cry: {
    accent: '#7dd3fc',
    glow: 'rgba(56, 189, 248, 0.52)',
    icon: 'freeze',
    motionClass: 'sticker-motion-cry',
  },
  hype: {
    accent: '#fdba74',
    glow: 'rgba(249, 115, 22, 0.62)',
    icon: 'flame',
    motionClass: 'sticker-motion-hype',
  },
};

function PresetDecorationOverlay({ preset }: { preset: StickerAnimationPreset }) {
  switch (preset) {
    case 'smirk':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] z-20 overflow-visible"
        >
          <path
            className="sticker-sparkle-svg"
            d="M62 14l2.2 6.2 6.2 2.2-6.2 2.2-2.2 6.2-2.2-6.2-6.2-2.2 6.2-2.2z"
            fill="#fef08a"
            style={{ animationDelay: '0s' }}
          />
          <path
            className="sticker-sparkle-svg"
            d="M18 22l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"
            fill="#e9d5ff"
            style={{ animationDelay: '0.65s' }}
          />
        </svg>
      );

    case 'shock':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="sticker-shock-svg pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] z-20 overflow-visible"
        >
          <path
            d="M4 18 L16 23 M8 7 L18 16 M22 2 L24 14"
            stroke="#facc15"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M76 18 L64 23 M72 7 L62 16 M58 2 L56 14"
            stroke="#fde047"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M3 56 L15 53 M8 70 L18 62"
            stroke="#fb923c"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M77 56 L65 53 M72 70 L62 62"
            stroke="#fb923c"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'gg':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] z-20 overflow-visible"
        >
          <path
            className="sticker-star-svg"
            d="M14 10l2.2 5.4 5.4 2.2-5.4 2.2-2.2 5.4-2.2-5.4-5.4-2.2 5.4-2.2z"
            fill="#fde047"
            style={{ animationDelay: '0s' }}
          />
          <path
            className="sticker-star-svg"
            d="M66 12l2 4.8 4.8 2-4.8 2-2 4.8-2-4.8-4.8-2 4.8-2z"
            fill="#fef08a"
            style={{ animationDelay: '0.4s' }}
          />
          <path
            className="sticker-star-svg"
            d="M64 60l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z"
            fill="#34d399"
            style={{ animationDelay: '0.85s' }}
          />
        </svg>
      );

    case 'sweat':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] z-20 overflow-visible"
        >
          <g className="sticker-sweat-drop">
            <path
              d="M64 8 C64 8 73 20 73 26 A9 9 0 0 1 55 26 C55 20 64 8 64 8 Z"
              fill="#38bdf8"
              stroke="#082f49"
              strokeWidth="2.2"
            />
            <ellipse cx="61" cy="24" rx="2" ry="3.8" fill="#e0f2fe" opacity="0.9" />
          </g>
        </svg>
      );

    case 'rage':
      return (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-2 z-20 overflow-visible">
          {/* هاله سرخ تپنده پشت سر */}
          <span
            className="sticker-rage-aura absolute inset-1 -z-10 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(239,68,68,0.48) 0%, rgba(185,28,28,0.2) 55%, transparent 78%)',
            }}
          />
          <svg viewBox="0 0 80 80" className="h-full w-full overflow-visible">
            {/* رگ عصبانیت کمیک سرخ روی پیشانی */}
            <g className="sticker-rage-vein" transform="translate(50, 4)">
              <path
                d="M4 12 C8 12 10 9 10 4 M20 4 C20 9 22 12 26 12 M26 20 C22 20 20 22 20 26 M10 26 C10 22 8 20 4 20"
                fill="none"
                stroke="#ef4444"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <path
                d="M4 12 C8 12 10 9 10 4 M20 4 C20 9 22 12 26 12 M26 20 C22 20 20 22 20 26 M10 26 C10 22 8 20 4 20"
                fill="none"
                stroke="#fef08a"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          </svg>
          <span
            className="sticker-rage-spark absolute left-[14%] top-[24%] h-1.5 w-1.5 rounded-full bg-amber-300"
            style={{ '--sx': '-12px', '--sy': '-12px', animationDelay: '0s' } as CSSProperties}
          />
          <span
            className="sticker-rage-spark absolute right-[16%] top-[34%] h-1.5 w-1.5 rounded-full bg-rose-400"
            style={{ '--sx': '12px', '--sy': '-14px', animationDelay: '0.32s' } as CSSProperties}
          />
        </span>
      );

    case 'respect':
      return (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-2 z-20 overflow-visible">
          {/* هاله بنفش/یخی دور سر */}
          <span
            className="sticker-respect-aura absolute inset-0 -z-10 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(167,139,250,0.42) 0%, rgba(56,189,248,0.22) 52%, transparent 78%)',
            }}
          />
          <svg viewBox="0 0 80 80" className="h-full w-full overflow-visible">
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="rgba(196,181,253,0.45)"
              strokeWidth="1.4"
              strokeDasharray="6 6"
            />
            <path
              className="sticker-star-svg"
              d="M66 18l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z"
              fill="#bae6fd"
              style={{ animationDelay: '0.3s' }}
            />
          </svg>
        </span>
      );

    case 'yawn':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] z-20 overflow-visible"
        >
          <text
            x="56"
            y="24"
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="2.5"
            paintOrder="stroke fill"
            fontSize="14"
            fontWeight="900"
            className="sticker-zzz-item"
            style={{ '--zx': '8px', animationDelay: '0s' } as CSSProperties}
          >
            Z
          </text>
          <text
            x="64"
            y="18"
            fill="#cbd5e1"
            stroke="#0f172a"
            strokeWidth="2"
            paintOrder="stroke fill"
            fontSize="10"
            fontWeight="900"
            className="sticker-zzz-item"
            style={{ '--zx': '12px', animationDelay: '0.65s' } as CSSProperties}
          >
            z
          </text>
          <text
            x="69"
            y="14"
            fill="#94a3b8"
            stroke="#0f172a"
            strokeWidth="1.6"
            paintOrder="stroke fill"
            fontSize="8"
            fontWeight="900"
            className="sticker-zzz-item"
            style={{ '--zx': '14px', animationDelay: '1.3s' } as CSSProperties}
          >
            z
          </text>
        </svg>
      );

    case 'laugh':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="sticker-laugh-burst pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] z-20 overflow-visible"
        >
          <path
            d="M6 34 L16 30 M5 46 L15 46 M9 20 L18 25"
            stroke="#fde047"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M74 34 L64 30 M75 46 L65 46 M71 20 L62 25"
            stroke="#fbbf24"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M32 6 L34 15 M48 6 L46 15"
            stroke="#fef08a"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'cry':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] z-20 overflow-visible"
        >
          {/* اشک آبشاری سمت چپ */}
          <path
            className="sticker-tear-drop"
            d="M17 34 C17 34 22 42 22 46 A5 5 0 0 1 12 46 C12 42 17 34 17 34 Z"
            fill="#38bdf8"
            stroke="#082f49"
            strokeWidth="1.6"
            style={{ '--tx': '-4px', animationDelay: '0s' } as CSSProperties}
          />
          <path
            className="sticker-tear-drop"
            d="M14 40 C14 40 18 46 18 49 A4 4 0 0 1 10 49 C10 46 14 40 14 40 Z"
            fill="#7dd3fc"
            stroke="#0c4a6e"
            strokeWidth="1.2"
            style={{ '--tx': '-6px', animationDelay: '0.55s' } as CSSProperties}
          />
          {/* اشک آبشاری سمت راست */}
          <path
            className="sticker-tear-drop"
            d="M63 34 C63 34 68 42 68 46 A5 5 0 0 1 58 46 C58 42 63 34 63 34 Z"
            fill="#38bdf8"
            stroke="#082f49"
            strokeWidth="1.6"
            style={{ '--tx': '4px', animationDelay: '0.25s' } as CSSProperties}
          />
          <path
            className="sticker-tear-drop"
            d="M66 40 C66 40 70 46 70 49 A4 4 0 0 1 62 49 C62 46 66 40 66 40 Z"
            fill="#7dd3fc"
            stroke="#0c4a6e"
            strokeWidth="1.2"
            style={{ '--tx': '6px', animationDelay: '0.8s' } as CSSProperties}
          />
        </svg>
      );

    case 'hype':
      return (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-2 z-20 overflow-visible">
          <svg viewBox="0 0 80 80" className="h-full w-full overflow-visible">
            {/* شعله‌های طلایی-نارنجی صعودی */}
            <path
              className="sticker-flame-item"
              d="M14 58 C10 50 16 40 18 34 C22 42 26 48 22 58 Z"
              fill="#f97316"
              stroke="#fef08a"
              strokeWidth="1.2"
              style={{ '--fx': '-5px', animationDelay: '0s' } as CSSProperties}
            />
            <path
              className="sticker-flame-item"
              d="M60 56 C56 48 62 38 64 32 C68 40 72 46 68 56 Z"
              fill="#fb923c"
              stroke="#fef08a"
              strokeWidth="1.2"
              style={{ '--fx': '5px', animationDelay: '0.35s' } as CSSProperties}
            />
            <path
              className="sticker-flame-item"
              d="M38 22 C35 16 40 8 42 4 C45 10 48 15 44 22 Z"
              fill="#facc15"
              stroke="#f97316"
              strokeWidth="1"
              style={{ '--fx': '2px', animationDelay: '0.62s' } as CSSProperties}
            />
            <circle
              className="sticker-flame-item"
              cx="26"
              cy="28"
              r="2.4"
              fill="#fde047"
              style={{ '--fx': '-8px', animationDelay: '0.2s' } as CSSProperties}
            />
            <circle
              className="sticker-flame-item"
              cx="56"
              cy="26"
              r="2.2"
              fill="#fb923c"
              style={{ '--fx': '8px', animationDelay: '0.78s' } as CSSProperties}
            />
          </svg>
        </span>
      );
  }
}

const CALLOUT_TONE_CLASSES = {
  amber: {
    bg: 'bg-[#fffbeb]',
    border: 'border-[#0f172a]',
    text: 'text-[#0f172a]',
    tailBorder: '#0f172a',
    tailFill: '#fffbeb',
    shadow: '3px 3px 0px #09090b, 0 6px 16px rgba(0,0,0,0.6)',
  },
  rose: {
    bg: 'bg-[#fff1f2]',
    border: 'border-[#0f172a]',
    text: 'text-[#881337]',
    tailBorder: '#0f172a',
    tailFill: '#fff1f2',
    shadow: '3px 3px 0px #09090b, 0 6px 16px rgba(0,0,0,0.6)',
  },
  neutral: {
    bg: 'bg-white',
    border: 'border-[#0f172a]',
    text: 'text-[#0f172a]',
    tailBorder: '#0f172a',
    tailFill: '#ffffff',
    shadow: '2px 2px 0px #09090b, 0 4px 12px rgba(0,0,0,0.55)',
  },
} as const;

function SpeechBubbleTail({
  side,
  tailBorder,
  tailFill,
}: {
  side: 'left' | 'right' | 'top';
  tailBorder: string;
  tailFill: string;
}) {
  if (side === 'left') {
    return (
      <>
        <span
          aria-hidden="true"
          className="absolute -right-[8px] top-1/2 -translate-y-1/2 h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent"
          style={{ borderLeftColor: tailBorder }}
        />
        <span
          aria-hidden="true"
          className="absolute -right-[5px] top-1/2 -translate-y-1/2 h-0 w-0 border-y-[4px] border-l-[6px] border-y-transparent"
          style={{ borderLeftColor: tailFill }}
        />
      </>
    );
  }
  if (side === 'right') {
    return (
      <>
        <span
          aria-hidden="true"
          className="absolute -left-[8px] top-1/2 -translate-y-1/2 h-0 w-0 border-y-[5px] border-r-[8px] border-y-transparent"
          style={{ borderRightColor: tailBorder }}
        />
        <span
          aria-hidden="true"
          className="absolute -left-[5px] top-1/2 -translate-y-1/2 h-0 w-0 border-y-[4px] border-r-[6px] border-y-transparent"
          style={{ borderRightColor: tailFill }}
        />
      </>
    );
  }
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute -bottom-[8px] left-1/2 -translate-x-1/2 h-0 w-0 border-x-[5px] border-t-[8px] border-x-transparent"
        style={{ borderTopColor: tailBorder }}
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 h-0 w-0 border-x-[4px] border-t-[6px] border-x-transparent"
        style={{ borderTopColor: tailFill }}
      />
    </>
  );
}

export function AnimatedSticker({
  stickerId,
  sizeClass = 'h-14 w-14',
  className = '',
  showLabel = false,
  showCallout = false,
  calloutVariant = 'floating',
  calloutSide,
  bubbleSide,
  layout = 'floating',
  calloutTone = 'amber',
  replayKey = 0,
  animateEnter = true,
  hoverOnly = false,
}: AnimatedStickerProps) {
  const def = STICKER_BY_ID.get(stickerId);
  const preset: StickerAnimationPreset = def?.animationPreset ?? 'gg';
  const theme = PRESET_THEME[preset];
  const imageUrl = def?.imageUrl;
  const label = def?.nameFa ?? stickerId;
  const calloutText = def?.calloutText ?? def?.labelFa ?? label;
  const tone = CALLOUT_TONE_CLASSES[calloutTone];

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const resolvedBubbleSide: 'left' | 'right' | 'top' =
    bubbleSide ??
    (calloutSide === 'end' ? 'right' : calloutSide === 'top' ? 'top' : 'left');

  const floatingPositionClass =
    resolvedBubbleSide === 'left'
      ? 'right-[calc(100%-6px)] top-1'
      : resolvedBubbleSide === 'top'
        ? 'bottom-[calc(100%+4px)] left-1/2 -translate-x-1/2'
        : 'left-[calc(100%-6px)] top-1';

  const stickerVisual = (
    <span
      className={[
        'relative inline-flex items-center justify-center bg-transparent shrink-0',
        animateEnter && !hoverOnly ? 'sticker-spring-in' : '',
        hoverOnly ? 'sticker-hover-only' : '',
        hoverOnly && replayKey > 0 ? 'sticker-active' : '',
        sizeClass,
      ].join(' ')}
    >
      <span
        className={[
          'relative flex h-full w-full items-center justify-center bg-transparent',
          theme.motionClass,
        ].join(' ')}
      >
        {imageUrl && !imgFailed ? (
          <img
            src={imageUrl}
            alt={label}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setImgFailed(true)}
            className={[
              'relative z-10 h-full w-full object-contain pointer-events-none',
              hoverOnly ? 'sticker-hover-img' : '',
            ].join(' ')}
            style={hoverOnly ? undefined : { filter: DIE_CUT_FILTER }}
          />
        ) : (
          <span
            className="relative z-10 flex h-full w-full items-center justify-center bg-transparent"
            style={{
              color: theme.accent,
              filter: `${DIE_CUT_FILTER} drop-shadow(0 0 8px ${theme.glow})`,
            }}
          >
            <GameIcon name={theme.icon} className="h-[72%] w-[72%]" />
          </span>
        )}
      </span>

      {/* جزئیات ظریف SVG کمیک اختصاصی هر ۱۰ preset */}
      <PresetDecorationOverlay preset={preset} />

      {/* حباب کری‌خوانی کمیک شناور (۱۲۰ms بعد از ظاهر شدن صورت باز می‌شود) */}
      {layout === 'floating' && showCallout && calloutVariant === 'floating' && calloutText && (
        <span
          dir="rtl"
          className={[
            'pointer-events-none absolute z-30 whitespace-nowrap rounded-[8px] border-2 px-2.5 py-1 text-[11px] font-extrabold leading-tight tracking-tight',
            tone.bg,
            tone.border,
            tone.text,
            floatingPositionClass,
            animateEnter && !hoverOnly ? 'sticker-bubble-pop' : '',
          ].join(' ')}
          style={{
            fontFamily: "'Vazirmatn FD', 'Vazirmatn', sans-serif",
            fontWeight: 800,
            boxShadow: tone.shadow,
            transform: animateEnter ? undefined : 'skewX(-6deg)',
          }}
        >
          <SpeechBubbleTail
            side={resolvedBubbleSide}
            tailBorder={tone.tailBorder}
            tailFill={tone.tailFill}
          />
          {calloutText}
        </span>
      )}
    </span>
  );

  // چیدمان inline برای چت: استیکر و حباب کمیک در یک کانتینر flex کنار هم قرار می‌گیرند تا هرگز از کادر بیرون نزنند
  if (layout === 'inline' && showCallout && calloutVariant === 'floating' && calloutText) {
    const inlineBubble = (
      <span
        dir="rtl"
        className={[
          'relative z-30 min-w-0 max-w-full whitespace-normal break-words rounded-[8px] border-2 px-2.5 py-1 text-[11px] font-extrabold leading-snug tracking-tight text-center',
          tone.bg,
          tone.border,
          tone.text,
          animateEnter && !hoverOnly ? 'sticker-bubble-pop' : '',
        ].join(' ')}
        style={{
          fontFamily: "'Vazirmatn FD', 'Vazirmatn', sans-serif",
          fontWeight: 800,
          boxShadow: tone.shadow,
          transform: animateEnter ? undefined : 'skewX(-6deg)',
        }}
      >
        <SpeechBubbleTail
          side={resolvedBubbleSide}
          tailBorder={tone.tailBorder}
          tailFill={tone.tailFill}
        />
        {calloutText}
      </span>
    );

    return (
      <span
        key={replayKey}
        className={[
          'relative inline-flex flex-col items-center gap-1 select-none max-w-full',
          className,
        ].join(' ')}
      >
        <span
          dir="ltr"
          className={[
            'flex items-center gap-2 max-w-full',
            resolvedBubbleSide === 'top' ? 'flex-col' : '',
          ].join(' ')}
        >
          {resolvedBubbleSide === 'right' ? (
            <>
              {stickerVisual}
              {inlineBubble}
            </>
          ) : (
            <>
              {inlineBubble}
              {stickerVisual}
            </>
          )}
        </span>

        {showLabel && (
          <span className="text-[9.5px] font-black text-amber-50/95 leading-tight text-center">
            {label}
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      key={replayKey}
      className={[
        'relative inline-flex flex-col items-center gap-1 select-none',
        calloutVariant === 'compact' ? 'w-full max-w-full min-w-0' : 'shrink-0',
        className,
      ].join(' ')}
    >
      {/* ظرف آزاد و بدون کادر مربعی استیکر برش‌آزاد (Die-Cut) */}
      {stickerVisual}

      {/* حالت فشرده حباب کری‌خوانی زیر استیکر برای فروشگاه و انتخابگر کوچک */}
      {showCallout && calloutVariant === 'compact' && calloutText && (
        <span
          dir="rtl"
          className={[
            'relative max-w-full rounded-[6px] border-[1.5px] px-1.5 py-[2px] text-[9px] font-extrabold leading-snug text-center whitespace-normal break-words',
            tone.bg,
            tone.border,
            tone.text,
            animateEnter && !hoverOnly ? 'sticker-bubble-compact-pop' : '',
          ].join(' ')}
          style={{
            fontFamily: "'Vazirmatn FD', 'Vazirmatn', sans-serif",
            fontWeight: 800,
            boxShadow: '1.5px 1.5px 0px #09090b',
            transform: animateEnter ? undefined : 'skewX(-4deg)',
          }}
        >
          {calloutText}
        </span>
      )}

      {showLabel && (
        <span className="text-[9.5px] font-black text-amber-50/95 leading-tight text-center">
          {label}
        </span>
      )}
    </span>
  );
}
