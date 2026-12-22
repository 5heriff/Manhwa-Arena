import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type GameButtonVariant = 'gold' | 'emerald' | 'crimson' | 'arcane' | 'stone';
export type GameButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  fullWidth?: boolean;
}

const BUTTON_PALETTE: Record<
  GameButtonVariant,
  {
    face: string;
    rim: string;
    lip: string;
    glow: string;
    text: string;
    specular: string;
  }
> = {
  gold: {
    face: 'linear-gradient(180deg, #D97706 0%, #B45309 55%, #92400E 100%)',
    rim: 'linear-gradient(180deg, #F59E0B 0%, #B45309 65%, #78350F 100%)',
    lip: '#4a2104',
    glow: '0 2px 4px rgba(0, 0, 0, 0.35)',
    text: 'text-amber-50',
    specular: 'rgba(255, 251, 235, 0.22)',
  },
  emerald: {
    face: 'linear-gradient(180deg, #10B981 0%, #047857 58%, #065F46 100%)',
    rim: 'linear-gradient(180deg, #34D399 0%, #059669 65%, #022C22 100%)',
    lip: '#022c22',
    glow: '0 2px 4px rgba(0, 0, 0, 0.35)',
    text: 'text-emerald-50',
    specular: 'rgba(236, 253, 245, 0.2)',
  },
  crimson: {
    face: 'linear-gradient(180deg, #E11D48 0%, #9F1239 60%, #881337 100%)',
    rim: 'linear-gradient(180deg, #FB7185 0%, #BE123C 65%, #4C0519 100%)',
    lip: '#3f0515',
    glow: '0 2px 4px rgba(0, 0, 0, 0.35)',
    text: 'text-rose-50',
    specular: 'rgba(255, 228, 230, 0.2)',
  },
  arcane: {
    face: 'linear-gradient(180deg, #7C3AED 0%, #5B21B6 60%, #4C1D95 100%)',
    rim: 'linear-gradient(180deg, #A78BFA 0%, #7C3AED 65%, #2E1065 100%)',
    lip: '#230a4d',
    glow: '0 2px 4px rgba(0, 0, 0, 0.35)',
    text: 'text-violet-50',
    specular: 'rgba(245, 243, 255, 0.2)',
  },
  stone: {
    face: 'linear-gradient(180deg, #3B4256 0%, #232838 55%, #171A26 100%)',
    rim: 'linear-gradient(180deg, #64748B 0%, #475569 60%, #1E293B 100%)',
    lip: '#090a12',
    glow: '0 2px 4px rgba(0, 0, 0, 0.35)',
    text: 'text-neutral-100',
    specular: 'rgba(226, 232, 240, 0.14)',
  },
};

const SIZE_CLASSES: Record<GameButtonSize, { pad: string; text: string; cut: number; lip: number }> = {
  xs: { pad: 'px-2.5 py-1', text: 'text-[10px]', cut: 6, lip: 2 },
  sm: { pad: 'px-3.5 py-1.5', text: 'text-[11px]', cut: 7, lip: 3 },
  md: { pad: 'px-4 py-2', text: 'text-xs', cut: 9, lip: 3 },
  lg: { pad: 'px-6 py-3', text: 'text-sm', cut: 11, lip: 4 },
};

export function GameButton({
  children,
  variant = 'gold',
  size = 'md',
  fullWidth = false,
  disabled,
  className = '',
  type = 'button',
  ...rest
}: GameButtonProps) {
  const pal = BUTTON_PALETTE[variant];
  const sz = SIZE_CLASSES[size];
  const cut = sz.cut;

  const clipOuter = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  const innerCut = Math.max(4, cut - 1.5);
  const clipInner = `polygon(${innerCut}px 0, calc(100% - ${innerCut}px) 0, 100% ${innerCut}px, 100% calc(100% - ${innerCut}px), calc(100% - ${innerCut}px) 100%, ${innerCut}px 100%, 0 calc(100% - ${innerCut}px), 0 ${innerCut}px)`;

  return (
    <button
      type={type}
      disabled={disabled}
      {...rest}
      className={[
        'group relative inline-flex items-center justify-center select-none transition-transform duration-100',
        fullWidth ? 'w-full' : '',
        disabled
          ? 'opacity-45 grayscale cursor-not-allowed'
          : 'cursor-pointer hover:brightness-110 active:translate-y-[2px] active:scale-[0.97]',
        className,
      ].join(' ')}
      style={{
        paddingBottom: `${sz.lip}px`,
      }}
    >
      {/* لبه زیرین سه‌بعدی (3D Extruded Lip) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 top-[2px] transition-opacity"
        style={{
          clipPath: clipOuter,
          backgroundColor: disabled ? '#151621' : pal.lip,
          boxShadow: disabled ? 'none' : pal.glow,
        }}
      />

      {/* بدنه اصلی دکمه با قاب فلزی پخ‌خورده */}
      <span
        className="relative flex w-full items-center justify-center p-[1.8px]"
        style={{
          clipPath: clipOuter,
          background: disabled ? '#343848' : pal.rim,
        }}
      >
        <span
          className={[
            'relative flex w-full items-center justify-center gap-1.5 overflow-hidden font-bold leading-tight',
            sz.pad,
            sz.text,
            disabled ? 'text-neutral-400' : pal.text,
          ].join(' ')}
          style={{
            clipPath: clipInner,
            background: disabled
              ? 'linear-gradient(180deg, #272a38 0%, #171924 100%)'
              : pal.face,
          }}
        >
          {/* درخشش براق بالای دکمه (Specular Highlight) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 top-[1px] h-[46%] rounded-b-[100%]"
            style={{
              background: `linear-gradient(180deg, ${pal.specular} 0%, rgba(255,255,255,0) 100%)`,
            }}
          />

          {/* سایه داخلی پایین دکمه */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
            style={{
              background: 'linear-gradient(0deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 100%)',
            }}
          />

          <span
            className={[
              'relative z-10 inline-flex items-center justify-center gap-1.5 font-bold',
              variant === 'stone' ? '' : 'game-btn-colored-content',
            ].join(' ')}
            style={{ textShadow: '0 1px 2px rgba(0, 0, 0, 0.25)' }}
          >
            {children}
          </span>
        </span>
      </span>
    </button>
  );
}
