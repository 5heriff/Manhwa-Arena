import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARENA_THEMES,
  ARENA_THEME_BY_ID,
  BANNER_BY_ID,
  BANNERS,
  CHARACTERS,
  COLLECTOR_AVATARS,
  COLLECTOR_AVATAR_BY_ID,
  SHOWCASE_AURAS,
  STICKERS,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import {
  getBackgroundUrl,
  getCharacterPortraitUrl,
  getCharacterStandUrl,
} from '../../utils/assets';
import { preloadImages, preloadImagesInBackground } from '../../utils/assetPreloader';
import { formatFaNumber } from '../../utils/format';
import { GameIcon } from './GameIcon';

interface AppBootLoaderProps {
  profile: UserProfileDTO;
  onReady: () => void;
}

export function AppBootLoader({ profile, onReady }: AppBootLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState('در حال آماده‌سازی فونت‌ها و منابع...');
  const [isExiting, setIsExiting] = useState(false);
  const doneRef = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const criticalUrlsRef = useRef<string[] | null>(null);
  const backgroundUrlsRef = useRef<string[] | null>(null);

  const criticalUrls = useMemo(() => {
    const urls: string[] = [getBackgroundUrl('lobby_bg')];

    const themeDef = profile.arenaThemeId ? ARENA_THEME_BY_ID.get(profile.arenaThemeId) : undefined;
    if (themeDef?.backgroundImageUrl) {
      urls.push(themeDef.backgroundImageUrl);
    }

    // ۵ قهرمان تیم فعال (stand و portrait)
    for (const heroId of profile.deck.slice(0, 5)) {
      urls.push(getCharacterStandUrl(heroId));
      urls.push(getCharacterPortraitUrl(heroId));
    }

    // آواتار کاربر
    if (profile.collectorAvatarId) {
      const avDef = COLLECTOR_AVATAR_BY_ID.get(profile.collectorAvatarId);
      if (avDef?.imageUrl) urls.push(avDef.imageUrl);
    } else if (profile.avatarHeroId) {
      urls.push(getCharacterPortraitUrl(profile.avatarHeroId));
    }

    // بنر پروفایل
    if (profile.bannerId) {
      const bannerDef = BANNER_BY_ID.get(profile.bannerId);
      if (bannerDef?.imageUrl) urls.push(bannerDef.imageUrl);
    }

    return Array.from(new Set(urls.filter(Boolean)));
  }, [profile]);

  const backgroundUrls = useMemo(() => {
    const urls: string[] = [];
    for (const ch of CHARACTERS) {
      urls.push(getCharacterPortraitUrl(ch.id));
    }
    for (const av of COLLECTOR_AVATARS) {
      if (av.imageUrl) urls.push(av.imageUrl);
    }
    for (const bn of BANNERS) {
      if (bn.imageUrl) urls.push(bn.imageUrl);
    }
    for (const au of SHOWCASE_AURAS) {
      if (au.imageUrl) urls.push(au.imageUrl);
    }
    for (const th of ARENA_THEMES) {
      if (th.backgroundImageUrl) urls.push(th.backgroundImageUrl);
    }
    for (const st of STICKERS) {
      if (st.imageUrl) urls.push(st.imageUrl);
    }
    return urls;
  }, []);

  if (criticalUrlsRef.current === null) {
    criticalUrlsRef.current = criticalUrls;
  }
  if (backgroundUrlsRef.current === null) {
    backgroundUrlsRef.current = backgroundUrls;
  }

  useEffect(() => {
    let active = true;
    let exitTimer: number | null = null;
    let removeTimer: number | null = null;
    let failSafeTimer: number | null = null;
    let cancelBg: (() => void) | null = null;
    let exited = false;

    const urlsToPreload = criticalUrlsRef.current ?? [];
    const bgUrls = backgroundUrlsRef.current ?? [];

    const finishBoot = () => {
      if (exited) return;
      exited = true;
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      if (failSafeTimer !== null) window.clearTimeout(failSafeTimer);
      if (!active) return;
      setIsExiting(true);
      removeTimer = window.setTimeout(() => {
        if (active) onReadyRef.current();
      }, 420);
    };

    const totalSteps = urlsToPreload.length + 1; // +1 برای document.fonts.ready
    let completedSteps = 0;

    const updateProgress = () => {
      if (!active) return;
      const pct = Math.min(100, Math.round((completedSteps / Math.max(1, totalSteps)) * 100));
      setProgress(pct);
    };

    const run = async () => {
      const fontsTask = (
        typeof document !== 'undefined' && document.fonts?.ready
          ? Promise.race([
              document.fonts.ready,
              new Promise<void>((res) => window.setTimeout(res, 2500)),
            ])
          : Promise.resolve()
      ).finally(() => {
        completedSteps += 1;
        updateProgress();
      });

      setPhaseLabel('در حال بارگذاری قهرمانان و صحنه لابی...');

      let prevLoaded = 0;
      const assetsTask = preloadImages(urlsToPreload, (loaded) => {
        const delta = loaded - prevLoaded;
        prevLoaded = loaded;
        completedSteps += delta;
        updateProgress();
      });

      await Promise.all([fontsTask, assetsTask]);
      if (!active) return;
      doneRef.current = true;

      setProgress(100);
      setPhaseLabel('ورود به آرنا...');

      // شروع پیش‌بارگذاری بی‌صدا در پس‌زمینه برای صفحات قهرمانان و فروشگاه
      cancelBg = preloadImagesInBackground(bgUrls);

      // تایمر Fail-Safe امن: حداکثر ۱۵۰۰ms پس از رسیدن به ۱۰۰٪ تحت هر شرایطی وارد لابی شو
      failSafeTimer = window.setTimeout(() => {
        if (!exited) {
          onReadyRef.current();
        }
      }, 1500);

      exitTimer = window.setTimeout(() => {
        finishBoot();
      }, 140);
    };

    void run();

    return () => {
      active = false;
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      if (removeTimer !== null) window.clearTimeout(removeTimer);
      if (failSafeTimer !== null) window.clearTimeout(failSafeTimer);
      cancelBg?.();
    };
  }, []);

  return (
    <div
      className={[
        'absolute inset-0 z-[100] bg-[#080712] flex flex-col items-center justify-center overflow-hidden select-none',
        'transition-opacity duration-400 ease-out',
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100',
      ].join(' ')}
      style={{
        backgroundColor: '#080712',
        backgroundImage:
          'radial-gradient(ellipse at 50% 35%, rgba(88, 28, 135, 0.36) 0%, rgba(16, 12, 34, 0.92) 55%, #080712 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label="در حال بارگذاری بازی"
    >
      {/* خطوط نوری و وینیِت دارک‌فانتزی تمام‌مات */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 82%, rgba(217, 175, 92, 0.14) 0%, transparent 44%), radial-gradient(circle at 80% 18%, rgba(168, 85, 247, 0.2) 0%, transparent 46%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-violet-400/50 to-transparent"
      />

      {/* نشان مرکزی مانهوا آرنا */}
      <div className="relative z-10 flex flex-col items-center gap-5 w-full max-w-[380px] px-6">
        <div className="relative flex items-center justify-center">
          <div className="h-20 w-20 rounded-full bg-gradient-to-b from-amber-300/25 via-violet-600/25 to-transparent border border-amber-400/50 flex items-center justify-center shadow-[0_0_40px_rgba(168,85,247,0.38)]">
            <div className="h-14 w-14 rounded-full bg-[#120d26] border border-violet-400/60 flex items-center justify-center shadow-[inset_0_0_18px_rgba(251,191,36,0.25)]">
              <GameIcon name="swords" className="h-7 w-7 text-amber-300" />
            </div>
          </div>
          <span
            aria-hidden="true"
            className="absolute -inset-2 rounded-full border border-dashed border-amber-300/30 animate-[spin_10s_linear_infinite]"
          />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-2xl font-black text-amber-100 game-title-stroke tracking-tight">
            مانهوا آرنا
          </h1>
          <p className="text-xs font-semibold text-violet-200/85">{phaseLabel}</p>
        </div>

        {/* نوار پیشرفت نرم و متالیک */}
        <div className="w-full space-y-2">
          <div className="relative h-3 w-full rounded-full bg-[#090913] border border-amber-500/40 overflow-hidden p-[2px] shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]">
            <div
              className="relative h-full rounded-full transition-[width] duration-300 ease-out overflow-hidden"
              style={{
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, #7c3aed 0%, #c084fc 45%, #fbbf24 100%)',
                boxShadow: '0 0 12px rgba(251, 191, 36, 0.55)',
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 img-shimmer opacity-55"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-400">در حال همگام‌سازی صحنه</span>
            <span className="text-amber-300 game-num">{formatFaNumber(progress)}٪</span>
          </div>
        </div>
      </div>
    </div>
  );
}
