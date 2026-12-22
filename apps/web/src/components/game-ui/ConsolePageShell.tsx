import { useEffect, type ReactNode } from 'react';
import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../utils/soundManager';
import { GameButton } from './GameButton';
import { GameIcon } from './GameIcon';
import { ResourcePill } from './ResourcePill';

export interface ConsolePageShellProps {
  title: string;
  ghostTitle: string;
  icon: ReactNode;
  subtitle?: ReactNode;
  headerLeft?: ReactNode;
  showResources?: boolean;
  onClose: () => void;
  zIndexClass?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function ConsolePageShell({
  title,
  ghostTitle,
  icon,
  subtitle,
  headerLeft,
  showResources = false,
  onClose,
  zIndexClass = 'z-[55]',
  contentClassName = 'p-3.5',
  children,
}: ConsolePageShellProps) {
  const gold = useGameStore((s) => s.profile?.gold ?? 0);
  const crystals = useGameStore((s) => s.profile?.crystals ?? 0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundManager.playSfx('ui_click');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className={`absolute inset-0 ${zIndexClass} bg-[#090B10] flex flex-col overflow-hidden select-none`}
    >
      {/* هدر ثابت ۵۶px کنسولی با واترمارک محو پس‌زمینه */}
      <header className="shrink-0 relative h-[56px] px-4 flex items-center justify-between gap-3 border-b border-[#262F42] bg-[#0D111A] surface-hatch overflow-hidden">
        {/* نوار برنجی زیرین در لبه راست هدر */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-[2px] w-[220px] bg-[#E6A83A]"
        />

        {/* واترمارک محو پس‌زمینه (Ghost Title) */}
        <span
          aria-hidden="true"
          dir="ltr"
          className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[64px] leading-none tracking-[0.14em] text-[#F1EFEA] opacity-[0.04] whitespace-nowrap"
        >
          {ghostTitle}
        </span>

        {/* سمت راست: دکمه بازگشت + جداکننده + آیکون + عنوان Lalezar */}
        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <GameButton
            variant="stone"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onClose();
            }}
            className="h-[32px] shrink-0"
          >
            <GameIcon name="caret_right" className="h-3.5 w-3.5 text-[#F1EFEA]" />
            <span>بازگشت</span>
          </GameButton>

          <span aria-hidden="true" className="h-5 w-[1px] bg-[#262F42] shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 flex items-center justify-center">{icon}</span>
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-[22px] text-[#F1EFEA] truncate pt-0.5 leading-none">
                {title}
              </h2>
              {subtitle && <div className="shrink-0">{subtitle}</div>}
            </div>
          </div>
        </div>

        {/* سمت چپ: اسلات اختیاری (تب‌ها/اکشن‌ها) + منابع زنده */}
        <div className="relative z-10 flex items-center gap-2 shrink-0">
          {headerLeft}
          {showResources && (
            <div className="flex items-center gap-2">
              <ResourcePill kind="gold" value={gold} size="md" />
              <ResourcePill kind="crystals" value={crystals} size="md" />
            </div>
          )}
        </div>
      </header>

      {/* بدنه تمام‌کادر با ارتفاع قطعی */}
      <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${contentClassName}`}>
        {children}
      </div>
    </div>
  );
}
