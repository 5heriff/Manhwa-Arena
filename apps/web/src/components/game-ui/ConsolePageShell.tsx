import { useEffect, type ReactNode } from 'react';
import { useGameStore } from '../../store/gameStore';
import {
  getBackgroundUrl,
  getCharacterStandUrl,
  type BackgroundName,
} from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton } from './GameButton';
import { GameIcon } from './GameIcon';
import { ResourcePill } from './ResourcePill';

export type ConsolePageMood =
  | 'market'
  | 'tournament'
  | 'pass'
  | 'quests'
  | 'friends'
  | 'heroes'
  | 'clan'
  | 'league'
  | 'tower';

const MOOD_VISUALS: Record<
  ConsolePageMood,
  {
    bg: BackgroundName;
    lights: string;
    headerAccent: string;
    headerTint: string;
  }
> = {
  market: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 56% 52% at 88% 8%, rgba(230, 168, 58, 0.22) 0%, transparent 66%), radial-gradient(ellipse 46% 44% at 10% 88%, rgba(16, 185, 129, 0.14) 0%, transparent 68%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(13, 17, 26, 0.94) 0%, rgba(24, 21, 16, 0.94) 100%)',
  },
  tournament: {
    bg: 'arena_default',
    lights:
      'radial-gradient(ellipse 52% 55% at 10% 34%, rgba(225, 29, 72, 0.22) 0%, transparent 68%), radial-gradient(ellipse 52% 48% at 90% 10%, rgba(230, 168, 58, 0.22) 0%, transparent 66%)',
    headerAccent: '#E11D48',
    headerTint: 'linear-gradient(90deg, rgba(24, 13, 18, 0.94) 0%, rgba(18, 16, 20, 0.94) 100%)',
  },
  pass: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 58% 54% at 16% 24%, rgba(29, 78, 216, 0.22) 0%, transparent 68%), radial-gradient(ellipse 50% 46% at 88% 12%, rgba(230, 168, 58, 0.18) 0%, transparent 66%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(13, 19, 34, 0.94) 0%, rgba(24, 20, 14, 0.94) 100%)',
  },
  quests: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 55% 50% at 86% 12%, rgba(56, 189, 248, 0.20) 0%, transparent 68%), radial-gradient(ellipse 48% 44% at 14% 88%, rgba(16, 185, 129, 0.14) 0%, transparent 68%)',
    headerAccent: '#38BDF8',
    headerTint: 'linear-gradient(90deg, rgba(12, 18, 29, 0.94) 0%, rgba(12, 23, 35, 0.94) 100%)',
  },
  friends: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 54% 50% at 84% 16%, rgba(16, 185, 129, 0.16) 0%, transparent 68%), radial-gradient(ellipse 48% 46% at 16% 84%, rgba(230, 168, 58, 0.14) 0%, transparent 68%)',
    headerAccent: '#10B981',
    headerTint: 'linear-gradient(90deg, rgba(14, 18, 24, 0.94) 0%, rgba(12, 22, 21, 0.94) 100%)',
  },
  heroes: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 54% 48% at 85% 12%, rgba(230, 168, 58, 0.16) 0%, transparent 68%), radial-gradient(ellipse 48% 46% at 12% 86%, rgba(56, 189, 248, 0.14) 0%, transparent 68%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(13, 17, 26, 0.94) 0%, rgba(20, 20, 26, 0.94) 100%)',
  },
  clan: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 52% 48% at 88% 12%, rgba(217, 119, 6, 0.18) 0%, transparent 68%), radial-gradient(ellipse 48% 45% at 12% 88%, rgba(56, 189, 248, 0.14) 0%, transparent 68%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(13, 17, 26, 0.94) 0%, rgba(23, 19, 15, 0.94) 100%)',
  },
  league: {
    bg: 'lobby_bg',
    lights:
      'radial-gradient(ellipse 54% 48% at 86% 10%, rgba(230, 168, 58, 0.20) 0%, transparent 68%), radial-gradient(ellipse 50% 48% at 12% 80%, rgba(37, 99, 235, 0.18) 0%, transparent 68%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(12, 17, 30, 0.94) 0%, rgba(22, 19, 15, 0.94) 100%)',
  },
  tower: {
    bg: 'arena_default',
    lights:
      'radial-gradient(ellipse 56% 52% at 82% 16%, rgba(234, 88, 12, 0.18) 0%, transparent 68%), radial-gradient(ellipse 52% 48% at 14% 78%, rgba(56, 189, 248, 0.15) 0%, transparent 68%)',
    headerAccent: '#E6A83A',
    headerTint: 'linear-gradient(90deg, rgba(13, 17, 26, 0.94) 0%, rgba(24, 17, 15, 0.94) 100%)',
  },
};

