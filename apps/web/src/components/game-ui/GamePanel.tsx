import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';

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
    bg: string;
    border: string;
    topEdge: string;
    accentLine: string;
    rivetColor: string;
  }
> = {
  obsidian: {
    bg: 'linear-gradient(180deg, #141925 0%, #11151E 55%, #0D1018 100%)',
    border: '#38445C',
    topEdge: 'rgba(255, 255, 255, 0.08)',
    accentLine: 'rgba(56, 68, 92, 0.45)',
    rivetColor: '#647087',
  },
  gold: {
    bg: 'linear-gradient(180deg, #171820 0%, #12131A 60%, #0C0E14 100%)',
    border: 'rgba(230, 168, 58, 0.55)',
    topEdge: 'rgba(253, 230, 138, 0.22)',
    accentLine: 'rgba(230, 168, 58, 0.25)',
    rivetColor: '#E6A83A',
  },
  crimson: {
    bg: 'linear-gradient(180deg, #1B1218 0%, #130D12 60%, #0C080C 100%)',
    border: 'rgba(225, 29, 72, 0.5)',
    topEdge: 'rgba(251, 113, 133, 0.16)',
    accentLine: 'rgba(225, 29, 72, 0.24)',
    rivetColor: '#E11D48',
  },
  arcane: {
    bg: 'linear-gradient(180deg, #101A28 0%, #0C1521 60%, #091019 100%)',
    border: 'rgba(56, 189, 248, 0.48)',
    topEdge: 'rgba(186, 230, 253, 0.18)',
    accentLine: 'rgba(56, 189, 248, 0.22)',
    rivetColor: '#38BDF8',
  },
  stone: {
    bg: 'linear-gradient(180deg, #181E2B 0%, #131823 60%, #0F131C 100%)',
    border: '#262F42',
    topEdge: 'rgba(255, 255, 255, 0.08)',
    accentLine: 'rgba(56, 68, 92, 0.35)',
    rivetColor: '#4B5770',
  },
};

const CHAMFER_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 6,
  md: 10,
  lg: 14,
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
  const pal = VARIANT_PALETTE[variant];
  const cut = CHAMFER_PX[chamfer];
  const innerCut = Math.max(4, cut - 1);

  const clipPath = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  const innerClip = `polygon(${innerCut}px 0, calc(100% - ${innerCut}px) 0, 100% ${innerCut}px, 100% calc(100% - ${innerCut}px), calc(100% - ${innerCut}px) 100%, ${innerCut}px 100%, 0 calc(100% - ${innerCut}px), 0 ${innerCut}px)`;

  return (
    <div
      dir={dir}
      onClick={onClick}
      className={['relative select-none', className].join(' ')}
      style={style}
    >
      {/* قاب معماری Obsidian/Steel با حاشیه مویی 1px */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          clipPath,
          backgroundColor: pal.border,
          padding: '1px',
        }}
      >
        <div
          className="h-full w-full relative overflow-hidden"
          style={{
            clipPath: innerClip,
            background: pal.bg,
            boxShadow: `inset 0 1px 0 ${pal.topEdge}, inset 0 -1px 0 rgba(0,0,0,0.45)`,
          }}
        >
          {/* خط ظریف روشنایی بالایی */}
          <div
            className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${pal.topEdge} 18%, ${pal.topEdge} 82%, transparent 100%)`,
            }}
          />
          {/* بافت مورب بسیار ظریف برای عمق صنعتی */}
          <div className="absolute inset-0 surface-hatch opacity-40 pointer-events-none" />
          {/* حاشیه فرعی بسیار کم‌رنگ داخلی */}
          <div
            className="absolute inset-[3px] pointer-events-none"
            style={{
              clipPath: innerClip,
              border: `1px solid ${pal.accentLine}`,
              opacity: 0.45,
            }}
          />
        </div>
      </div>

      {/* پین‌های هندسی ظریف در گوشه‌ها */}
      {rivets && (
        <>
          {(['top-2 left-2', 'top-2 right-2', 'bottom-2 left-2', 'bottom-2 right-2'] as const).map(
            (pos) => (
              <span
                key={pos}
                aria-hidden="true"
                className={`pointer-events-none absolute ${pos} z-20 h-[4px] w-[4px] rotate-45 opacity-75`}
                style={{
                  backgroundColor: pal.rivetColor,
                  boxShadow: '0 0 0 1px #090B10',
                }}
              />
            ),
          )}
        </>
      )}

      {/* محتوای داخلی پنل */}
      <div className={['relative z-10', contentClassName].join(' ')}>{children}</div>
    </div>
  );
}
