import { useEffect, useState } from 'react';
import { getSfxUrl } from '../../utils/assets';
import { soundManager, type AudioSettings, type SfxName } from '../../utils/soundManager';
import { GameIcon } from '../game-ui';

interface SfxItem {
  name: SfxName;
  titleFa: string;
  descFa: string;
  targetDuration: string;
}

const SFX_LIST: SfxItem[] = [
  {
    name: 'ui_click',
    titleFa: 'کلیک رابط کاربری',
    descFa: 'کلیک کوتاه، تمیز و کمی فلزی/سنگی',
    targetDuration: '0.1 – 0.3s',
  },
  {
    name: 'turn_start',
    titleFa: 'شروع نوبت',
    descFa: 'زنگ کوتاه یا کشیده شدن سریع تیغه برای شروع نوبت',
    targetDuration: '0.4 – 0.8s',
  },
  {
    name: 'hit_normal',
    titleFa: 'ضربه معمولی',
    descFa: 'ضربه شمشیر یا برخورد محکم انیمه‌ای',
    targetDuration: '0.3 – 0.6s',
  },
  {
    name: 'hit_crit',
    titleFa: 'ضربه کریتیکال',
    descFa: 'ضربه سنگین با بیس قوی و افکت شکستن/جرقه',
    targetDuration: '0.5 – 1.0s',
  },
  {
    name: 'heal',
    titleFa: 'درمان (Heal)',
    descFa: 'صدای درخشان و ملایم بالا رونده',
    targetDuration: '0.7 – 1.2s',
  },
  {
    name: 'shield',
    titleFa: 'سپر دفاعی (Shield)',
    descFa: 'شکل‌گیری سپر انرژی یا برخورد دفاعی فلزی',
    targetDuration: '0.5 – 0.9s',
  },
  {
    name: 'buff',
    titleFa: 'باف (Buff)',
    descFa: 'اوج گرفتن هاله و قدرت گرفتن',
    targetDuration: '0.5 – 0.9s',
  },
  {
    name: 'debuff',
    titleFa: 'دیباف (Debuff)',
    descFa: 'صدای تاریک و پایین رونده برای نفرین، سم یا استان',
    targetDuration: '0.5 – 0.9s',
  },
  {
    name: 'ult_cutin',
    titleFa: 'اولتیمیت کات‌این',
    descFa: 'صدای دراماتیک سینمایی (Riser + Impact)',
    targetDuration: '2.4 – 2.8s',
  },
  {
    name: 'unit_die',
    titleFa: 'شکست / مرگ واحد',
    descFa: 'محو شدن سایه یا شکست خوردن کاراکتر',
    targetDuration: '0.6 – 1.2s',
  },
  {
    name: 'chest_open',
    titleFa: 'باز شدن صندوقچه',
    descFa: 'باز شدن صندوقچه جادویی و درخشش جایزه',
    targetDuration: '1.0 – 1.8s',
  },
  {
    name: 'victory',
    titleFa: 'پیروزی (Victory)',
    descFa: 'فنفر کوتاه و حماسی برد',
    targetDuration: '2.0 – 3.5s',
  },
  {
    name: 'defeat',
    titleFa: 'شکست (Defeat)',
    descFa: 'نوای کوتاه و سنگین شکست',
    targetDuration: '2.0 – 3.5s',
  },
];

interface DevAudioTesterProps {
  onClose?: () => void;
}

export function DevAudioTester({ onClose }: DevAudioTesterProps) {
  const [settings, setSettings] = useState<AudioSettings>(() => soundManager.getSettings());
  const [lastPlayed, setLastPlayed] = useState<SfxName | null>(null);
  const [statuses, setStatuses] = useState<Partial<Record<SfxName, 'ok' | 'error'>>>({});
  const [durations, setDurations] = useState<Partial<Record<SfxName, number>>>({});

  useEffect(() => {
    return soundManager.subscribe(setSettings);
  }, []);

  useEffect(() => {
    let cancelled = false;
    SFX_LIST.forEach((item) => {
      const audio = new Audio(getSfxUrl(item.name));
      audio.preload = 'metadata';
      audio.addEventListener(
        'loadedmetadata',
        () => {
          if (cancelled) return;
          setStatuses((prev) => ({ ...prev, [item.name]: 'ok' }));
          setDurations((prev) => ({ ...prev, [item.name]: audio.duration }));
        },
        { once: true },
      );
      audio.addEventListener(
        'error',
        () => {
          if (cancelled) return;
          setStatuses((prev) => ({ ...prev, [item.name]: 'error' }));
        },
        { once: true },
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePlay = (name: SfxName) => {
    setLastPlayed(name);
    if (settings.sfxMuted) {
      soundManager.setSfxMuted(false);
    }
    soundManager.playSfx(name);
  };

  return (
    <div
      dir="rtl"
      className="h-full w-full flex flex-col bg-gradient-to-b from-[#0b0d18] via-[#101325] to-[#070810] text-neutral-100 overflow-hidden"
    >
      <header className="shrink-0 px-5 py-3 bg-black/50 border-b border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-8 w-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
            <GameIcon name="headphones" className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-sm font-black text-amber-300">تست سریع افکت‌های صوتی (DEV)</h1>
            <p className="text-[10px] text-neutral-400">
              مسیر: <code className="text-violet-300" dir="ltr">/assets/audio/sfx/*.mp3</code> — ۱۳ فایل فعال
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-neutral-400">حجم SFX:</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                soundManager.setSfxVolume(v);
                if (v > 0 && settings.sfxMuted) soundManager.setSfxMuted(false);
              }}
              className="w-24 h-1.5 accent-amber-400 cursor-pointer"
            />
            <span className="w-8 text-left tabular-nums text-amber-200">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold transition cursor-pointer"
            >
              بازگشت
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SFX_LIST.map((item, idx) => {
            const status = statuses[item.name];
            const dur = durations[item.name];
            const isLast = lastPlayed === item.name;
            return (
              <div
                key={item.name}
                className={[
                  'rounded-xl border p-3 flex items-center justify-between gap-2.5 transition',
                  isLast
                    ? 'bg-violet-950/60 border-amber-400/60 shadow-lg shadow-amber-500/10'
                    : 'bg-white/[0.04] border-white/10 hover:border-violet-400/40',
                ].join(' ')}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-neutral-500 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-black text-white truncate">{item.titleFa}</span>
                    <span
                      className={[
                        'h-2 w-2 rounded-full shrink-0',
                        status === 'ok'
                          ? 'bg-emerald-400'
                          : status === 'error'
                            ? 'bg-rose-500'
                            : 'bg-neutral-500',
                      ].join(' ')}
                      title={status === 'ok' ? 'آماده پخش' : status === 'error' ? 'خطا در بارگذاری' : 'در حال بررسی'}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-violet-300 truncate" dir="ltr">
                    {item.name}.mp3
                  </div>
                  <div className="text-[10px] text-neutral-400 truncate">{item.descFa}</div>
                  <div className="text-[9px] text-neutral-500 tabular-nums" dir="ltr">
                    {dur !== undefined ? `Actual: ${dur.toFixed(2)}s` : 'Loading...'} · Target: {item.targetDuration}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePlay(item.name)}
                  className="shrink-0 h-9 px-3 rounded-lg bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-neutral-950 text-xs font-black shadow transition active:scale-95 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1"><GameIcon name="play" className="h-3 w-3" /> پخش</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
