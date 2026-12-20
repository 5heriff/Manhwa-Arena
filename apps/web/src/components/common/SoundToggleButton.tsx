import { useEffect, useRef, useState } from 'react';
import { soundManager, type AudioSettings } from '../../utils/soundManager';
import { GameIcon } from '../game-ui';

interface SoundToggleButtonProps {
  /** جهت باز شدن منوی تنظیمات صدا در نوار بالا */
  align?: 'start' | 'end';
}

export function SoundToggleButton({ align = 'end' }: SoundToggleButtonProps) {
  const [settings, setSettings] = useState<AudioSettings>(() => soundManager.getSettings());
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return soundManager.subscribe(setSettings);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const allMuted = settings.bgmMuted && settings.sfxMuted;
  const partialMuted = !allMuted && (settings.bgmMuted || settings.sfxMuted);

  return (
    <div ref={wrapperRef} className="relative flex items-center select-none">
      <div
        className="flex items-center p-[1.5px] transition-transform duration-100 hover:brightness-110 active:translate-y-[1px]"
        style={{
          clipPath: 'polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)',
          background: 'linear-gradient(180deg, #d8b064 0%, #6b4b1a 70%, #3a270c 100%)',
          filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))',
        }}
      >
        <div
          className="flex items-center overflow-hidden"
          style={{
            clipPath: 'polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px)',
            background: 'linear-gradient(180deg, #25283a 0%, #11131e 100%)',
          }}
        >
          <button
            type="button"
            onClick={() => soundManager.toggleAllMute()}
            title={allMuted ? 'روشن کردن صدا' : 'قطع صدا'}
            aria-label={allMuted ? 'روشن کردن صدا' : 'قطع صدا'}
            className={[
              'px-2 py-1 text-xs transition cursor-pointer hover:bg-white/10 active:scale-95',
              allMuted
                ? 'text-rose-400'
                : partialMuted
                  ? 'text-amber-300'
                  : 'text-emerald-300',
            ].join(' ')}
          >
            <GameIcon name={allMuted ? 'sound_mute' : partialMuted ? 'sound_mid' : 'sound_on'} className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen((v) => !v);
              soundManager.playSfx('ui_click');
            }}
            title="تنظیمات صدا"
            aria-label="تنظیمات صدا"
            className="px-1.5 py-1 text-[9px] text-amber-200/80 hover:text-amber-100 hover:bg-white/10 border-r border-amber-500/25 transition cursor-pointer"
          >
            ▾
          </button>
        </div>
      </div>

      {open && (
        <div
          dir="rtl"
          className={[
            'absolute top-9 z-[80] w-52 p-[2px]',
            align === 'end' ? 'left-0' : 'right-0',
          ].join(' ')}
          style={{
            clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
            background: 'linear-gradient(160deg, #e3be76 0%, #8f6729 55%, #3c2910 100%)',
            filter: 'drop-shadow(0 16px 32px rgba(0,0,0,0.92))',
          }}
        >
          <div
            className="p-3 space-y-3"
            style={{
              clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
              background: 'linear-gradient(180deg, #1a1b2b 0%, #0b0c15 100%)',
            }}
          >
            <div className="text-[11px] font-black text-amber-300 border-b border-amber-400/20 pb-1 game-title-stroke">
              تنظیمات صدا
            </div>

          {/* کنترل موزیک پس‌زمینه (BGM) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <button
                type="button"
                onClick={() => soundManager.toggleBgmMute()}
                className="flex items-center gap-1.5 font-bold text-neutral-200 hover:text-white cursor-pointer"
              >
                <GameIcon name={settings.bgmMuted ? 'sound_mute' : 'music'} className="h-3.5 w-3.5" />
                <span>موزیک (BGM)</span>
              </button>
              <span className="text-neutral-400 tabular-nums">
                {settings.bgmMuted ? 'قطع' : `${Math.round(settings.bgmVolume * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.bgmVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                soundManager.setBgmVolume(v);
                if (v > 0 && settings.bgmMuted) soundManager.setBgmMuted(false);
              }}
              className="w-full h-1.5 accent-violet-400 cursor-pointer"
            />
          </div>

          {/* کنترل افکت‌های صوتی (SFX) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <button
                type="button"
                onClick={() => soundManager.toggleSfxMute()}
                className="flex items-center gap-1.5 font-bold text-neutral-200 hover:text-white cursor-pointer"
              >
                <GameIcon name={settings.sfxMuted ? 'sound_mute' : 'sparkle'} className="h-3.5 w-3.5" />
                <span>افکت‌ها (SFX)</span>
              </button>
              <span className="text-neutral-400 tabular-nums">
                {settings.sfxMuted ? 'قطع' : `${Math.round(settings.sfxVolume * 100)}%`}
              </span>
            </div>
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
              className="w-full h-1.5 accent-amber-400 cursor-pointer"
            />
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
