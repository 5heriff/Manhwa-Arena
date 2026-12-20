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
    face: 'linear-gradient(180deg, #fde073 0%, #eab308 38%, #c27803 78%, #92400e 100%)',
    rim: 'linear-gradient(180deg, #fef3c7 0%, #d97706 60%, #78350f 100%)',
    lip: '#4a2104',
    glow: '0 6px 18px rgba(234, 179, 8, 0.32), 0 3px 0 #07070d',
    text: 'text-amber-50',
    specular: 'rgba(255, 251, 235, 0.55)',
  },
  emerald: {
    face: 'linear-gradient(180deg, #6ee7b7 0%, #10b981 40%, #047857 82%, #064e3b 100%)',
    rim: 'linear-gradient(180deg, #d1fae5 0%, #059669 65%, #022c22 100%)',
    lip: '#022c22',
    glow: '0 6px 18px rgba(16, 185, 129, 0.34), 0 3px 0 #07070d',
    text: 'text-emerald-50',
    specular: 'rgba(236, 253, 245, 0.5)',
  },
  crimson: {
    face: 'linear-gradient(180deg, #fb7185 0%, #e11d48 40%, #9f1239 82%, #680923 100%)',
    rim: 'linear-gradient(180deg, #fecdd3 0%, #be123c 65%, #4c0519 100%)',
    lip: '#3f0515',
    glow: '0 6px 18px rgba(225, 29, 72, 0.36), 0 3px 0 #07070d',
    text: 'text-rose-50',
    specular: 'rgba(255, 228, 230, 0.45)',
  },
  arcane: {
    face: 'linear-gradient(180deg, #c4b5fd 0%, #8b5cf6 40%, #5b21b6 82%, #3b0764 100%)',
    rim: 'linear-gradient(180deg, #ede9fe 0%, #7c3aed 65%, #2e1065 100%)',
    lip: '#230a4d',
    glow: '0 6px 18px rgba(139, 92, 246, 0.36), 0 3px 0 #07070d',
    text: 'text-violet-50',
    specular: 'rgba(245, 243, 255, 0.48)',
  },
  stone: {
    face: 'linear-gradient(180deg, #4b5267 0%, #2b3042 44%, #1a1d2a 85%, #11131d 100%)',
    rim: 'linear-gradient(180deg, #94a3b8 0%, #475569 60%, #1e293b 100%)',
    lip: '#090a12',
    glow: '0 4px 12px rgba(0, 0, 0, 0.65), 0 3px 0 #07070d',
    text: 'text-neutral-100',
    specular: 'rgba(226, 232, 240, 0.28)',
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
            'relative flex w-full items-center justify-center gap-1.5 overflow-hidden font-black leading-tight',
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

          <span className="relative z-10 inline-flex items-center justify-center gap-1.5 game-title-stroke">
            {children}
          </span>
        </span>
      </span>
    </button>
  );
}
