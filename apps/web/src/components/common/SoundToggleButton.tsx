import { useEffect, useRef, useState } from 'react';
import { formatFaNumber } from '../../utils/format';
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
    <div ref={wrapperRef} className="relative flex items-center h-[30px] select-none">
      <div
        className="flex items-center h-full p-[1px] pb-[2px] transition-transform duration-100 hover:brightness-110 active:translate-y-[1px]"
        style={{
          clipPath: 'polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px)',
          backgroundColor: '#38445C',
        }}
      >
        <div
          className="flex items-center h-full overflow-hidden"
          style={{
            clipPath: 'polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px), 0 3px)',
            background: 'linear-gradient(180deg, #181E2B 0%, #11151E 100%)',
          }}
        >
          <button
            type="button"
            onClick={() => soundManager.toggleAllMute()}
            title={allMuted ? 'روشن کردن صدا' : 'قطع صدا'}
            aria-label={allMuted ? 'روشن کردن صدا' : 'قطع صدا'}
            className={[
              'h-full px-2 flex items-center justify-center text-xs transition cursor-pointer hover:bg-white/10 active:scale-95',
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
            className="h-full px-1.5 flex items-center justify-center text-[#E6A83A]/85 hover:text-[#FDE68A] hover:bg-white/10 border-r border-[#38445C] transition cursor-pointer"
          >
            <GameIcon name="caret_left" className="h-2.5 w-2.5 -rotate-90 text-current" />
          </button>
        </div>
      </div>

      {open && (
        <div
          dir="rtl"
          className={[
            'absolute top-9 z-[80] w-52 bg-[#0D111A] border border-[#38445C] p-3 space-y-3',
            align === 'end' ? 'right-0' : 'left-0',
          ].join(' ')}
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
            boxShadow: '0 14px 28px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
          }}
        >
            <div className="text-[11px] font-bold text-[#E6A83A] border-b border-[#262F42] pb-1.5">
              تنظیمات صدا
            </div>

          {/* کنترل موزیک پس‌زمینه (BGM) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <button
                type="button"
                onClick={() => soundManager.toggleBgmMute()}
                className="flex items-center gap-1.5 font-bold text-[#F1EFEA] hover:text-[#FDE68A] cursor-pointer"
              >
                <GameIcon name={settings.bgmMuted ? 'sound_mute' : 'music'} className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>موزیک پس‌زمینه</span>
              </button>
              <span className="text-[#96A0B5] tabular-nums game-num">
                {settings.bgmMuted ? 'قطع' : `${formatFaNumber(Math.round(settings.bgmVolume * 100))}٪`}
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
              className="w-full h-1.5 accent-[#38BDF8] cursor-pointer"
            />
          </div>

          {/* کنترل افکت‌های صوتی (SFX) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <button
                type="button"
                onClick={() => soundManager.toggleSfxMute()}
                className="flex items-center gap-1.5 font-bold text-[#F1EFEA] hover:text-[#FDE68A] cursor-pointer"
              >
                <GameIcon name={settings.sfxMuted ? 'sound_mute' : 'sparkle'} className="h-3.5 w-3.5 text-[#E6A83A]" />
                <span>افکت‌های صوتی</span>
              </button>
              <span className="text-[#96A0B5] tabular-nums game-num">
                {settings.sfxMuted ? 'قطع' : `${formatFaNumber(Math.round(settings.sfxVolume * 100))}٪`}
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
              className="w-full h-1.5 accent-[#E6A83A] cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
