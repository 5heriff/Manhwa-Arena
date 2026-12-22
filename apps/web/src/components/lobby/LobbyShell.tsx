import { useEffect, useState } from 'react';
import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useAdminStore } from '../../store/adminStore';
import { useClanInspectStore } from '../../store/clanInspectStore';
import { useDmStore } from '../../store/dmStore';
import { useGameStore } from '../../store/gameStore';
import { useFriendStore } from '../../store/friendStore';
import { openPlayerProfile, useProfileInspectStore } from '../../store/profileInspectStore';
import { useRetentionStore } from '../../store/retentionStore';
import { useShopStore } from '../../store/shopStore';
import { getBackgroundUrl, getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { ArenaThemeOverlay, AvatarFrame, ClanBadge, CountdownText, GameButton, GameIcon, GamePanel, LeagueBadge, ResourceIcon, ResourcePill } from '../game-ui';
import { api } from '../../lib/api';
import { AdminPanelModal } from './AdminPanelModal';
import { AdWatchModal } from './AdWatchModal';
import { BattlePassModal } from './BattlePassModal';
import { BattleTab } from './BattleTab';
import { ChatDrawer } from './ChatDrawer';
import { ChestRewardModal } from './ChestRewardModal';
import { ClanProfileModal } from './ClanProfileModal';
import { ClanTab } from './ClanTab';
import { FriendsModal } from './FriendsModal';
import { HeroesTab } from './HeroesTab';
import { LeagueLeaderboardModal } from './LeagueLeaderboardModal';
import { PlayerProfileModal } from './PlayerProfileModal';
import { PveTowerModal } from './PveTowerModal';
import { QuestsModal } from './QuestsModal';
import { SettingsModal } from './SettingsModal';
import { ShopTab } from './ShopTab';
import { TournamentModal } from './TournamentModal';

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
}: LobbyShellProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const [pveModalOpen, setPveModalOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [tournamentModalOpen, setTournamentModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [giftsModalOpen, setGiftsModalOpen] = useState(false);
  const [claimingGiftId, setClaimingGiftId] = useState<string | null>(null);
  const globalAnnouncement = useAdminStore((s) => s.globalAnnouncement);
  const announcementDismissed = useAdminStore((s) => s.announcementDismissed);
  const dismissAnnouncement = useAdminStore((s) => s.dismissAnnouncement);
  const fetchPublicStatus = useAdminStore((s) => s.fetchPublicStatus);
  const maintenanceScheduledAt = useAdminStore((s) => s.maintenanceScheduledAt);
  const maintenanceMessageFa = useAdminStore((s) => s.maintenanceMessageFa);
  const battlePassXpMultiplier = useAdminStore((s) => s.battlePassXpMultiplier);
  const pvpWinGoldMultiplier = useAdminStore((s) => s.pvpWinGoldMultiplier);
  const activeWarning = useAdminStore((s) => s.activeWarning);
  const setActiveWarning = useAdminStore((s) => s.setActiveWarning);
  const pendingGifts = useAdminStore((s) => s.pendingGifts);
  const fetchPendingGifts = useAdminStore((s) => s.fetchPendingGifts);
  const removeClaimedGift = useAdminStore((s) => s.removeClaimedGift);
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);
  const refreshProfile = useGameStore((s) => s.refreshProfile);
  const friendIncomingCount = useFriendStore((s) => s.incomingCount);
  const fetchFriends = useFriendStore((s) => s.fetchFriends);
  const fetchDmConversations = useDmStore((s) => s.fetchConversations);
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
  const profileInspectVisible = useProfileInspectStore(
    (s) => s.isOpen && Boolean(s.targetIdentifier || s.profile || s.isLoading || s.error),
  );
  const closePlayerProfile = useProfileInspectStore((s) => s.closePlayerProfile);
  const clanInspectVisible = useClanInspectStore(
    (s) => s.isOpen && Boolean(s.clanId || s.profile || s.isLoading || s.error),
  );
  const closeClanProfile = useClanInspectStore((s) => s.closeClanProfile);

  const isLobbyBackgroundObscured =
    activeTab !== 'battle' ||
    pveModalOpen ||
    friendsModalOpen ||
    tournamentModalOpen ||
    adminModalOpen ||
    settingsModalOpen ||
    Boolean(activeWarning) ||
    (giftsModalOpen && pendingGifts.length > 0) ||
    retentionModal !== null ||
    Boolean(activeAdWatch) ||
    Boolean(chestRewardModal) ||
    profileInspectVisible ||
    clanInspectVisible;

  useEffect(() => {
    return () => {
      closePlayerProfile();
      closeClanProfile();
    };
  }, [profile.id, activeTab, closePlayerProfile, closeClanProfile]);

  useEffect(() => {
    void refreshBadges();
    void refreshAdStatus();
    void fetchFriends();
    void fetchDmConversations();
    void fetchPublicStatus();
    void fetchPendingGifts();
  }, [
    profile.id,
    profile.trophies,
    profile.totalMatchesPlayed,
    refreshBadges,
    refreshAdStatus,
    fetchFriends,
    fetchDmConversations,
    fetchPublicStatus,
    fetchPendingGifts,
  ]);

  const upgradableCount = profile.characters.filter((c) => c.canUpgrade).length;
  const fallbackHeroId =
    profile.avatarHeroId ??
    profile.deck?.[0] ??
    profile.characters?.[0]?.characterId ??
    null;
  const hasTopMaintenanceBanner = Boolean(maintenanceScheduledAt);
  const hasTopAnnouncementBanner = Boolean(globalAnnouncement && !announcementDismissed);
  const topBannerCount =
    (hasTopMaintenanceBanner ? 1 : 0) + (hasTopAnnouncementBanner ? 1 : 0);
  const headerTopClass =
    topBannerCount === 2 ? 'top-14 pt-0.5' : topBannerCount === 1 ? 'top-7 pt-1' : 'top-0 pt-2.5';
  const leftRailTopClass =
    topBannerCount === 2 ? 'top-[116px]' : topBannerCount === 1 ? 'top-[88px]' : 'top-[62px]';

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

      {/* لایه نورپردازی و ذرات تم محیطی انتخابی بازیکن */}
      <ArenaThemeOverlay themeId={profile.arenaThemeId} paused={isLobbyBackgroundObscured} />

      {/* کانتینر ستونی واحد برای بنرهای بالای صفحه (تعمیرات و اعلان سراسری بدون هم‌پوشانی) */}
      {topBannerCount > 0 && (
        <div className="absolute top-0 inset-x-0 z-40 px-4 pt-1 flex flex-col items-center gap-1 pointer-events-none">
          {hasTopMaintenanceBanner && maintenanceScheduledAt && (
            <div className="pointer-events-auto max-w-[780px] w-full flex items-center justify-between gap-2 rounded-md border border-rose-500/60 bg-[#2a0c16] px-3 py-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <GameIcon name="shield" className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <span className="text-[11px] font-bold text-rose-100 truncate">
                  {maintenanceMessageFa || 'سرور به‌زودی برای تعمیرات متوقف می‌شود.'}
                </span>
              </div>
              <CountdownText
                targetIso={maintenanceScheduledAt}
                className="shrink-0 text-[11px] font-black text-amber-200 game-num"
                onComplete={() => void fetchPublicStatus()}
              />
            </div>
          )}

          {hasTopAnnouncementBanner && globalAnnouncement && (
            <div className="pointer-events-auto max-w-[780px] w-full flex items-center justify-between gap-2 rounded-md border border-amber-400/50 bg-[#1a1033]/95 px-3 py-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <GameIcon name="sparkle" className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[11px] font-bold text-amber-100 truncate">
                  {globalAnnouncement}
                </span>
              </div>
              <button
                type="button"
                onClick={dismissAnnouncement}
                className="text-amber-300 hover:text-amber-100 p-0.5 shrink-0"
                title="بستن اعلان"
              >
                <GameIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* نوار بالای شناور و حجاری‌شده روی صحنه باز (بدون نوار سایتی) */}
      <header
        className={[
          'absolute inset-x-0 px-4 flex items-start justify-between gap-3 z-30 pointer-events-none',
          headerTopClass,
        ].join(' ')}
      >
        {/* پلاک شناور پروفایل و کاپ (کلیک‌پذیر برای مشاهده و ویرایش پروفایل) */}
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            if (profile?.id) openPlayerProfile(profile.id);
          }}
          className="flex items-center pointer-events-auto cursor-pointer group text-right focus:outline-none"
          title="مشاهده و ویرایش پروفایل"
        >
          <div className="relative z-20 -ml-3 shrink-0 transition-transform group-hover:scale-105">
            <AvatarFrame
              frameId={profile.equippedFrameId}
              collectorAvatarId={profile.collectorAvatarId}
              sizeClass="h-12 w-12"
            >
              {fallbackHeroId ? (
                <SmartImage
                  key={fallbackHeroId}
                  src={getCharacterPortraitUrl(fallbackHeroId)}
                  alt={profile.username}
                  className="h-full w-full object-cover object-top"
                  fallback={
                    <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                      <GameIcon name="crown" className="h-6 w-6" />
                    </div>
                  }
                />
              ) : (
                <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                  <GameIcon name="crown" className="h-6 w-6" />
                </div>
              )}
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
            className="p-[2px] transition-transform group-hover:brightness-110"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 100%, 0 100%)',
              background: 'linear-gradient(180deg, #e5c37e 0%, #8f6729 60%, #3a260b 100%)',
              filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.45))',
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
                <div className="text-xs font-black text-amber-50 truncate max-w-[120px] game-title-stroke group-hover:text-amber-200 transition-colors">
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
                {profile.playerTag && (
                  <span className="mr-auto text-[9px] latin-code font-bold text-amber-200/70">
                    #{profile.playerTag}
                  </span>
                )}
              </div>
            </div>
          </div>
        </button>

        {/* کپسول‌های منابع و دکمه تنظیمات */}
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
          {profile.isAdmin && (
            <GameButton
              variant="gold"
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                setAdminModalOpen(true);
              }}
              title="پنل مدیریت زنده"
            >
              <GameIcon name="crown" className="h-3.5 w-3.5" />
              <span>مدیریت</span>
            </GameButton>
          )}
          <GameButton
            variant="stone"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setSettingsModalOpen(true);
            }}
            title="تنظیمات بازی"
          >
            <GameIcon name="settings" className="h-3.5 w-3.5" />
            <span>تنظیمات</span>
          </GameButton>
        </div>
      </header>

      {/* نوار دکمه‌های آیکونی نگه‌داشت (مأموریت‌ها، گذرنامه فصل، لیگ، دوستان، تورنمنت و رویدادها/هدایا) سمت چپ بالا */}
      <div className={`absolute left-4 z-20 flex flex-col gap-2 pointer-events-auto ${leftRailTopClass}`}>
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

        <GameButton
          variant="stone"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setFriendsModalOpen(true);
          }}
          className="relative min-w-[108px] justify-start"
        >
          <GameIcon name="users" className="h-4 w-4" />
          <span>دوستان</span>
          {friendIncomingCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 border-2 border-[#07070d] shadow text-[9px] font-black text-white flex items-center justify-center leading-none">
              {friendIncomingCount.toLocaleString('fa-IR')}
            </span>
          )}
        </GameButton>

        <GameButton
          variant="gold"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setTournamentModalOpen(true);
          }}
          className="relative min-w-[108px] justify-start"
        >
          <GameIcon name="trophy" className="h-4 w-4" />
          <span>تورنمنت</span>
          <span
            className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 border border-[#07070d] animate-pulse"
            title="تورنمنت هفتگی فعال است"
          />
        </GameButton>

        {pendingGifts.length > 0 && (
          <GameButton
            variant="gold"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setGiftsModalOpen(true);
            }}
            className="relative min-w-[108px] justify-start"
          >
            <GameIcon name="gift" className="h-4 w-4 text-amber-300" />
            <span>هدیه ({pendingGifts.length.toLocaleString('fa-IR')})</span>
          </GameButton>
        )}

        {battlePassXpMultiplier > 1 && (
          <div className="min-w-[108px] rounded-md border border-purple-400/60 bg-[#1a1033] px-2 py-0.5 text-[10px] font-bold text-purple-200 text-center">
            {battlePassXpMultiplier.toLocaleString('fa-IR')}× اکس‌پی گذرنامه
          </div>
        )}

        {pvpWinGoldMultiplier > 1 && (
          <div className="min-w-[108px] rounded-md border border-amber-400/60 bg-[#23190a] px-2 py-0.5 text-[10px] font-bold text-amber-200 text-center">
            {pvpWinGoldMultiplier.toLocaleString('fa-IR')}× سکه PvP
          </div>
        )}
      </div>

      {/* صحنه اصلی باز: هنگام باز بودن تب‌های دیگر آنمانت می‌شود تا حافظه GPU و پینت آزاد بماند */}
      {activeTab === 'battle' && (
        <div className={['relative z-10 h-full w-full overflow-hidden', isLobbyBackgroundObscured ? 'lobby-bg-paused' : ''].join(' ')}>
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
      )}

      {/* پنجره مودال/تخته‌سنگ حجاری‌شده برای قهرمانان */}
      {activeTab === 'heroes' && (
        <div
          className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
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
          className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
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

      {/* پنجره مودال/تخته‌سنگ حجاری‌شده برای کلن، چت و اهدای کارت */}
      {activeTab === 'clan' && (
        <div
          className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
          onClick={() => setActiveTab('battle')}
        >
          <GamePanel
            variant="obsidian"
            chamfer="lg"
            className="w-full h-full max-w-[1040px] max-h-[545px] flex flex-col"
            contentClassName="flex flex-col h-full min-h-0 p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-amber-500/25">
              <div className="flex items-center gap-2">
                {profile.clanId ? (
                  <ClanBadge
                    badgeId={profile.clanBadgeId}
                    sizeClass="h-6 w-6"
                    iconClass="h-3.5 w-3.5"
                  />
                ) : (
                  <GameIcon name="users" className="h-5 w-5" />
                )}
                <h2 className="text-sm font-black text-amber-200 game-title-stroke">
                  {profile.clanName ? `کلن ${profile.clanName}` : 'کلن‌ها و اهدای کارت'}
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
                <GameIcon name="close" className="h-3.5 w-3.5" />
                <span>بستن</span>
              </GameButton>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <ClanTab profile={profile} />
            </div>
          </GamePanel>
        </div>
      )}

      {/* اعلان Toast */}
      {toast && (
        <div
          className="absolute top-[64px] left-1/2 -translate-x-1/2 z-[90] px-4 py-1.5 text-xs font-black pointer-events-none game-title-stroke"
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
              : `+${(adStatus?.freeGoldReward ?? 80).toLocaleString('fa-IR')} سکه`
          }
          isBusy={adBusy}
          onComplete={() => void completeActiveAd()}
          onCancel={cancelActiveAd}
        />
      )}

      {/* مودال دوستان و مبارزه دوستانه */}
      {friendsModalOpen && (
        <FriendsModal onClose={() => setFriendsModalOpen(false)} />
      )}

      {/* مودال تورنمنت هفتگی عادلانه */}
      {tournamentModalOpen && (
        <TournamentModal onClose={() => setTournamentModalOpen(false)} />
      )}

      {/* مودال پنل مدیریت زنده (فقط ادمین) */}
      {adminModalOpen && profile.isAdmin && (
        <AdminPanelModal onClose={() => setAdminModalOpen(false)} />
      )}

      {/* مودال تنظیمات بازی */}
      {settingsModalOpen && (
        <SettingsModal
          profile={profile}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {/* مودال دریافت صندوقچه */}
      {chestRewardModal && (
        <ChestRewardModal
          reward={chestRewardModal}
          onClose={closeChestRewardModal}
        />
      )}

      {/* مودال سراسری بررسی و ویرایش پروفایل بازیکن */}
      <PlayerProfileModal />

      {/* مودال سراسری پروفایل عمومی کلن */}
      <ClanProfileModal />

      {/* پنل کشویی چت جهانی و کلن */}
      <ChatDrawer profile={profile} />

      {/* مودال اخطار مستقیم مدیریت */}
      {activeWarning && (
        <div className="absolute inset-0 z-[80] bg-[#06040d]/85 flex items-center justify-center p-4">
          <GamePanel
            variant="obsidian"
            chamfer="lg"
            className="w-full max-w-[420px]"
            contentClassName="p-4 flex flex-col gap-3 text-center"
          >
            <div className="flex items-center justify-center gap-2 text-rose-300">
              <GameIcon name="shield" className="h-6 w-6" />
              <h3 className="text-sm font-black">اخطار رسمی مدیریت</h3>
            </div>
            <p className="text-xs text-slate-100 leading-relaxed">{activeWarning.messageFa}</p>
            <div className="text-[10px] text-slate-400">
              توسط: {activeWarning.adminUsername}
            </div>
            <GameButton variant="gold" size="sm" onClick={() => setActiveWarning(null)}>
              متوجه شدم
            </GameButton>
          </GamePanel>
        </div>
      )}

      {/* مودال دریافت هدایای جبرانی همگانی */}
      {giftsModalOpen && pendingGifts.length > 0 && (
        <div
          className="absolute inset-0 z-[75] bg-[#06040d]/85 flex items-center justify-center p-4"
          onClick={() => setGiftsModalOpen(false)}
        >
          <GamePanel
            variant="obsidian"
            chamfer="lg"
            className="w-full max-w-[460px]"
            contentClassName="p-4 flex flex-col gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
              <div className="flex items-center gap-1.5 text-amber-200 font-black text-sm">
                <GameIcon name="gift" className="h-5 w-5" />
                <span>هدایای مدیریت</span>
              </div>
              <GameButton variant="stone" size="sm" onClick={() => setGiftsModalOpen(false)}>
                بستن
              </GameButton>
            </div>
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
              {pendingGifts.map((g) => (
                <div
                  key={g.id}
                  className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5"
                >
                  <div className="font-bold text-xs text-amber-200">{g.title}</div>
                  <div className="text-[11px] text-slate-300">{g.message}</div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      {g.gold > 0 && (
                        <span className="text-yellow-300">+{g.gold.toLocaleString('fa-IR')} سکه</span>
                      )}
                      {g.crystals > 0 && (
                        <span className="text-sky-300">+{g.crystals.toLocaleString('fa-IR')} کریستال</span>
                      )}
                    </div>
                    <GameButton
                      variant="gold"
                      size="sm"
                      disabled={claimingGiftId === g.id}
                      onClick={async () => {
                        if (!token) return;
                        setClaimingGiftId(g.id);
                        try {
                          await api.claimGift(token, g.id);
                          const isLast = pendingGifts.length <= 1;
                          removeClaimedGift(g.id);
                          if (isLast) setGiftsModalOpen(false);
                          await refreshProfile();
                          showToast('هدیه با موفقیت دریافت شد!', 'success');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'خطا در دریافت هدیه.', 'error');
                        } finally {
                          setClaimingGiftId(null);
                        }
                      }}
                    >
                      دریافت
                    </GameButton>
                  </div>
                </div>
              ))}
            </div>
          </GamePanel>
        </div>
      )}
    </div>
  );
}
