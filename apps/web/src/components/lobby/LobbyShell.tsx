import { useEffect, useState } from 'react';
import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useGameStore } from '../../store/gameStore';
import { useRetentionStore } from '../../store/retentionStore';
import { useShopStore } from '../../store/shopStore';
import { getBackgroundUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { SoundToggleButton } from '../common/SoundToggleButton';
import { AvatarFrame, GameButton, GameIcon, GamePanel, LeagueBadge, ResourceIcon, ResourcePill } from '../game-ui';
import { AdWatchModal } from './AdWatchModal';
import { BattlePassModal } from './BattlePassModal';
import { BattleTab } from './BattleTab';
import { ChestRewardModal } from './ChestRewardModal';
import { HeroesTab } from './HeroesTab';
import { LeagueLeaderboardModal } from './LeagueLeaderboardModal';
import { PveTowerModal } from './PveTowerModal';
import { QuestsModal } from './QuestsModal';
import { ShopTab } from './ShopTab';

interface LobbyShellProps {
  profile: UserProfileDTO;
  connected: boolean;
  onFindMatch: () => void;
  onCancelFind: () => void;
  onStartPractice: () => void;
  onStartPve: (stage: number) => void;
  onOpenDevAudio?: () => void;
}

export function LobbyShell({
  profile,
  connected,
  onFindMatch,
  onCancelFind,
  onStartPractice,
  onStartPve,
  onOpenDevAudio,
}: LobbyShellProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const [pveModalOpen, setPveModalOpen] = useState(false);
  const logout = useGameStore((s) => s.logout);
  const chestRewardModal = useGameStore((s) => s.chestRewardModal);
  const closeChestRewardModal = useGameStore((s) => s.closeChestRewardModal);
  const toast = useGameStore((s) => s.toast);
  const retentionModal = useRetentionStore((s) => s.activeModal);
  const setRetentionModal = useRetentionStore((s) => s.setActiveModal);
  const badges = useRetentionStore((s) => s.badges);
  const refreshBadges = useRetentionStore((s) => s.refreshBadges);
  const activeAdWatch = useShopStore((s) => s.activeAdWatch);
  const adStatus = useShopStore((s) => s.adStatus);
  const adBusy = useShopStore((s) => s.isBusy);
  const refreshAdStatus = useShopStore((s) => s.refreshAdStatus);
  const completeActiveAd = useShopStore((s) => s.completeActiveAd);
  const cancelActiveAd = useShopStore((s) => s.cancelActiveAd);

  useEffect(() => {
    void refreshBadges();
    void refreshAdStatus();
  }, [profile.id, profile.trophies, profile.totalMatchesPlayed, refreshBadges, refreshAdStatus]);

  const upgradableCount = profile.characters.filter((c) => c.canUpgrade).length;

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent select-none">
      {/* پس‌زمینه زنده تمام‌کادر 16:9 لابی */}
      <SmartImage
        src={getBackgroundUrl('lobby_bg')}
        alt="پس‌زمینه لابی"
        className="absolute inset-0 w-full h-full object-cover object-center z-0 pointer-events-none"
        fallback={
          <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.28),_rgba(15,23,42,0.58)_52%,_rgba(5,5,10,1)_100%)] pointer-events-none" />
        }
        overlay={
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, transparent 38%, rgba(5, 6, 14, 0.45) 100%)',
            }}
          />
        }
      />

      {/* نوار بالای شناور و حجاری‌شده روی صحنه باز (بدون نوار سایتی) */}
      <header className="absolute top-0 inset-x-0 px-4 pt-2.5 flex items-start justify-between gap-3 z-30 pointer-events-none">
        {/* پلاک شناور پروفایل و کاپ */}
        <div className="flex items-center pointer-events-auto">
          <div className="relative z-20 -ml-3 shrink-0">
            <AvatarFrame frameId={profile.equippedFrameId} sizeClass="h-12 w-12">
              <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                <GameIcon name="crown" className="h-6 w-6" />
              </div>
            </AvatarFrame>
            <span
              className={[
                'absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#07070d] z-20',
                connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse',
              ].join(' ')}
              title={connected ? 'متصل به سرور' : 'در حال اتصال...'}
            />
          </div>

          <div
            className="p-[2px]"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 100%, 0 100%)',
              background: 'linear-gradient(180deg, #e5c37e 0%, #8f6729 60%, #3a260b 100%)',
              filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.9))',
            }}
          >
            <div
              className="pr-5 pl-5 py-1 min-w-[162px]"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 100%, 0 100%)',
                background: 'linear-gradient(180deg, #1f1b2d 0%, #100f1b 60%, #08080f 100%)',
              }}
            >
              <div className="flex items-center gap-1.5">
                <div className="text-xs font-black text-amber-50 truncate max-w-[120px] game-title-stroke">
                  {profile.username}
                </div>
                <LeagueBadge trophies={profile.trophies} compact />
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <ResourceIcon kind="trophies" className="h-4 w-4" />
                <span className="text-[11px] game-num text-amber-300 leading-none">
                  {profile.trophies.toLocaleString('fa-IR')}
                </span>
                <span className="text-[9px] font-bold text-amber-100/70">کاپ</span>
              </div>
            </div>
          </div>
        </div>

        {/* کپسول‌های منابع، صدا و خروج */}
        <div className="flex items-center gap-2 pointer-events-auto pt-1">
          <ResourcePill
            kind="gold"
            value={profile.gold}
            showPlus
            onClick={() => {
              soundManager.playSfx('ui_click');
              setActiveTab('shop');
            }}
          />
          <ResourcePill
            kind="crystals"
            value={profile.crystals}
            showPlus
            onClick={() => {
              soundManager.playSfx('ui_click');
              setActiveTab('shop');
            }}
          />
          <SoundToggleButton align="end" />
          {import.meta.env.DEV && onOpenDevAudio && (
            <GameButton variant="arcane" size="xs" onClick={onOpenDevAudio} title="تست صدا">
              <GameIcon name="headphones" className="h-3.5 w-3.5" />
            </GameButton>
          )}
          <GameButton
            variant="stone"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              logout();
            }}
            title="خروج از حساب"
          >
            خروج
          </GameButton>
        </div>
      </header>

      {/* نوار ۳ دکمه آیکونی نگه‌داشت (مأموریت‌ها، گذرنامه فصل، لیگ و رده‌بندی) سمت چپ بالا */}
      <div className="absolute top-[62px] left-4 z-20 flex flex-col gap-2 pointer-events-auto">
        <GameButton
          variant="arcane"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setRetentionModal('quests');
          }}
          className="relative min-w-[108px] justify-start"
        >
          <GameIcon name="scroll" className="h-4 w-4" />
          <span>مأموریت‌ها</span>
          {badges.questsClaimable > 0 && (
            <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-rose-500 border-2 border-[#07070d] shadow animate-pulse" />
          )}
        </GameButton>

        <GameButton
          variant="gold"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setRetentionModal('battle_pass');
          }}
          className="relative min-w-[108px] justify-start"
        >
          <GameIcon name="crown" className="h-4 w-4" />
          <span>گذرنامه فصل</span>
          {badges.battlePassClaimable > 0 && (
            <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-rose-500 border-2 border-[#07070d] shadow animate-pulse" />
          )}
        </GameButton>

        <GameButton
          variant="emerald"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setRetentionModal('leagues');
          }}
          className="relative min-w-[108px] justify-start"
        >
          <GameIcon name="trophy" className="h-4 w-4" />
          <span>لیگ و رده‌بندی</span>
          {badges.leaguesClaimable > 0 && (
            <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-rose-500 border-2 border-[#07070d] shadow animate-pulse" />
          )}
        </GameButton>
      </div>

      {/* صحنه اصلی باز (همیشه پشت مودال‌ها زنده است) */}
      <div className="relative z-10 h-full w-full overflow-hidden">
        <BattleTab
          profile={profile}
          connected={connected}
          upgradableCount={upgradableCount}
          onFindMatch={onFindMatch}
          onCancelFind={onCancelFind}
          onStartPractice={onStartPractice}
          onOpenPveModal={() => setPveModalOpen(true)}
          onOpenTab={(tab) => setActiveTab(tab)}
        />
      </div>

      {/* پنجره مودال/تخته‌سنگ حجاری‌شده برای قهرمانان */}
      {activeTab === 'heroes' && (
        <div
          className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveTab('battle')}
        >
          <GamePanel
            variant="obsidian"
            chamfer="lg"
            className="w-full h-full max-w-[1040px] max-h-[540px] flex flex-col"
            contentClassName="flex flex-col h-full min-h-0 p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-amber-500/25">
              <div className="flex items-center gap-2">
                <GameIcon name="shield" className="h-5 w-5" />
                <h2 className="text-sm font-black text-amber-200 game-title-stroke">
                  تالار قهرمانان و چیدمان تیم
                </h2>
              </div>
              <GameButton
                variant="crimson"
                size="xs"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setActiveTab('battle');
                }}
              >
                بستن ✕
              </GameButton>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <HeroesTab profile={profile} />
            </div>
          </GamePanel>
        </div>
      )}

      {/* پنجره مودال/تخته‌سنگ حجاری‌شده برای فروشگاه */}
      {activeTab === 'shop' && (
        <div
          className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveTab('battle')}
        >
          <GamePanel
            variant="gold"
            chamfer="lg"
            className="w-full h-full max-w-[980px] max-h-[530px] flex flex-col"
            contentClassName="flex flex-col h-full min-h-0 p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-amber-400/30">
              <div className="flex items-center gap-2">
                <GameIcon name="cart" className="h-5 w-5" />
                <h2 className="text-sm font-black text-amber-200 game-title-stroke">
                  بازار سلطنتی و صندوقچه‌های فوری
                </h2>
              </div>
              <GameButton
                variant="crimson"
                size="xs"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setActiveTab('battle');
                }}
              >
                بستن ✕
              </GameButton>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <ShopTab profile={profile} />
            </div>
          </GamePanel>
        </div>
      )}

      {/* اعلان Toast */}
      {toast && (
        <div
          className="absolute top-[64px] left-1/2 -translate-x-1/2 z-[70] px-4 py-1.5 text-xs font-black pointer-events-none game-title-stroke"
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%)',
            background:
              toast.kind === 'error'
                ? 'linear-gradient(180deg, #9f1239, #4c0519)'
                : toast.kind === 'success'
                  ? 'linear-gradient(180deg, #047857, #022c22)'
                  : 'linear-gradient(180deg, #5b21b6, #2e1065)',
            filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.9))',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* پنجره انتخاب مراحل برج چالش (PvE) — خارج از کانتینر z-10 برای جلوگیری از تداخل دکمه‌های کناری */}
      {pveModalOpen && (
        <PveTowerModal
          maxStageUnlocked={profile.pveMaxStageUnlocked ?? 1}
          connected={connected}
          onStartStage={onStartPve}
          onClose={() => setPveModalOpen(false)}
        />
      )}

      {/* مودال‌های سیستم نگه‌داشت بازیکن (فاز ۲) */}
      {retentionModal === 'quests' && (
        <QuestsModal onClose={() => setRetentionModal(null)} />
      )}
      {retentionModal === 'battle_pass' && (
        <BattlePassModal onClose={() => setRetentionModal(null)} />
      )}
      {retentionModal === 'leagues' && (
        <LeagueLeaderboardModal onClose={() => setRetentionModal(null)} />
      )}

      {/* مودال شبیه‌ساز پخش تبلیغ جایزه‌دار */}
      {activeAdWatch && (
        <AdWatchModal
          durationSec={activeAdWatch.durationSec}
          titleFa={
            activeAdWatch.placement === 'reduce_chest_time'
              ? 'کاهش زمان صندوقچه با تبلیغ'
              : 'سکه رایگان با تبلیغ'
          }
          rewardLabelFa={
            activeAdWatch.placement === 'reduce_chest_time'
              ? `${Math.round((adStatus?.chestTimeReduceSec ?? 3600) / 60)} دقیقه کاهش زمان`
              : `+${(adStatus?.freeGoldReward ?? 120).toLocaleString('fa-IR')} سکه`
          }
          isBusy={adBusy}
          onComplete={() => void completeActiveAd()}
          onCancel={cancelActiveAd}
        />
      )}

      {/* مودال دریافت صندوقچه */}
      {chestRewardModal && (
        <ChestRewardModal
          reward={chestRewardModal}
          onClose={closeChestRewardModal}
        />
      )}
    </div>
  );
}
