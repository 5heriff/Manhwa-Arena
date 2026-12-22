import { useId } from 'react';

export type ResourceKind = 'gold' | 'crystals' | 'trophies';

interface ResourcePillProps {
  kind: ResourceKind;
  value: number | string;
  onClick?: () => void;
  size?: 'sm' | 'md';
  showPlus?: boolean;
  className?: string;
}

const RESOURCE_STYLE: Record<
  ResourceKind,
  {
    rim: string;
    bg: string;
    text: string;
    glow: string;
    label: string;
  }
> = {
  gold: {
    rim: 'linear-gradient(180deg, #fcd34d 0%, #b45309 65%, #451a03 100%)',
    bg: 'linear-gradient(180deg, #271d0f 0%, #140f09 100%)',
    text: 'text-amber-200',
    glow: 'drop-shadow(0 3px 8px rgba(0,0,0,0.85))',
    label: 'سکه طلا',
  },
  crystals: {
    rim: 'linear-gradient(180deg, #7dd3fc 0%, #0284c7 65%, #082f49 100%)',
    bg: 'linear-gradient(180deg, #0d2236 0%, #07121f 100%)',
    text: 'text-sky-200',
    glow: 'drop-shadow(0 3px 8px rgba(0,0,0,0.85))',
    label: 'کریستال جادویی',
  },
  trophies: {
    rim: 'linear-gradient(180deg, #fde68a 0%, #a16207 65%, #422006 100%)',
    bg: 'linear-gradient(180deg, #241911 0%, #120c09 100%)',
    text: 'text-amber-300',
    glow: 'drop-shadow(0 3px 8px rgba(0,0,0,0.85))',
    label: 'کاپ آرنا',
  },
};

export function ResourceIcon({ kind, className = 'h-6 w-6' }: { kind: ResourceKind; className?: string }) {
  const uid = useId().replace(/:/g, '');

  if (kind === 'gold') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`coin-g-${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="40%" stopColor="#facc15" />
            <stop offset="78%" stopColor="#ca8a04" />
            <stop offset="100%" stopColor="#713f12" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="17" r="13" fill="#07070d" />
        <circle cx="16" cy="16" r="12.2" fill={`url(#coin-g-${uid})`} stroke="#451a03" strokeWidth="1.6" />
        <circle cx="16" cy="16" r="8.8" fill="none" stroke="#fef08a" strokeWidth="1.1" strokeOpacity="0.85" />
        <path
          d="M16 9.5 L18 13.8 L22.5 14.4 L19.2 17.5 L20 22 L16 19.8 L12 22 L12.8 17.5 L9.5 14.4 L14 13.8 Z"
          fill="#fef9c3"
          stroke="#92400e"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <ellipse cx="12" cy="10.5" rx="3.2" ry="1.4" transform="rotate(-25 12 10.5)" fill="#ffffff" fillOpacity="0.65" />
      </svg>
    );
  }

  if (kind === 'crystals') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={`cry-a-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="45%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id={`cry-b-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>
        <polygon points="16,2 27,11 23,29 9,29 5,11" fill="#07070d" />
        <polygon
          points="16,3.2 25.5,11.5 22,27.5 10,27.5 6.5,11.5"
          fill={`url(#cry-a-${uid})`}
          stroke="#0c4a6e"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="16,3.2 21,12.5 16,27.5 11,12.5" fill={`url(#cry-b-${uid})`} fillOpacity="0.72" />
        <polygon points="16,3.2 11,12.5 6.5,11.5" fill="#f0f9ff" fillOpacity="0.65" />
        <line x1="16" y1="3.5" x2="16" y2="27" stroke="#e0f2fe" strokeWidth="1" strokeOpacity="0.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`trp-g-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>
      {/* دسته‌ها */}
      <path
        d="M8 7 H4.5 C4.5 14 7 17 10.5 17 M24 7 H27.5 C27.5 14 25 17 21.5 17"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* جام اصلی */}
      <path
        d="M8 5 H24 V12 C24 17.5 20.5 21 16 21 C11.5 21 8 17.5 8 12 Z"
        fill={`url(#trp-g-${uid})`}
        stroke="#451a03"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* پایه */}
      <rect x="13.5" y="20.5" width="5" height="4.5" fill="#d97706" stroke="#451a03" strokeWidth="1.2" />
      <path d="M9.5 25 H22.5 L24 28.5 H8 Z" fill="#b45309" stroke="#451a03" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M11 8 V13" stroke="#fef9c3" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8" />
    </svg>
  );
}

export function ResourcePill({
  kind,
  value,
  onClick,
  size = 'md',
  showPlus = false,
  className = '',
}: ResourcePillProps) {
  const st = RESOURCE_STYLE[kind];
  const formatted = typeof value === 'number' ? value.toLocaleString('fa-IR') : value;
  const cut = size === 'sm' ? 6 : 8;
  const clipOuter = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  const clipInner = `polygon(${cut - 1}px 0, calc(100% - ${cut - 1}px) 0, 100% ${cut - 1}px, 100% calc(100% - ${cut - 1}px), calc(100% - ${cut - 1}px) 100%, ${cut - 1}px 100%, 0 calc(100% - ${cut - 1}px), 0 ${cut - 1}px)`;

  const content = (
    <span
      className="relative inline-flex items-center"
      style={{ filter: st.glow }}
    >
      {/* آیکون نقاشی‌شده بیرون‌زده از سمت راست کپسول */}
      <span className="relative z-20 -ml-2.5 shrink-0">
        <ResourceIcon kind={kind} className={size === 'sm' ? 'h-5 w-5' : 'h-6 w-6'} />
      </span>

      {/* بدنه کپسول حجاری‌شده */}
      <span
        className="relative p-[1.5px] inline-flex items-center"
        style={{ clipPath: clipOuter, background: st.rim }}
      >
        <span
          className={[
            'relative inline-flex items-center gap-1.5 overflow-hidden',
            size === 'sm' ? 'pr-3.5 pl-2 py-0.5 text-[10px]' : 'pr-4 pl-2.5 py-1 text-xs',
          ].join(' ')}
          style={{ clipPath: clipInner, background: st.bg }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/15 to-transparent"
          />
          <span className={['relative z-10 game-num', st.text].join(' ')}>{formatted}</span>
          {showPlus && (
            <span
              className="relative z-10 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] p-[1px] shadow-[0_2px_6px_rgba(0,0,0,0.65)] transition-all duration-150 group-hover:scale-110 group-hover:brightness-115 group-active:scale-95"
              style={{
                background: 'linear-gradient(180deg, #fde68a 0%, #c8922f 55%, #065f46 100%)',
              }}
            >
              <span
                className="relative flex h-full w-full items-center justify-center rounded-[4px] overflow-hidden"
                style={{
                  background: 'linear-gradient(180deg, #34d399 0%, #10b981 48%, #047857 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-white/50 to-transparent"
                />
                <svg viewBox="0 0 16 16" className="relative z-10 h-3 w-3 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]" aria-hidden="true">
                  <path d="M8 2.5v11M2.5 8h11" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          )}
        </span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={st.label}
        className={[
          'group inline-flex items-center select-none cursor-pointer transition-transform duration-100 hover:brightness-115 active:translate-y-[1px] active:scale-[0.97]',
          className,
        ].join(' ')}
      >
        {content}
      </button>
    );
  }

  return (
    <div title={st.label} className={['inline-flex items-center select-none', className].join(' ')}>
      {content}
    </div>
  );
}
