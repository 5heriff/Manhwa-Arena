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
    border: string;
    bottomLip: string;
    topHighlight: string;
    text: string;
    hoverClass: string;
  }
> = {
  gold: {
    face: 'linear-gradient(180deg, #E6A83A 0%, #B86D14 100%)',
    border: '#FDE68A',
    bottomLip: '#6E3B06',
    topHighlight: 'rgba(253, 230, 138, 0.72)',
    text: 'text-[#1A1002]',
    hoverClass: 'hover:brightness-105',
  },
  stone: {
    face: 'linear-gradient(180deg, #181E2B 0%, #11151E 100%)',
    border: '#38445C',
    bottomLip: '#080A0F',
    topHighlight: 'rgba(255, 255, 255, 0.1)',
    text: 'text-[#F1EFEA]',
    hoverClass: 'hover:brightness-115',
  },
  arcane: {
    face: 'linear-gradient(180deg, #112236 0%, #0F1D2E 100%)',
    border: 'rgba(56, 189, 248, 0.55)',
    bottomLip: '#07111C',
    topHighlight: 'rgba(186, 230, 253, 0.25)',
    text: 'text-[#E0F2FE]',
    hoverClass: 'hover:brightness-115',
  },
  emerald: {
    face: 'linear-gradient(180deg, #0E8A60 0%, #065F46 100%)',
    border: 'rgba(16, 185, 129, 0.65)',
    bottomLip: '#032B20',
    topHighlight: 'rgba(167, 243, 208, 0.28)',
    text: 'text-[#ECFDF5]',
    hoverClass: 'hover:brightness-110',
  },
  crimson: {
    face: 'linear-gradient(180deg, #C81A43 0%, #8E1131 100%)',
    border: 'rgba(251, 113, 133, 0.5)',
    bottomLip: '#430616',
    topHighlight: 'rgba(255, 205, 214, 0.26)',
    text: 'text-[#FFF1F2]',
    hoverClass: 'hover:brightness-110',
  },
};

const SIZE_CLASSES: Record<GameButtonSize, { pad: string; text: string; cut: number }> = {
  xs: { pad: 'px-2.5 py-1', text: 'text-[10.5px]', cut: 4 },
  sm: { pad: 'px-3.5 py-1.5', text: 'text-[11px]', cut: 6 },
  md: { pad: 'px-4 py-2', text: 'text-xs', cut: 7 },
  lg: { pad: 'px-6 py-2.5', text: 'text-sm', cut: 9 },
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
  const innerCut = Math.max(3, cut - 1);
  const clipInner = `polygon(${innerCut}px 0, calc(100% - ${innerCut}px) 0, 100% ${innerCut}px, 100% calc(100% - ${innerCut}px), calc(100% - ${innerCut}px) 100%, ${innerCut}px 100%, 0 calc(100% - ${innerCut}px), 0 ${innerCut}px)`;

  return (
    <button
      type={type}
      disabled={disabled}
      {...rest}
      className={[
        'group relative inline-flex items-center justify-center select-none transition-[transform,filter] duration-100',
        fullWidth ? 'w-full' : '',
        disabled
          ? 'opacity-45 grayscale cursor-not-allowed'
          : `cursor-pointer ${pal.hoverClass} active:translate-y-[1px]`,
        className,
      ].join(' ')}
    >
      {/* قاب مویی 1px با لبه پایینی عمیق (Tactile Bevel) */}
      <span
        className="relative flex w-full items-center justify-center p-[1px]"
        style={{
          clipPath: clipOuter,
          backgroundColor: disabled ? '#262F42' : pal.border,
          paddingBottom: disabled ? '1px' : '2px',
        }}
      >
        <span
          className={[
            'relative flex w-full items-center justify-center gap-1.5 overflow-hidden font-bold leading-tight border-b-2',
            sz.pad,
            sz.text,
            disabled ? 'text-[#647087] border-[#090B10]' : pal.text,
          ].join(' ')}
          style={{
            clipPath: clipInner,
            background: disabled
              ? 'linear-gradient(180deg, #181E2B 0%, #11151E 100%)'
              : pal.face,
            borderBottomColor: disabled ? '#0B0E14' : pal.bottomLip,
            boxShadow: disabled ? 'none' : `inset 0 1px 0 ${pal.topHighlight}`,
          }}
        >
          {/* انعکاس بسیار ظریف در بالای سطح دکمه */}
          {!disabled && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
              style={{ backgroundColor: pal.topHighlight }}
            />
          )}

          <span
            className={[
              'relative z-10 inline-flex items-center justify-center gap-1.5 font-bold',
              variant === 'gold'
                ? 'game-btn-gold-content'
                : variant === 'stone'
                  ? ''
                  : 'game-btn-colored-content',
            ].join(' ')}
            style={
              variant === 'gold'
                ? { textShadow: '0 1px 0 rgba(253, 230, 138, 0.35)' }
                : { textShadow: '0 1px 0 rgba(7, 8, 13, 0.5)' }
            }
          >
            {children}
          </span>
        </span>
      </span>
    </button>
  );
}
