import { useEffect, useState } from 'react';
import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { soundManager, type AudioSettings } from '../../utils/soundManager';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

interface SettingsModalProps {
  profile: UserProfileDTO;
  onClose: () => void;
}

const GAME_VERSION = 'v0.1.0';

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        soundManager.playSfx('ui_click');
        onChange(!checked);
      }}
      className="w-full flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-right hover:border-amber-400/35 transition-colors cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-[11px] font-black text-amber-50">{label}</div>
        {description && (
          <div className="text-[9.5px] text-slate-400 mt-0.5 leading-snug">{description}</div>
        )}
      </div>
      <span
        className={[
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150',
          checked
            ? 'border-emerald-300/70 bg-emerald-600/90'
            : 'border-white/20 bg-slate-800',
        ].join(' ')}
      >
        <span
          className={[
            'inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-150',
            checked ? '-translate-x-4' : '-translate-x-0.5',
          ].join(' ')}
        />
      </span>
    </button>
  );
}

export function SettingsModal({ profile, onClose }: SettingsModalProps) {
  const logout = useGameStore((s) => s.logout);
  const showToast = useGameStore((s) => s.showToast);

  const weatherParticlesEnabled = useSettingsStore((s) => s.weatherParticlesEnabled);
  const setWeatherParticlesEnabled = useSettingsStore((s) => s.setWeatherParticlesEnabled);
  const muteOpponentStickers = useSettingsStore((s) => s.muteOpponentStickers);
  const setMuteOpponentStickers = useSettingsStore((s) => s.setMuteOpponentStickers);

  const localMutedUserIds = useChatDrawerStore((s) => s.localMutedUserIds);
  const localMutedUserNames = useChatDrawerStore((s) => s.localMutedUserNames);
  const unmuteUserLocally = useChatDrawerStore((s) => s.unmuteUserLocally);

  const [audio, setAudio] = useState<AudioSettings>(() => soundManager.getSettings());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [copiedTag, setCopiedTag] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    return soundManager.subscribe(setAudio);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const allMuted = audio.bgmMuted && audio.sfxMuted;
  const fullTag = profile.playerTag ? `${profile.username}#${profile.playerTag}` : profile.username;

  const handleToggleFullscreen = async () => {
    soundManager.playSfx('ui_click');
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('امکان تغییر حالت تمام‌صفحه در این مرورگر وجود ندارد.', 'error');
    }
  };

  const handleCopyTag = async () => {
    soundManager.playSfx('ui_click');
    try {
      await navigator.clipboard.writeText(fullTag);
      setCopiedTag(true);
      showToast('نام و تگ کاربری کپی شد.', 'success');
      window.setTimeout(() => setCopiedTag(false), 1800);
    } catch {
      showToast(`نام کاربری: ${fullTag}`, 'info');
    }
  };

  const handleConfirmLogout = () => {
    soundManager.playSfx('ui_click');
    onClose();
    logout();
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="w-full max-w-[820px] max-h-[480px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* هدر مودال */}
        <div className="shrink-0 flex items-center justify-between pb-2.5 mb-3 border-b border-amber-500/25">
          <div className="flex items-center gap-2">
            <GameIcon name="settings" className="h-5 w-5" />
            <h2 className="text-sm font-black text-amber-100 game-title-stroke">
              تنظیمات بازی
            </h2>
          </div>
          <GameButton
            variant="crimson"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onClose();
            }}
          >
            <GameIcon name="close" className="h-3.5 w-3.5" />
            <span>بستن</span>
          </GameButton>
        </div>

        {/* چیدمان دو ستونه افقی بدون اسکرول اضافی */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-3">
          {/* ستون راست: صدا و گرافیک */}
          <div className="flex flex-col gap-3 min-h-0">
            {/* بخش ۱: صدا و موسیقی */}
            <section className="rounded-xl border border-amber-500/25 bg-[#141226]/90 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 border-b border-white/10 pb-1.5">
                <GameIcon name={allMuted ? 'sound_mute' : 'sound_on'} className="h-4 w-4" />
                <h3 className="text-xs font-black text-amber-200">صدا و موسیقی</h3>
              </div>

              <ToggleSwitch
                checked={allMuted}
                onChange={() => soundManager.toggleAllMute()}
                label="قطع کامل صدا (Mute)"
                description="خاموش کردن همزمان موسیقی و افکت‌های صوتی"
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <GameIcon name="music" className="h-3.5 w-3.5 text-amber-300" />
                    موسیقی پس‌زمینه (BGM)
                  </span>
                  <span className="game-num text-amber-300">
                    {audio.bgmMuted ? '۰٪' : `${Math.round(audio.bgmVolume * 100).toLocaleString('fa-IR')}٪`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.bgmMuted ? 0 : Math.round(audio.bgmVolume * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    if (val > 0 && audio.bgmMuted) soundManager.setBgmMuted(false);
                    soundManager.setBgmVolume(val);
                  }}
                  className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-800 accent-amber-400"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <GameIcon name="sound_mid" className="h-3.5 w-3.5 text-sky-300" />
                    افکت‌های صوتی (SFX)
                  </span>
                  <span className="game-num text-sky-300">
                    {audio.sfxMuted ? '۰٪' : `${Math.round(audio.sfxVolume * 100).toLocaleString('fa-IR')}٪`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.sfxMuted ? 0 : Math.round(audio.sfxVolume * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    if (val > 0 && audio.sfxMuted) soundManager.setSfxMuted(false);
                    soundManager.setSfxVolume(val);
                  }}
                  className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-800 accent-sky-400"
                />
              </div>
            </section>

            {/* بخش ۲: گرافیک و نمایش */}
            <section className="rounded-xl border border-emerald-500/25 bg-[#121725]/90 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 border-b border-white/10 pb-1.5">
                <GameIcon name="sparkle" className="h-4 w-4" />
                <h3 className="text-xs font-black text-emerald-200">گرافیک و نمایش</h3>
              </div>

              <ToggleSwitch
                checked={weatherParticlesEnabled}
                onChange={setWeatherParticlesEnabled}
                label="افکت‌های آب‌وهوا و ذرات آرنا"
                description="برای عملکرد روان‌تر در دستگاه‌های ضعیف‌تر غیرفعال کنید"
              />

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="w-full flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-right hover:border-emerald-400/40 transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-[11px] font-black text-amber-50">
                    حالت تمام‌صفحه (Fullscreen)
                  </div>
                  <div className="text-[9.5px] text-slate-400 mt-0.5">
                    {isFullscreen ? 'هم‌اکنون در حالت تمام‌صفحه هستید' : 'نمایش بازی در کل صفحه نمایش'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-black text-emerald-200">
                  <GameIcon name="fullscreen" className="h-3.5 w-3.5" />
                  <span>{isFullscreen ? 'خروج' : 'فعال‌سازی'}</span>
                </span>
              </button>
            </section>
          </div>

          {/* ستون چپ: چت و حریم خصوصی + حساب کاربری */}
          <div className="flex flex-col gap-3 min-h-0">
            {/* بخش ۳: چت و حریم خصوصی */}
            <section className="flex-1 min-h-0 flex flex-col rounded-xl border border-violet-500/25 bg-[#151229]/90 p-3 gap-2.5">
              <div className="shrink-0 flex items-center gap-1.5 border-b border-white/10 pb-1.5">
                <GameIcon name="chat" className="h-4 w-4" />
                <h3 className="text-xs font-black text-violet-200">چت و حریم خصوصی</h3>
              </div>

              <div className="shrink-0">
                <ToggleSwitch
                  checked={muteOpponentStickers}
                  onChange={setMuteOpponentStickers}
                  label="بی‌صدا کردن خودکار استیکرهای حریف"
                  description="استیکرها و شکلک‌های حریف در طول نبرد نمایش داده نشود"
                />
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-300">
                  <span>کاربران بی‌صداشده در چت جهانی</span>
                  <span className="game-num text-amber-300">
                    {localMutedUserIds.length.toLocaleString('fa-IR')} نفر
                  </span>
                </div>
                <div className="flex-1 min-h-[72px] max-h-[112px] overflow-y-auto game-scroll rounded-lg border border-white/10 bg-black/35 p-1.5 space-y-1">
                  {localMutedUserIds.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[10px] text-slate-400">
                      هیچ کاربری بی‌صدا نشده است.
                    </div>
                  ) : (
                    localMutedUserIds.map((userId) => (
                      <div
                        key={userId}
                        className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-[#1a1633]/80 px-2 py-1"
                      >
                        <span className="text-[10.5px] font-bold text-amber-50 whitespace-normal break-words">
                          {localMutedUserNames[userId] ?? `بازیکن (${userId.slice(0, 6)})`}
                        </span>
                        <GameButton
                          variant="emerald"
                          size="xs"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            unmuteUserLocally(userId);
                            showToast('کاربر از حالت بی‌صدا خارج شد.', 'success');
                          }}
                        >
                          رفع بی‌صدایی
                        </GameButton>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* بخش ۴: حساب کاربری */}
            <section className="shrink-0 rounded-xl border border-rose-500/25 bg-[#1b1224]/90 p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-1.5">
                  <GameIcon name="shield" className="h-4 w-4" />
                  <h3 className="text-xs font-black text-rose-200">حساب کاربری</h3>
                </div>
                <span dir="ltr" className="text-[10px] font-mono font-bold text-slate-400">
                  نسخه {GAME_VERSION}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[9.5px] text-slate-400">نام کاربری و تگ</div>
                  <div dir="ltr" className="text-xs font-mono font-black text-amber-200 break-all">
                    {fullTag}
                  </div>
                </div>
                <GameButton
                  variant={copiedTag ? 'emerald' : 'stone'}
                  size="xs"
                  onClick={() => void handleCopyTag()}
                >
                  <GameIcon name={copiedTag ? 'check' : 'card'} className="h-3.5 w-3.5" />
                  <span>{copiedTag ? 'کپی شد' : 'کپی'}</span>
                </GameButton>
              </div>

              {!confirmLogout ? (
                <GameButton
                  variant="crimson"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setConfirmLogout(true);
                  }}
                >
                  <GameIcon name="logout" className="h-4 w-4" />
                  <span>خروج از حساب کاربری</span>
                </GameButton>
              ) : (
                <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 p-2 space-y-2">
                  <div className="text-[10.5px] font-bold text-rose-100 text-center">
                    آیا از خروج از حساب کاربری اطمینان دارید؟
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <GameButton
                      variant="crimson"
                      size="xs"
                      fullWidth
                      onClick={handleConfirmLogout}
                    >
                      بله، خروج
                    </GameButton>
                    <GameButton
                      variant="stone"
                      size="xs"
                      fullWidth
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        setConfirmLogout(false);
                      }}
                    >
                      انصراف
                    </GameButton>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </GamePanel>
    </div>
  );
}
