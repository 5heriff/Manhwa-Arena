import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { CHEST_LABELS_FA, type LeaderboardEntryDTO } from '@manhwa-arena/shared';
import { useRetentionStore } from '../../store/retentionStore';
import { openClanProfile } from '../../store/clanInspectStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AvatarFrame,
  ClanBadge,
  ConsolePageShell,
  GameButton,
  GameIcon,
  LeagueBadge,
  LeagueEmblem,
  RankNumberBadge,
  SmoothImage,
} from '../game-ui';

interface LeagueLeaderboardModalProps {
  onClose: () => void;
}

function renderEntryAvatar(entry: {
  username: string;
  equippedFrameId?: string;
  collectorAvatarId?: string | null;
  avatarHeroId?: string | null;
  fallbackHeroId?: string | null;
}, sizeClass = 'h-8 w-8') {
  const heroId = entry.avatarHeroId || entry.fallbackHeroId || null;
  return (
    <AvatarFrame
      frameId={entry.equippedFrameId}
      collectorAvatarId={entry.collectorAvatarId}
      sizeClass={sizeClass}
    >
      {heroId ? (
        <SmoothImage
          src={getCharacterPortraitUrl(heroId)}
          alt={entry.username}
          className="h-full w-full object-cover object-top"
          fallback={
            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
              <GameIcon name="crown" className="h-4 w-4 text-[#E6A83A]" />
            </div>
          }
        />
      ) : (
        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
          <GameIcon name="crown" className="h-4 w-4 text-[#E6A83A]" />
        </div>
      )}
    </AvatarFrame>
  );
}

const LeaderboardRow = memo(function LeaderboardRow({ entry }: { entry: LeaderboardEntryDTO }) {
  return (
    <div
      className={[
        'px-3 py-2 border flex items-center justify-between gap-3 text-xs transition-colors',
        entry.isCurrentUser
          ? 'bg-[#0F1D2E] border-[#38BDF8]/65 border-r-2 border-r-[#38BDF8]'
          : entry.rank <= 3
            ? 'bg-[#161922] border-[#E6A83A]/35 hover:border-[#E6A83A]/60'
            : 'bg-[#11151E] border-[#262F42] hover:border-[#38445C]',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={() => {
          soundManager.playSfx('ui_click');
          openPlayerProfile(entry.userId);
        }}
        className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-right focus:outline-none"
        title="مشاهده پروفایل"
      >
        <RankNumberBadge rank={entry.rank} />
        {renderEntryAvatar(entry, 'h-8 w-8')}
        <div className="min-w-0 flex items-center gap-2">
          <span className="truncate font-bold text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors">
            {entry.username}
          </span>
          {entry.isCurrentUser && (
            <span className="text-[9px] font-bold px-1.5 py-[1px] bg-[#38BDF8]/15 border border-[#38BDF8]/50 text-[#38BDF8] shrink-0">
              شما
            </span>
          )}
          <LeagueBadge trophies={entry.trophies} compact />
        </div>
      </button>

      <div className="flex items-center gap-2.5 shrink-0">
        {entry.clanId && entry.clanTag && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundManager.playSfx('ui_click');
              openClanProfile(entry.clanId!);
            }}
            className="inline-flex items-center gap-1 bg-[#181E2B] hover:bg-[#222A3C] border border-[#38445C] px-2 py-0.5 text-[10px] font-bold text-[#F1EFEA] cursor-pointer transition-colors"
            title={`مشاهده کلن ${entry.clanName ?? entry.clanTag}`}
          >
            <ClanBadge badgeId={entry.clanBadgeId ?? 'badge_shadow'} sizeClass="h-4 w-4" />
            <span dir="ltr" className="latin-code text-[#96A0B5]">
              [{entry.clanTag}]
            </span>
          </button>
        )}
        <span className="game-num text-[#FDE68A] shrink-0 inline-flex items-center gap-1.5 min-w-[68px] justify-end">
          <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
          <span>{formatFaNumber(entry.trophies)}</span>
        </span>
      </div>
    </div>
  );
});

