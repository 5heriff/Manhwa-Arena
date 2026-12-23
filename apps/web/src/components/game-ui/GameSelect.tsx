import { useEffect, useRef, useState } from 'react';
import { soundManager } from '../../utils/soundManager';
import { GameIcon } from './GameIcon';

export interface GameSelectOption {
  value: string;
  label: string;
  meta?: string;
  disabled?: boolean;
}

interface GameSelectProps {
  value: string;
  options: GameSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  headerLabel?: string;
  showLiveDot?: boolean;
  disabled?: boolean;
  className?: string;
  panelClassName?: string;
  ariaLabel?: string;
}

export function GameSelect({
  value,
  options,
  onChange,
  placeholder = 'انتخاب کنید...',
  headerLabel = 'کانال‌های گفت‌وگو',
  showLiveDot = true,
  disabled = false,
  className = '',
  panelClassName = '',
  ariaLabel,
}: GameSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((opt) => opt.value === value) ?? null;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block min-w-0 ${className}`}>
      {/* دکمه بازکننده سوییچر کانال */}
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          soundManager.playSfx('ui_click');
          setOpen((v) => !v);
        }}
        className={[
          'flex h-[30px] w-full items-center justify-between gap-2 px-2.5 rounded-md border text-[11px] font-bold text-[#F1EFEA] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none',
          open
            ? 'border-[#38BDF8]/80 bg-[#162033]'
            : 'bg-[#131926] border-[#2B354B] hover:border-[#38BDF8]/65',
        ].join(' ')}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {showLiveDot && !disabled && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
            />
          )}
          <span className="truncate leading-none pt-[1px]">
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <GameIcon
          name="caret_left"
          className={[
            'h-3 w-3 shrink-0 transition-transform duration-150',
            open ? 'rotate-90 text-[#38BDF8]' : '-rotate-90 text-[#96A0B5]',
          ].join(' ')}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={[
            'ui-modal-pop absolute right-0 top-full mt-1.5 z-50 min-w-[188px] w-max max-w-[260px] rounded-lg bg-[#0F1420] border border-[#2B354B] shadow-[0_14px_30px_rgba(0,0,0,0.75)] overflow-hidden',
            panelClassName,
          ].join(' ')}
        >
          {headerLabel && (
            <div className="px-2.5 py-1.5 text-[9.5px] font-bold text-[#647087] border-b border-[#1E2738]">
              {headerLabel}
            </div>
          )}
          <div className="p-1 max-h-[210px] overflow-y-auto game-scroll flex flex-col gap-0.5">
            {options.length === 0 ? (
              <div className="px-2.5 py-2 text-[10.5px] text-[#647087] text-center">
                موردی موجود نیست
              </div>
            ) : (
              options.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={opt.disabled}
                    onClick={() => {
                      if (opt.disabled) return;
                      soundManager.playSfx('ui_click');
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={[
                      'w-full flex items-center justify-between gap-2.5 rounded-md px-2.5 py-1.5 text-right text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                      active
                        ? 'bg-[#162235] text-[#F1EFEA]'
                        : 'text-[#96A0B5] hover:bg-[#171F30] hover:text-[#F1EFEA]',
                    ].join(' ')}
                  >
                    <span className="truncate leading-none pt-[1px]">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.meta && (
                        <span
                          className={[
                            'text-[9.5px] font-medium game-num',
                            active ? 'text-[#96A0B5]' : 'text-[#647087]',
                          ].join(' ')}
                        >
                          {opt.meta}
                        </span>
                      )}
                      {active && (
                        <GameIcon name="check" className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
