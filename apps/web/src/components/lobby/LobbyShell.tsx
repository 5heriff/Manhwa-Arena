import { useEffect, useState } from 'react';
import { getLeagueForTrophies, type UserProfileDTO } from '@manhwa-arena/shared';
import { useAdminStore } from '../../store/adminStore';
import { useClanInspectStore } from '../../store/clanInspectStore';
import { useDmStore } from '../../store/dmStore';
import { useGameStore } from '../../store/gameStore';
import { useFriendStore } from '../../store/friendStore';
import { openPlayerProfile, useProfileInspectStore } from '../../store/profileInspectStore';
import { useRetentionStore } from '../../store/retentionStore';
import { useShopStore } from '../../store/shopStore';
import { getBackgroundUrl, getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import {
  ArenaThemeOverlay,
  AvatarFrame,
  ClanBadge,
  ConsolePageShell,
  CountdownText,
  GameButton,
  GameIcon,
  GamePanel,
  LeagueEmblem,
  ResourceIcon,
  ResourcePill,
} from '../game-ui';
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
  const queueSearching = useGameStore((s) => s.queueSearching);
  const queueMessageFa = useGameStore((s) => s.queueMessageFa);
  const [searchSeconds, setSearchSeconds] = useState(0);

  useEffect(() => {
    if (!queueSearching) {
      setSearchSeconds(0);
      return;
    }
    const id = setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [queueSearching]);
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
    queueSearching ||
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
    topBannerCount === 2 ? 'top-[120px]' : topBannerCount === 1 ? 'top-[92px]' : 'top-[64px]';

  const consoleHeaderMeta =
    activeTab === 'heroes'
      ? {
          title: 'تالار قهرمانان',
          ghost: 'قهرمانان',
          icon: <GameIcon name="shield" className="h-5 w-5 text-[#E6A83A]" />,
        }
      : activeTab === 'shop'
        ? {
            title: 'بازار سلطنتی',
            ghost: 'بازار',
            icon: <GameIcon name="cart" className="h-5 w-5 text-[#E6A83A]" />,
          }
        : {
            title: profile.clanName ? `کلن ${profile.clanName}` : 'کلن‌ها و اهدای کارت',
            ghost: 'کلن',
            icon: profile.clanId ? (
              <ClanBadge badgeId={profile.clanBadgeId} sizeClass="h-6 w-6" iconClass="h-3.5 w-3.5" />
            ) : (
              <GameIcon name="users" className="h-5 w-5 text-[#E6A83A]" />
            ),
          };

  const railItems = [
    {
      key: 'quests',
      icon: 'scroll' as const,
      label: 'مأموریت‌ها',
      badge: badges.questsClaimable > 0 ? 'diamond' : null,
      count: 0,
      onClick: () => setRetentionModal('quests'),
    },
    {
      key: 'battle_pass',
      icon: 'crown' as const,
      label: 'گذرنامه فصل',
      badge: badges.battlePassClaimable > 0 ? 'diamond' : null,
      count: 0,
      onClick: () => setRetentionModal('battle_pass'),
    },
    {
      key: 'leagues',
      icon: 'trophy' as const,
      label: 'لیگ و رده‌بندی',
      badge: badges.leaguesClaimable > 0 ? 'diamond' : null,
      count: 0,
      onClick: () => setRetentionModal('leagues'),
    },
    {
      key: 'friends',
      icon: 'users' as const,
      label: 'دوستان',
      badge: friendIncomingCount > 0 ? 'count' : null,
      count: friendIncomingCount,
      onClick: () => setFriendsModalOpen(true),
    },
    {
      key: 'tournament',
      icon: 'swords' as const,
      label: 'تورنمنت',
      badge: null,
      count: 0,
      onClick: () => setTournamentModalOpen(true),
    },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090B10] select-none">
      {/* پس‌زمینه زنده تمام‌کادر 16:9 لابی */}
      <SmartImage
        src={getBackgroundUrl('lobby_bg')}
        alt="پس‌زمینه لابی"
        className="absolute inset-0 w-full h-full object-cover object-center z-0 pointer-events-none"
        fallback={
          <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,68,92,0.3),_rgba(17,21,30,0.8)_55%,_rgba(9,11,16,1)_100%)] pointer-events-none" />
        }
        overlay={
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, transparent 38%, rgba(9, 11, 16, 0.55) 100%)',
            }}
          />
        }
      />

      {/* لایه نورپردازی و ذرات تم محیطی انتخابی بازیکن */}
      <ArenaThemeOverlay themeId={profile.arenaThemeId} paused={isLobbyBackgroundObscured} />

      {/* بنرهای بالای صفحه (تعمیرات و اعلان سراسری) */}
      {topBannerCount > 0 && (
        <div className="absolute top-0 inset-x-0 z-40 px-4 pt-1 flex flex-col items-center gap-1 pointer-events-none">
          {hasTopMaintenanceBanner && maintenanceScheduledAt && (
            <div className="pointer-events-auto max-w-[780px] w-full flex items-center justify-between gap-2 border border-[#E11D48]/60 bg-[#1B1015]/95 px-3 py-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <GameIcon name="shield" className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                <span className="text-[11px] font-bold text-[#FFE4E6] truncate">
                  {maintenanceMessageFa || 'سرور به‌زودی برای تعمیرات متوقف می‌شود.'}
                </span>
              </div>
              <CountdownText
                targetIso={maintenanceScheduledAt}
                className="shrink-0 text-[11px] font-bold text-[#FDE68A] game-num"
                onComplete={() => void fetchPublicStatus()}
              />
            </div>
          )}

          {hasTopAnnouncementBanner && globalAnnouncement && (
            <div className="pointer-events-auto max-w-[780px] w-full flex items-center justify-between gap-2 border border-[#E6A83A]/50 bg-[#11151E]/95 px-3 py-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <GameIcon name="megaphone" className="h-3.5 w-3.5 shrink-0 text-[#E6A83A]" />
                <span className="text-[11px] font-bold text-[#F1EFEA] truncate">
                  {globalAnnouncement}
                </span>
              </div>
              <button
                type="button"
                onClick={dismissAnnouncement}
                className="text-[#96A0B5] hover:text-[#F1EFEA] p-0.5 shrink-0 cursor-pointer"
                title="بستن اعلان"
              >
                <GameIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* هدر بالای لابی */}
      <header
        className={[
          'absolute inset-x-0 px-4 flex items-start justify-between gap-3 z-30 pointer-events-none overflow-visible',
          headerTopClass,
        ].join(' ')}
      >
        {/* بالا-راست: بج زاویه‌دار فولادی-جوهری پروفایل بازیکن */}
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            if (profile?.id) openPlayerProfile(profile.id);
          }}
          className="flex items-center w-fit pr-2.5 overflow-visible pointer-events-auto cursor-pointer group text-right focus:outline-none"
          title="مشاهده و ویرایش پروفایل"
        >
          <div className="relative z-20 shrink-0 overflow-visible transition-transform duration-150 group-hover:scale-105">
            {/* دیسک تیره پشت قاب آواتار برای مهار کامل خط پلاک زیر حلقه چرخان */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[2px] rounded-full bg-[#090B10] z-0"
            />
            <AvatarFrame
              frameId={profile.equippedFrameId}
              collectorAvatarId={profile.collectorAvatarId}
              sizeClass="h-12 w-12"
              className="relative z-10"
            >
              {fallbackHeroId ? (
                <SmartImage
                  key={fallbackHeroId}
                  src={getCharacterPortraitUrl(fallbackHeroId)}
                  alt={profile.username}
                  className="h-full w-full object-cover object-top"
                  fallback={
                    <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                      <GameIcon name="crown" className="h-5 w-5 text-[#E6A83A]" />
                    </div>
                  }
                />
              ) : (
                <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                  <GameIcon name="crown" className="h-5 w-5 text-[#E6A83A]" />
                </div>
              )}
            </AvatarFrame>
            <span
              className={[
                'absolute bottom-[3px] right-[3px] h-2.5 w-2.5 rounded-full ring-2 ring-[#090B10] z-30',
                connected ? 'bg-[#10B981]' : 'bg-[#E6A83A] animate-pulse',
              ].join(' ')}
              title={connected ? 'متصل به سرور' : 'در حال اتصال...'}
            />
          </div>

          {(() => {
            const currentLeague = getLeagueForTrophies(profile.trophies);
            return (
              <div
                className="relative z-10 -mr-6 w-fit py-[1px] pl-[1px] pr-0 border-r-0 transition-colors bg-[#2B354B] group-hover:bg-[#E6A83A]"
                style={{
                  clipPath: 'polygon(6px 0, 100% 0, 100% 100%, 0 100%, 0 6px)',
                }}
              >
                <div
                  className="relative w-fit pr-8 pl-3 py-1.5 bg-[#0E121B]/94 overflow-hidden flex items-center gap-2.5"
                  style={{
                    clipPath: 'polygon(5px 0, 100% 0, 100% 100%, 0 100%, 0 5px)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  }}
                >
                  {/* سمت راست: نام + کد بازیکن و کاپ زیر نام */}
                  <div className="flex flex-col justify-center gap-0.5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[13px] font-bold text-[#F1EFEA] leading-tight truncate max-w-[140px] group-hover:text-[#FDE68A] transition-colors">
                        {profile.username}
                      </span>
                      {profile.playerTag && (
                        <span className="text-[10px] latin-code font-medium text-[#7D8AA2] shrink-0">
                          #{profile.playerTag}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ResourceIcon kind="trophies" className="h-3.5 w-3.5" />
                      <span className="text-[11px] game-num text-[#F1EFEA] leading-none">
                        {formatFaNumber(profile.trophies)}
                      </span>
                      <span className="text-[9.5px] font-medium text-[#96A0B5]">کاپ</span>
                    </div>
                  </div>

                  {/* جداکننده عمودی ظریف */}
                  <span aria-hidden="true" className="h-7 w-[1px] bg-[#262F42] shrink-0" />

                  {/* سمت چپ: نشان رده‌بندی بدون فضای خالی اضافه */}
                  <div
                    className="flex items-center justify-center shrink-0"
                    title={`${currentLeague.nameFa} (${formatFaNumber(profile.trophies)} کاپ)`}
                  >
                    <LeagueEmblem
                      leagueId={currentLeague.id}
                      icon={currentLeague.icon}
                      size="md"
                      className="!h-9 !w-9"
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </button>

        {/* بالا-چپ: کپسول‌های سکه و کریستال + دکمه‌های یکدست مدیریت و تنظیمات */}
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
              variant="stone"
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                setAdminModalOpen(true);
              }}
              title="پنل مدیریت زنده"
              className="h-[32px]"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rotate-45 bg-[#E6A83A] shrink-0"
              />
              <span className="text-[11px] leading-none">مدیریت</span>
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
            className="h-[32px]"
          >
            <GameIcon name="settings" className="h-3.5 w-3.5 text-[#96A0B5]" />
            <span className="text-[11px] leading-none">تنظیمات</span>
          </GameButton>
        </div>
      </header>

      {/* ریل عمودی یکپارچه و مینیمال گرافیتی در سمت چپ (بدون رنگین‌کمان دکمه‌ها) */}
      <aside
        className={`absolute left-4 z-20 flex flex-col gap-1.5 pointer-events-auto w-[124px] ${leftRailTopClass}`}
      >
        <div
          className="flex flex-col bg-[#0D111A]/88 border border-[#262F42] divide-y divide-[#262F42] overflow-hidden"
          style={{
            clipPath:
              'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
          }}
        >
          {railItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                soundManager.playSfx('ui_click');
                item.onClick();
              }}
              className="group relative flex items-center gap-2 px-2.5 h-[36px] text-right text-[#E5E7EB] hover:bg-[#181E2B]/90 hover:text-[#FDE68A] active:scale-[0.97] transition-[transform,background-color,border-color] cursor-pointer"
            >
              <GameIcon
                name={item.icon}
                className="h-4 w-4 text-[#E5E7EB] group-hover:text-[#FDE68A] transition-colors shrink-0"
              />
              <span className="text-[10px] font-bold truncate leading-none">
                {item.label}
              </span>
              {item.badge === 'diamond' && (
                <span
                  aria-label="جایزه آماده دریافت"
                  className="mr-auto h-2 w-2 rotate-45 bg-[#E11D48] shrink-0"
                />
              )}
              {item.badge === 'count' && item.count > 0 && (
                <span className="mr-auto min-w-[16px] h-[16px] px-1 bg-[#E11D48] text-[#FFF1F2] text-[9px] game-num flex items-center justify-center leading-none shrink-0">
                  {item.count.toLocaleString('fa-IR')}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* دکمه هدیه مدیریت (فقط در صورت وجود هدیه) */}
        {pendingGifts.length > 0 && (
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setGiftsModalOpen(true);
            }}
            className="group flex items-center gap-2 px-2.5 h-[32px] bg-[#0D111A]/90 border border-[#E6A83A]/55 text-[#FDE68A] hover:bg-[#181E2B] active:scale-[0.97] transition-[transform,background-color,border-color] cursor-pointer"
            style={{
              clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
            }}
          >
            <GameIcon name="gift" className="h-3.5 w-3.5 text-[#E6A83A] shrink-0" />
            <span className="text-[10px] font-bold truncate">
              هدیه ({pendingGifts.length.toLocaleString('fa-IR')})
            </span>
          </button>
        )}

        {/* تگ‌های ضرایب رویداد با زبان گرافیتی-برنجی دقیق */}
        {battlePassXpMultiplier > 1 && (
          <div className="flex items-center justify-between px-2.5 py-1 bg-[#0D111A]/90 border border-[#262F42] border-r-2 border-r-[#38BDF8] text-[9.5px] font-bold text-[#E0F2FE]">
            <span>اکس‌پی گذرنامه</span>
            <span className="game-num text-[#38BDF8]" dir="ltr">
              {battlePassXpMultiplier.toLocaleString('fa-IR')}×
            </span>
          </div>
        )}

        {pvpWinGoldMultiplier > 1 && (
          <div className="flex items-center justify-between px-2.5 py-1 bg-[#0D111A]/90 border border-[#262F42] border-r-2 border-r-[#E6A83A] text-[9.5px] font-bold text-[#F1EFEA]">
            <span>سکه رقابتی</span>
            <span className="game-num text-[#E6A83A]" dir="ltr">
              {pvpWinGoldMultiplier.toLocaleString('fa-IR')}×
            </span>
          </div>
        )}
      </aside>

      {/* صحنه اصلی باز لابی */}
      {activeTab === 'battle' && (
        <div
          className={[
            'relative z-10 h-full w-full overflow-hidden',
            isLobbyBackgroundObscured ? 'lobby-bg-paused' : '',
          ].join(' ')}
        >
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

      {/* صفحات تمام‌کادر کنسولی برای heroes / shop / clan */}
      {activeTab !== 'battle' && (
        <ConsolePageShell
          title={consoleHeaderMeta.title}
          ghostTitle={consoleHeaderMeta.ghost}
          icon={consoleHeaderMeta.icon}
          mood={activeTab === 'shop' ? 'market' : activeTab === 'clan' ? 'clan' : 'heroes'}
          showResources
          zIndexClass="z-50"
          contentClassName="p-3"
          onClose={() => setActiveTab('battle')}
        >
          {activeTab === 'heroes' && <HeroesTab profile={profile} />}
          {activeTab === 'shop' && <ShopTab profile={profile} />}
          {activeTab === 'clan' && <ClanTab profile={profile} />}
        </ConsolePageShell>
      )}

      {/* لایه سراسری جستجوی حریف (بالاتر از هدر، ریل چپ و چت) */}
      {queueSearching && (
        <div className="ui-backdrop-in absolute inset-0 z-[65] bg-[#090B10]/90 flex items-center justify-center p-4">
          <GamePanel
            variant="arcane"
            chamfer="lg"
            className="ui-modal-pop w-full max-w-sm"
            contentClassName="p-6 text-center space-y-4"
          >
            <div className="relative mx-auto h-14 w-14 flex items-center justify-center">
              <span
                aria-hidden="true"
                className="ui-search-ring absolute inset-0 rounded-full border-2 border-[#38BDF8]/65 pointer-events-none"
              />
              <div className="h-12 w-12 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
            </div>
            <div>
              <h3 className="font-display text-2xl text-[#F1EFEA]">
                در حال جستجوی حریف
              </h3>
              <p className="text-xs text-[#96A0B5] mt-1">
                {queueMessageFa ?? 'در حال جستجوی حریف هم‌سطح...'}
              </p>
              <div className="mt-2 text-2xl game-num-lg text-[#38BDF8]" dir="rtl">
                {formatFaNumber(searchSeconds)} ثانیه
              </div>
            </div>
            <GameButton
              variant="crimson"
              size="sm"
              fullWidth
              onClick={() => {
                soundManager.playSfx('ui_click');
                onCancelFind();
              }}
            >
              لغو جستجو
            </GameButton>
          </GamePanel>
        </div>
      )}

      {/* اعلان Toast */}
      {toast && (
        <div
          className={[
            'absolute top-[64px] left-1/2 -translate-x-1/2 z-[90] px-4 py-1.5 text-xs font-bold pointer-events-none border',
            toast.kind === 'error'
              ? 'bg-[#260D15] border-[#E11D48]/70 text-[#FFE4E6]'
              : toast.kind === 'success'
                ? 'bg-[#08241A] border-[#10B981]/70 text-[#ECFDF5]'
                : 'bg-[#0F1D2E] border-[#38BDF8]/65 text-[#E0F2FE]',
          ].join(' ')}
          style={{
            clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* پنجره انتخاب مراحل برج چالش (PvE) */}
      {pveModalOpen && (
        <PveTowerModal
          maxStageUnlocked={profile.pveMaxStageUnlocked ?? 1}
          connected={connected}
          onStartStage={onStartPve}
          onClose={() => setPveModalOpen(false)}
        />
      )}

      {/* مودال‌های سیستم نگه‌داشت بازیکن */}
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
        <div className="ui-backdrop-in absolute inset-0 z-[80] bg-[#090B10]/88 flex items-center justify-center p-4">
          <GamePanel
            variant="crimson"
            chamfer="lg"
            className="ui-modal-pop w-full max-w-[420px]"
            contentClassName="p-5 flex flex-col gap-3 text-center"
          >
            <div className="flex items-center justify-center gap-2 text-[#E11D48]">
              <GameIcon name="shield" className="h-5 w-5 text-[#E11D48]" />
              <h3 className="font-display text-xl text-[#F1EFEA]">اخطار رسمی مدیریت</h3>
            </div>
            <p className="text-xs text-[#F1EFEA] leading-relaxed">{activeWarning.messageFa}</p>
            <div className="text-[10.5px] text-[#96A0B5]">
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
          className="ui-backdrop-in absolute inset-0 z-[75] bg-[#090B10]/88 flex items-center justify-center p-4"
          onClick={() => setGiftsModalOpen(false)}
        >
          <GamePanel
            variant="obsidian"
            chamfer="lg"
            className="ui-modal-pop w-full max-w-[460px]"
            contentClassName="p-4 flex flex-col gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#262F42] pb-2">
              <div className="flex items-center gap-2">
                <GameIcon name="gift" className="h-5 w-5 text-[#E6A83A]" />
                <span className="font-display text-lg text-[#F1EFEA]">هدایای مدیریت</span>
              </div>
              <GameButton variant="stone" size="xs" onClick={() => setGiftsModalOpen(false)}>
                بستن
              </GameButton>
            </div>
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
              {pendingGifts.map((g) => (
                <div
                  key={g.id}
                  className="bg-[#181E2B] border border-[#262F42] p-2.5 flex flex-col gap-1.5"
                >
                  <div className="font-bold text-xs text-[#F1EFEA]">{g.title}</div>
                  <div className="text-[11px] text-[#96A0B5]">{g.message}</div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      {g.gold > 0 && (
                        <span className="text-[#E6A83A] game-num">
                          +{g.gold.toLocaleString('fa-IR')} سکه
                        </span>
                      )}
                      {g.crystals > 0 && (
                        <span className="text-[#38BDF8] game-num">
                          +{g.crystals.toLocaleString('fa-IR')} کریستال
                        </span>
                      )}
                    </div>
                    <GameButton
                      variant="gold"
                      size="xs"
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
                          showToast(
                            err instanceof Error ? err.message : 'خطا در دریافت هدیه.',
                            'error',
                          );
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