export interface ConsolePageShellProps {
  title: string;
  ghostTitle: string;
  icon: ReactNode;
  subtitle?: ReactNode;
  headerLeft?: ReactNode;
  showResources?: boolean;
  mood?: ConsolePageMood;
  backdropHeroId?: string;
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
  mood = 'heroes',
  backdropHeroId,
  onClose,
  zIndexClass = 'z-[55]',
  contentClassName = 'p-3.5',
  children,
}: ConsolePageShellProps) {
  const gold = useGameStore((s) => s.profile?.gold ?? 0);
  const crystals = useGameStore((s) => s.profile?.crystals ?? 0);
  const visual = MOOD_VISUALS[mood];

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
      className={`ui-page-in absolute inset-0 ${zIndexClass} bg-[#0A0D14] flex flex-col overflow-hidden select-none`}
    >
      {/* لایه پس‌زمینه اتمسفریک چندلایه (کاملاً GPU-friendly، بدون blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <SmartImage
          src={getBackgroundUrl(visual.bg)}
          alt=""
          className="h-full w-full object-cover object-center opacity-[0.17] scale-[1.03]"
          fallback={
            <div className="h-full w-full bg-[#0A0D14]" />
          }
        />

        {/* سایه قدی سینمایی قهرمان شاخص (اختیاری) */}
        {backdropHeroId && (
          <div className="absolute inset-y-0 left-0 w-[44%] flex items-end justify-start overflow-hidden">
            <SmartImage
              src={getCharacterStandUrl(backdropHeroId)}
              alt=""
              className="h-[108%] max-w-none object-contain object-bottom opacity-[0.12] -translate-x-4 translate-y-2"
              fallback={null}
            />
          </div>
        )}

        {/* دو منبع نور موضعی متناسب با mood */}
        <div
          className="absolute inset-0"
          style={{ backgroundImage: visual.lights }}
        />

        {/* لایه Vignette تیره برای خوانایی ۱۰۰٪ متن‌ها و پنل‌ها */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 50% 48%, rgba(10, 13, 20, 0.28) 0%, rgba(9, 11, 16, 0.80) 76%, rgba(8, 10, 15, 0.94) 100%)',
          }}
        />
      </div>

      {/* هدر ثابت ۵۶px کنسولی با واترمارک محو پس‌زمینه */}
      <header
        className="relative z-10 shrink-0 h-[56px] px-4 flex items-center justify-between gap-3 border-b border-[#2B354B] surface-hatch overflow-hidden"
        style={{ background: visual.headerTint }}
      >
        {/* نوار رنگی زیرین در لبه راست هدر */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-[2px] w-[240px]"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${visual.headerAccent} 100%)`,
          }}
        />

        {/* واترمارک محو پس‌زمینه (Ghost Title) */}
        <span
          aria-hidden="true"
          dir="rtl"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center pt-1.5 font-display text-[54px] leading-none text-[#F1EFEA] opacity-[0.045] whitespace-nowrap"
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

          <span aria-hidden="true" className="h-5 w-[1px] bg-[#2B354B] shrink-0" />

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
      <div className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden ${contentClassName}`}>
        {children}
      </div>
    </div>
  );
}
