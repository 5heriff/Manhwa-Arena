import { useEffect, useState } from 'react';
import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { formatFaNumber } from '../../utils/format';
import { soundManager, type AudioSettings } from '../../utils/soundManager';
import { GameButton, GameIcon } from '../game-ui';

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
      className="w-full flex items-center justify-between gap-3 border border-[#262F42] bg-[#090B10] px-3 py-2 text-right hover:border-[#38445C] transition-colors cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-[11px] font-bold text-[#F1EFEA]">{label}</div>
        {description && (
          <div className="text-[9.5px] text-[#96A0B5] mt-0.5 leading-snug">{description}</div>
        )}
      </div>
      <span
        className={[
          'relative inline-flex h-5 w-9 shrink-0 items-center border transition-colors duration-150',
          checked
            ? 'border-[#10B981] bg-[#065F46]'
            : 'border-[#38445C] bg-[#181E2B]',
        ].join(' ')}
      >
        <span
          className={[
            'inline-block h-3.5 w-3.5 transition-transform duration-150',
            checked ? '-translate-x-4 bg-[#ECFDF5]' : '-translate-x-0.5 bg-[#96A0B5]',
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundManager.playSfx('ui_click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
      className="ui-backdrop-in absolute inset-0 z-[60] bg-[#090B10]/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="ui-modal-pop w-full max-w-[820px] max-h-[480px] flex flex-col bg-[#0D111A] border border-[#38445C] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* هدر مودال */}
        <div className="shrink-0 relative flex items-center justify-between px-4 h-[48px] border-b border-[#262F42] bg-[#11151E]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 h-[2px] w-[160px] bg-[#E6A83A]"
          />
          <div className="flex items-center gap-2">
            <GameIcon name="settings" className="h-5 w-5 text-[#E6A83A]" />
            <h2 className="font-display text-xl text-[#F1EFEA] leading-none pt-0.5">
              تنظیمات بازی
            </h2>
          </div>
          <GameButton
            variant="stone"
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

        {/* چیدمان دو ستونه افقی */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 p-3.5">
          {/* ستون راست: صدا و گرافیک */}
          <div className="flex flex-col gap-3 min-h-0">
            {/* بخش ۱: صدا و موسیقی */}
            <section className="border border-[#262F42] bg-[#11151E] p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 border-b border-[#262F42] pb-1.5">
                <GameIcon name={allMuted ? 'sound_mute' : 'sound_on'} className="h-4 w-4 text-[#E6A83A]" />
                <h3 className="text-xs font-bold text-[#F1EFEA]">صدا و موسیقی</h3>
              </div>

              <ToggleSwitch
                checked={allMuted}
                onChange={() => soundManager.toggleAllMute()}
                label="قطع کامل صدا"
                description="خاموش کردن همزمان موسیقی و افکت‌های صوتی"
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#F1EFEA] flex items-center gap-1.5">
                    <GameIcon name="music" className="h-3.5 w-3.5 text-[#E6A83A]" />
                    موسیقی پس‌زمینه
                  </span>
                  <span className="game-num text-[#E6A83A]">
                    {audio.bgmMuted ? '۰٪' : `${formatFaNumber(Math.round(audio.bgmVolume * 100))}٪`}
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
                  className="w-full h-1.5 appearance-none cursor-pointer bg-[#181E2B] accent-[#E6A83A]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#F1EFEA] flex items-center gap-1.5">
                    <GameIcon name="sound_mid" className="h-3.5 w-3.5 text-[#38BDF8]" />
                    افکت‌های صوتی
                  </span>
                  <span className="game-num text-[#38BDF8]">
                    {audio.sfxMuted ? '۰٪' : `${formatFaNumber(Math.round(audio.sfxVolume * 100))}٪`}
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
                  className="w-full h-1.5 appearance-none cursor-pointer bg-[#181E2B] accent-[#38BDF8]"
                />
              </div>
            </section>

            {/* بخش ۲: گرافیک و نمایش */}
            <section className="border border-[#262F42] bg-[#11151E] p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 border-b border-[#262F42] pb-1.5">
                <GameIcon name="sparkle" className="h-4 w-4 text-[#10B981]" />
                <h3 className="text-xs font-bold text-[#F1EFEA]">گرافیک و نمایش</h3>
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
                className="w-full flex items-center justify-between gap-3 border border-[#262F42] bg-[#090B10] px-3 py-2 text-right hover:border-[#38445C] transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-[11px] font-bold text-[#F1EFEA]">
                    حالت تمام‌صفحه
                  </div>
                  <div className="text-[9.5px] text-[#96A0B5] mt-0.5">
                    {isFullscreen ? 'هم‌اکنون در حالت تمام‌صفحه هستید' : 'نمایش بازی در کل صفحه‌نمایش'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 border border-[#10B981]/45 bg-[#065F46]/35 px-2 py-1 text-[10px] font-bold text-[#10B981]">
                  <GameIcon name="fullscreen" className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>{isFullscreen ? 'خروج' : 'فعال‌سازی'}</span>
                </span>
              </button>
            </section>
          </div>

          {/* ستون چپ: چت و حریم خصوصی + حساب کاربری */}
          <div className="flex flex-col gap-3 min-h-0">
            {/* بخش ۳: چت و حریم خصوصی */}
            <section className="flex-1 min-h-0 flex flex-col border border-[#262F42] bg-[#11151E] p-3 gap-2.5">
              <div className="shrink-0 flex items-center gap-1.5 border-b border-[#262F42] pb-1.5">
                <GameIcon name="chat" className="h-4 w-4 text-[#38BDF8]" />
                <h3 className="text-xs font-bold text-[#F1EFEA]">چت و حریم خصوصی</h3>
              </div>

              <div className="shrink-0">
                <ToggleSwitch
                  checked={muteOpponentStickers}
                  onChange={setMuteOpponentStickers}
                  label="بی‌صدا کردن استیکرهای حریف"
                  description="استیکرها و شکلک‌های حریف در طول نبرد نمایش داده نشود"
                />
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10.5px] font-bold text-[#96A0B5]">
                  <span>کاربران بی‌صداشده در چت جهانی</span>
                  <span className="game-num text-[#E6A83A]">
                    {formatFaNumber(localMutedUserIds.length)} نفر
                  </span>
                </div>
                <div className="flex-1 min-h-[72px] max-h-[112px] overflow-y-auto game-scroll border border-[#262F42] bg-[#090B10] p-1.5 space-y-1">
                  {localMutedUserIds.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[10px] text-[#647087]">
                      هیچ کاربری بی‌صدا نشده است.
                    </div>
                  ) : (
                    localMutedUserIds.map((userId) => (
                      <div
                        key={userId}
                        className="flex items-center justify-between gap-2 border border-[#262F42] bg-[#11151E] px-2 py-1"
                      >
                        <span className="text-[10.5px] font-bold text-[#F1EFEA] whitespace-normal break-words">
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
            <section className="shrink-0 border border-[#262F42] border-r-2 border-r-[#E11D48] bg-[#11151E] p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#262F42] pb-1.5">
                <div className="flex items-center gap-1.5">
                  <GameIcon name="shield" className="h-4 w-4 text-[#E11D48]" />
                  <h3 className="text-xs font-bold text-[#F1EFEA]">حساب کاربری</h3>
                </div>
                <span dir="ltr" className="text-[10px] latin-code font-bold text-[#647087]">
                  {GAME_VERSION}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border border-[#262F42] bg-[#090B10] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[9.5px] text-[#96A0B5]">نام کاربری و تگ</div>
                  <div dir="ltr" className="text-xs latin-code font-bold text-[#FDE68A] break-all">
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
                <div className="border border-[#E11D48]/55 bg-[#260D15] p-2 space-y-2">
                  <div className="text-[10.5px] font-bold text-[#FFE4E6] text-center">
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
      </div>
    </div>
  );
}
