import { useId, type CSSProperties, type MouseEventHandler, type ReactNode } from 'react';

export type GamePanelVariant = 'obsidian' | 'gold' | 'crimson' | 'arcane' | 'stone';

interface GamePanelProps {
  children: ReactNode;
  variant?: GamePanelVariant;
  chamfer?: 'sm' | 'md' | 'lg';
  rivets?: boolean;
  className?: string;
  contentClassName?: string;
  style?: CSSProperties;
  dir?: 'rtl' | 'ltr';
  onClick?: MouseEventHandler<HTMLDivElement>;
}

const VARIANT_PALETTE: Record<
  GamePanelVariant,
  {
    bgTop: string;
    bgMid: string;
    bgBot: string;
    frameLight: string;
    frameMid: string;
    frameDark: string;
    innerGlow: string;
    rivetFill: string;
    outerShadow: string;
  }
> = {
  obsidian: {
    bgTop: '#191a2a',
    bgMid: '#0f101b',
    bgBot: '#090910',
    frameLight: '#e3be76',
    frameMid: '#9a7132',
    frameDark: '#473112',
    innerGlow: 'rgba(227, 190, 118, 0.22)',
    rivetFill: '#d8b064',
    outerShadow: 'drop-shadow(0 14px 28px rgba(0,0,0,0.85))',
  },
  gold: {
    bgTop: '#2a1f10',
    bgMid: '#18110b',
    bgBot: '#0c0907',
    frameLight: '#fde68a',
    frameMid: '#d99b26',
    frameDark: '#6b420b',
    innerGlow: 'rgba(251, 191, 36, 0.34)',
    rivetFill: '#fcd34d',
    outerShadow: 'drop-shadow(0 16px 32px rgba(0,0,0,0.88)) drop-shadow(0 0 18px rgba(245,158,11,0.2))',
  },
  crimson: {
    bgTop: '#2c1119',
    bgMid: '#170a10',
    bgBot: '#0b0508',
    frameLight: '#f4a395',
    frameMid: '#a8323e',
    frameDark: '#4a1019',
    innerGlow: 'rgba(244, 63, 94, 0.26)',
    rivetFill: '#e87979',
    outerShadow: 'drop-shadow(0 14px 28px rgba(0,0,0,0.88)) drop-shadow(0 0 16px rgba(225,29,72,0.18))',
  },
  arcane: {
    bgTop: '#1e1435',
    bgMid: '#110c21',
    bgBot: '#080612',
    frameLight: '#c4b5fd',
    frameMid: '#7c53b8',
    frameDark: '#361f5e',
    innerGlow: 'rgba(167, 139, 250, 0.28)',
    rivetFill: '#c4b5fd',
    outerShadow: 'drop-shadow(0 14px 28px rgba(0,0,0,0.88)) drop-shadow(0 0 16px rgba(139,92,246,0.22))',
  },
  stone: {
    bgTop: '#1b1d29',
    bgMid: '#12131d',
    bgBot: '#0a0b12',
    frameLight: '#9ca3b8',
    frameMid: '#596075',
    frameDark: '#262936',
    innerGlow: 'rgba(148, 163, 184, 0.16)',
    rivetFill: '#94a3b8',
    outerShadow: 'drop-shadow(0 10px 22px rgba(0,0,0,0.82))',
  },
};

const CHAMFER_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 8,
  md: 13,
  lg: 18,
};

export function GamePanel({
  children,
  variant = 'obsidian',
  chamfer = 'md',
  rivets = true,
  className = '',
  contentClassName = '',
  style,
  dir,
  onClick,
}: GamePanelProps) {
  const uid = useId().replace(/:/g, '');
  const pal = VARIANT_PALETTE[variant];
  const cut = CHAMFER_PX[chamfer];

  const clipPath = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  const innerCut = Math.max(4, cut - 2);
  const innerClip = `polygon(${innerCut}px 0, calc(100% - ${innerCut}px) 0, 100% ${innerCut}px, 100% calc(100% - ${innerCut}px), calc(100% - ${innerCut}px) 100%, ${innerCut}px 100%, 0 calc(100% - ${innerCut}px), 0 ${innerCut}px)`;

  return (
    <div
      dir={dir}
      onClick={onClick}
      className={['relative select-none', className].join(' ')}
      style={{ filter: pal.outerShadow, ...style }}
    >
      {/* قاب بیرونی حجاری‌شده با خط جوهر مشکی و لبه فلزی پخ‌خورده */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath,
          background: `linear-gradient(155deg, ${pal.frameLight} 0%, ${pal.frameMid} 38%, ${pal.frameDark} 74%, ${pal.frameMid} 100%)`,
          padding: '2.5px',
        }}
      >
        <div
          className="h-full w-full relative overflow-hidden"
          style={{
            clipPath: innerClip,
            background: `linear-gradient(180deg, ${pal.bgTop} 0%, ${pal.bgMid} 52%, ${pal.bgBot} 100%)`,
            boxShadow: `inset 0 1px 0 ${pal.innerGlow}, inset 0 -10px 24px rgba(0,0,0,0.75)`,
          }}
        >
          {/* بافت حکاکی سنگ ابسیدین + خطوط نور پخ‌شده */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full opacity-35 pointer-events-none"
            preserveAspectRatio="none"
            viewBox="0 0 200 120"
          >
            <defs>
              <linearGradient id={`gp-sheen-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={pal.frameLight} stopOpacity="0.32" />
                <stop offset="22%" stopColor={pal.frameLight} stopOpacity="0.04" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
              </linearGradient>
              <pattern id={`gp-grain-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M0 12 L12 0 M12 24 L24 12"
                  stroke="#ffffff"
                  strokeOpacity="0.035"
                  strokeWidth="0.7"
                />
                <circle cx="6" cy="18" r="0.6" fill="#ffffff" fillOpacity="0.06" />
                <circle cx="19" cy="7" r="0.5" fill="#000000" fillOpacity="0.2" />
              </pattern>
            </defs>
            <rect width="200" height="120" fill={`url(#gp-grain-${uid})`} />
            <rect width="200" height="44" fill={`url(#gp-sheen-${uid})`} />
          </svg>

          {/* خط حاشیه ظریف داخلی */}
          <div
            className="absolute inset-[3px] pointer-events-none"
            style={{
              clipPath: innerClip,
              border: `1px solid ${pal.innerGlow}`,
            }}
          />
        </div>
      </div>

      {/* میخ‌پرچ‌های فلزی گوشه‌های قاب */}
      {rivets && (
        <>
          {(['top-1.5 left-1.5', 'top-1.5 right-1.5', 'bottom-1.5 left-1.5', 'bottom-1.5 right-1.5'] as const).map(
            (pos) => (
              <svg
                key={pos}
                aria-hidden="true"
                viewBox="0 0 10 10"
                className={`pointer-events-none absolute ${pos} z-20 h-2 w-2`}
              >
                <circle cx="5" cy="5" r="4" fill="#07070d" />
                <circle cx="5" cy="5" r="2.7" fill={pal.rivetFill} />
                <circle cx="4" cy="4" r="1" fill="#ffffff" fillOpacity="0.75" />
              </svg>
            ),
          )}
        </>
      )}

      {/* محتوای داخلی پنل */}
      <div className={['relative z-10', contentClassName].join(' ')}>{children}</div>
    </div>
  );
}