export function LeagueLeaderboardModal({ onClose }: LeagueLeaderboardModalProps) {
  const [subTab, setSubTab] = useState<'leagues' | 'leaderboard'>('leagues');
  const leagueScrollRef = useRef<HTMLDivElement | null>(null);
  const currentLeagueRowRef = useRef<HTMLDivElement | null>(null);
  const leagueStatus = useRetentionStore((s) => s.leagueStatus);
  const leaderboard = useRetentionStore((s) => s.leaderboard);
  const isLoadingLeagues = useRetentionStore((s) => s.isLoadingLeagues);
  const isLoadingLeaderboard = useRetentionStore((s) => s.isLoadingLeaderboard);
  const leaguesError = useRetentionStore((s) => s.leaguesError);
  const leaderboardError = useRetentionStore((s) => s.leaderboardError);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const loadLeagues = useRetentionStore((s) => s.loadLeagues);
  const loadLeaderboard = useRetentionStore((s) => s.loadLeaderboard);
  const claimLeagueReward = useRetentionStore((s) => s.claimLeagueReward);

  // ترتیب صعودی از پایین به بالا: rank_e در پایین‌ترین ردیف و shadow_king در قله
  const ascendingLeagues = useMemo(() => {
    if (!leagueStatus) return [];
    return [...leagueStatus.leagues].reverse();
  }, [leagueStatus]);

  useEffect(() => {
    void loadLeagues();
    void loadLeaderboard();
  }, [loadLeagues, loadLeaderboard]);

  // اسکرول نرم روی ردیف لیگ فعلی بازیکن (یا پایین لیست برای تازه‌واردها) هنگام باز شدن تب مسیر لیگ‌ها
  useEffect(() => {
    if (subTab !== 'leagues' || !leagueStatus || ascendingLeagues.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      const container = leagueScrollRef.current;
      if (!container) return;
      const isLowest = leagueStatus.currentLeague.order === 0;
      if (isLowest || !currentLeagueRowRef.current) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
        return;
      }
      const row = currentLeagueRowRef.current;
      const targetTop = Math.max(
        0,
        row.offsetTop - container.clientHeight / 2 + row.offsetHeight / 2,
      );
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [subTab, leagueStatus?.currentLeague.id, ascendingLeagues.length]);

  const tabSwitcher = (
    <div className="flex items-center bg-[#090B10] border border-[#262F42] p-0.5 gap-0.5">
      <button
        type="button"
        onClick={() => {
          soundManager.playSfx('ui_click');
          setSubTab('leagues');
        }}
        className={[
          'px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap',
          subTab === 'leagues'
            ? 'bg-[#181E2B] text-[#FDE68A] border-b-2 border-b-[#E6A83A]'
            : 'text-[#96A0B5] hover:text-[#F1EFEA] border-b-2 border-b-transparent',
        ].join(' ')}
      >
        مسیر لیگ‌ها
      </button>
      <button
        type="button"
        onClick={() => {
          soundManager.playSfx('ui_click');
          setSubTab('leaderboard');
        }}
        className={[
          'px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap',
          subTab === 'leaderboard'
            ? 'bg-[#181E2B] text-[#FDE68A] border-b-2 border-b-[#E6A83A]'
            : 'text-[#96A0B5] hover:text-[#F1EFEA] border-b-2 border-b-transparent',
        ].join(' ')}
      >
        برترین‌ها
      </button>
    </div>
  );

  return (
    <ConsolePageShell
      title="لیگ و رده‌بندی برتر"
      ghostTitle="لیگ"
      icon={<GameIcon name="trophy" className="h-5 w-5 text-[#E6A83A]" />}
      mood="league"
      headerLeft={tabSwitcher}
      onClose={onClose}
      contentClassName="p-0 gap-0"
    >
      {subTab === 'leagues' ? (
        <div key="leagues" className="ui-tab-fade flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            ref={leagueScrollRef}
            className="flex-1 min-h-0 overflow-y-auto scroll-contain px-4 pt-3 pb-3"
          >
            {isLoadingLeagues && !leagueStatus ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
                <div className="h-9 w-9 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
                <span className="text-xs font-bold">در حال بارگذاری مسیر لیگ‌ها...</span>
              </div>
            ) : leaguesError && !leagueStatus ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
                <GameIcon name="ban" className="h-7 w-7 text-[#E11D48]" />
                <span className="text-xs font-bold text-[#FFE4E6]">{leaguesError}</span>
                <GameButton variant="gold" size="xs" onClick={() => void loadLeagues()}>
                  تلاش مجدد
                </GameButton>
              </div>
            ) : (
              <div className="relative flex flex-col gap-2.5">
                {ascendingLeagues.map(({ league, unlocked, claimed, canClaim }, idx) => {
                  const isCurrent = leagueStatus?.currentLeague.id === league.id;
                  const isTop = idx === 0;
                  const isBottom = idx === ascendingLeagues.length - 1;
                  const prevUnlocked = idx > 0 ? (ascendingLeagues[idx - 1]?.unlocked || ascendingLeagues[idx - 1]?.canClaim) : false;
                  const upperLineActive = unlocked || canClaim ? prevUnlocked : false;
                  const lowerLineActive = unlocked || canClaim;

                  return (
                    <div
                      key={league.id}
                      ref={isCurrent ? currentLeagueRowRef : undefined}
                      className={[
                        'relative px-4 py-3 border flex items-center justify-between gap-4 transition-colors',
                        isCurrent
                          ? 'bg-[#111C2C] border-[#38BDF8]/80 shadow-[inset_0_0_24px_rgba(56,189,248,0.1)]'
                          : canClaim
                            ? 'bg-[#1B1810] border-[#E6A83A]/80'
                            : unlocked
                              ? 'bg-[#11151E] border-[#E6A83A]/30'
                              : 'bg-[#0C1018] border-[#262F42]',
                      ].join(' ')}
                    >
                      {/* ستون چسبیده مسیر صعود (Ladder Spine) در سمت راست پشت نشان‌ها */}
                      <div className="relative flex items-center gap-3.5 min-w-0">
                        <div className="relative flex items-center justify-center w-14 shrink-0 self-stretch">
                          {!isTop && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-3 bottom-1/2 left-1/2 -translate-x-1/2 w-[3px]"
                              style={{
                                background: upperLineActive
                                  ? 'linear-gradient(180deg, #38BDF8 0%, #E6A83A 100%)'
                                  : '#262F42',
                              }}
                            />
                          )}
                          {!isBottom && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1/2 -bottom-3 left-1/2 -translate-x-1/2 w-[3px]"
                              style={{
                                background: lowerLineActive
                                  ? 'linear-gradient(180deg, #E6A83A 0%, #38BDF8 100%)'
                                  : '#262F42',
                              }}
                            />
                          )}
                          <LeagueEmblem
                            leagueId={league.id}
                            icon={league.icon}
                            size="md"
                            locked={!unlocked && !canClaim}
                            className="relative z-10"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={[
                                'text-xs font-bold',
                                isCurrent
                                  ? 'text-[#E0F2FE]'
                                  : unlocked || canClaim
                                    ? 'text-[#F1EFEA]'
                                    : 'text-[#96A0B5]',
                              ].join(' ')}
                            >
                              {league.nameFa}
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-[1px] bg-[#38BDF8]/15 border border-[#38BDF8]/65 text-[#38BDF8] text-[9.5px] font-bold leading-tight">
                                جایگاه فعلی
                              </span>
                            )}
                            {isTop && !isCurrent && (
                              <span className="px-1.5 py-[1px] bg-[#E6A83A]/15 border border-[#E6A83A]/55 text-[#FDE68A] text-[9.5px] font-bold leading-tight">
                                قله رده‌بندی
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-[#96A0B5] mt-0.5 game-num">
                            {league.maxTrophies !== null
                              ? `${formatFaNumber(league.minTrophies)} تا ${formatFaNumber(league.maxTrophies)} کاپ`
                              : `بالای ${formatFaNumber(league.minTrophies)} کاپ`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[10.5px] font-bold flex-wrap justify-end">
                        {league.reward ? (
                          <>
                            {league.reward.gold && (
                              <span className="px-2 py-1 bg-[#090B10] border border-[#262F42] text-[#FDE68A] game-num inline-flex items-center gap-1">
                                <GameIcon name="gold" className="h-3.5 w-3.5 text-[#E6A83A]" />
                                {formatFaNumber(league.reward.gold)}
                              </span>
                            )}
                            {league.reward.crystals && (
                              <span className="px-2 py-1 bg-[#090B10] border border-[#262F42] text-[#E0F2FE] game-num inline-flex items-center gap-1">
                                <GameIcon name="crystal" className="h-3.5 w-3.5 text-[#38BDF8]" />
                                {formatFaNumber(league.reward.crystals)}
                              </span>
                            )}
                            {league.reward.chestType && (
                              <span className="px-2 py-1 bg-[#090B10] border border-[#262F42] text-[#F1EFEA] inline-flex items-center gap-1">
                                <GameIcon name={`chest_${league.reward.chestType}`} className="h-3.5 w-3.5 text-[#E6A83A]" />
                                {CHEST_LABELS_FA[league.reward.chestType].replace('صندوقچه ', 'صندوق ')}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[#647087] text-[10px]">لیگ شروع</span>
                        )}
                      </div>

                      <div className="shrink-0 w-[118px]">
                        {!league.reward ? (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            فعال
                          </GameButton>
                        ) : claimed ? (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>دریافت شد</span>
                          </GameButton>
                        ) : canClaim ? (
                          <GameButton
                            variant="gold"
                            size="xs"
                            fullWidth
                            disabled={isBusy}
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              void claimLeagueReward(league.id);
                            }}
                          >
                            دریافت جایزه
                          </GameButton>
                        ) : (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            <GameIcon name="lock" className="h-3 w-3 text-[#647087]" />
                            <span>قفل</span>
                          </GameButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* داک ثابت و مجزای وضعیت فعلی بازیکن در پایین صفحه (Elevated Status Dock) */}
          {leagueStatus && (
            <div
              className="system-corners relative z-20 shrink-0 border-t-2 border-[#E6A83A]/55 px-5 py-3 shadow-[0_-10px_28px_rgba(0,0,0,0.65)]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(14, 21, 36, 0.98) 0%, rgba(26, 22, 16, 0.98) 52%, rgba(12, 16, 26, 0.98) 100%)',
                ['--corner-color' as string]: 'rgba(230, 168, 58, 0.6)',
              }}
            >
              <div className="flex items-center justify-between gap-5">
                {/* سمت راست: نشان بزرگ + برچسب + نام کامل لیگ + کاپ زنده */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <LeagueEmblem
                    leagueId={leagueStatus.currentLeague.id}
                    icon={leagueStatus.currentLeague.icon}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#E6A83A] tracking-wide">
                      وضعیت فعلی شما
                    </div>
                    <div className="font-display text-base text-[#F1EFEA] leading-tight truncate mt-0.5">
                      {leagueStatus.currentLeague.nameFa}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <GameIcon name="trophy" className="h-4 w-4 text-[#E6A83A]" />
                      <span className="text-sm game-num-lg text-[#FDE68A] leading-none">
                        {formatFaNumber(leagueStatus.trophies)}
                      </span>
                      <span className="text-[10px] font-medium text-[#96A0B5]">کاپ زنده</span>
                    </div>
                  </div>
                </div>

                {/* سمت چپ: نوار پیشرفت عریض تا لیگ بعدی با گرادیان برنجی-فیروزه‌ای */}
                <div className="flex-1 max-w-[380px] min-w-[200px]">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] mb-1.5">
                    <span className="text-[#CBD5E1] font-bold truncate">
                      {leagueStatus.nextLeague
                        ? `تا ${leagueStatus.nextLeague.shortLabelFa}`
                        : 'قله رده‌بندی فتح شده'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {leagueStatus.nextLeague && (
                        <span className="text-[10px] text-[#96A0B5] game-num">
                          {formatFaNumber(
                            Math.max(0, leagueStatus.nextLeague.minTrophies - leagueStatus.trophies),
                          )}{' '}
                          کاپ باقی‌مانده
                        </span>
                      )}
                      <span className="game-num text-xs text-[#38BDF8]">
                        {formatFaNumber(leagueStatus.progressPercent)}٪
                      </span>
                    </div>
                  </div>
                  <div className="h-3 bg-[#090B10] border border-[#38445C] overflow-hidden p-[1px]">
                    <div
                      className="h-full transition-[width] duration-300"
                      style={{
                        width: `${Math.max(leagueStatus.progressPercent, 2)}%`,
                        background: 'linear-gradient(90deg, #E6A83A 0%, #38BDF8 100%)',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div key="leaderboard" className="ui-tab-fade flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 px-4 pt-3 pb-3">
            {isLoadingLeaderboard && !leaderboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
                <div className="h-9 w-9 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
                <span className="text-xs font-bold">در حال بارگذاری جدول برترین‌ها...</span>
              </div>
            ) : leaderboardError && !leaderboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
                <GameIcon name="ban" className="h-7 w-7 text-[#E11D48]" />
                <span className="text-xs font-bold text-[#FFE4E6]">{leaderboardError}</span>
                <GameButton variant="gold" size="xs" onClick={() => void loadLeaderboard()}>
                  تلاش مجدد
                </GameButton>
              </div>
            ) : !leaderboard || leaderboard.entries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#96A0B5]">
                هنوز بازیکنی در جدول برترین‌ها ثبت نشده است.
              </div>
            ) : (
              leaderboard.entries.map((entry) => (
                <LeaderboardRow key={entry.userId} entry={entry} />
              ))
            )}
          </div>

          {/* داک ثابت و مجزای جایگاه فعلی بازیکن در پایین جدول برترین‌ها */}
          {leaderboard?.currentUser && (
            <div
              className="system-corners relative z-20 shrink-0 border-t-2 border-[#38BDF8]/60 px-5 py-3 shadow-[0_-10px_28px_rgba(0,0,0,0.65)]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(10, 22, 38, 0.98) 0%, rgba(14, 28, 46, 0.98) 52%, rgba(9, 14, 24, 0.98) 100%)',
                ['--corner-color' as string]: 'rgba(56, 189, 248, 0.6)',
              }}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <RankNumberBadge rank={leaderboard.currentUser.rank} />
                  {renderEntryAvatar(leaderboard.currentUser, 'h-9 w-9')}
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#38BDF8] tracking-wide">
                      جایگاه فعلی شما
                    </div>
                    <div className="flex items-center gap-2 min-w-0 mt-0.5">
                      <span className="font-display text-sm text-[#F1EFEA] truncate leading-tight">
                        {leaderboard.currentUser.username}
                      </span>
                      <LeagueBadge trophies={leaderboard.currentUser.trophies} compact />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <GameIcon name="trophy" className="h-4.5 w-4.5 text-[#E6A83A]" />
                  <span className="text-base game-num-lg text-[#FDE68A] leading-none">
                    {formatFaNumber(leaderboard.currentUser.trophies)}
                  </span>
                  <span className="text-[10px] font-medium text-[#96A0B5]">کاپ</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </ConsolePageShell>
  );
}
