import { memo, useEffect, useState } from 'react';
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

function renderRankBadge(rank: number) {
  if (rank === 1) {
    return (
      <span className="h-7 w-7 bg-[#E6A83A] border border-[#FDE68A] text-[#1A1002] text-xs font-extrabold game-num flex items-center justify-center shrink-0">
        {formatFaNumber(rank)}
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="h-7 w-7 bg-[#CBD5E1] border border-[#F1F5F9] text-[#0F172A] text-xs font-extrabold game-num flex items-center justify-center shrink-0">
        {formatFaNumber(rank)}
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="h-7 w-7 bg-[#B45309] border border-[#FDBA74] text-[#FFF7ED] text-xs font-extrabold game-num flex items-center justify-center shrink-0">
        {formatFaNumber(rank)}
      </span>
    );
  }
  return (
    <span className="h-7 w-7 bg-[#0D111A] border border-[#262F42] text-[#96A0B5] text-[11px] font-bold game-num flex items-center justify-center shrink-0">
      #{formatFaNumber(rank)}
    </span>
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
        {renderRankBadge(entry.rank)}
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

  useEffect(() => {
    void loadLeagues();
    void loadLeaderboard();
  }, [loadLeagues, loadLeaderboard]);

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
      contentClassName="p-4 gap-3"
    >
      {subTab === 'leagues' ? (
        <div key="leagues" className="ui-tab-fade flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          {leagueStatus && (
            <div className="shrink-0 px-4 py-3 bg-[#11151E] border border-[#262F42] border-r-2 border-r-[#38BDF8] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 bg-[#181E2B] border border-[#E6A83A]/60 flex items-center justify-center shrink-0">
                  <GameIcon name={leagueStatus.currentLeague.icon} className="h-6 w-6 text-[#E6A83A]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#F1EFEA]">
                    {leagueStatus.currentLeague.nameFa}
                  </div>
                  <div className="text-[10.5px] text-[#96A0B5] mt-0.5 flex items-center gap-1.5">
                    <span>کاپ فعلی:</span>
                    <span className="game-num text-[#FDE68A]">
                      {formatFaNumber(leagueStatus.trophies)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex-1 max-w-[340px]">
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="text-[#96A0B5] font-medium">
                    {leagueStatus.nextLeague
                      ? `تا ${leagueStatus.nextLeague.shortLabelFa}`
                      : 'بالاترین لیگ فعال'}
                  </span>
                  <span className="game-num text-[#38BDF8]">
                    {formatFaNumber(leagueStatus.progressPercent)}٪
                  </span>
                </div>
                <div className="h-2 bg-[#090B10] border border-[#262F42] overflow-hidden">
                  <div
                    className="h-full bg-[#38BDF8] transition-[width] duration-300"
                    style={{ width: `${leagueStatus.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-2 pl-1">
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
              leagueStatus?.leagues.map(({ league, unlocked, claimed, canClaim }) => (
                <div
                  key={league.id}
                  className={[
                    'px-4 py-3 border flex items-center justify-between gap-4 transition-colors',
                    canClaim
                      ? 'bg-[#191812] border-[#E6A83A]/75'
                      : unlocked
                        ? 'bg-[#11151E] border-[#38BDF8]/35'
                        : 'bg-[#0D111A] border-[#262F42] opacity-75',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={[
                        'h-10 w-10 bg-[#181E2B] border flex items-center justify-center shrink-0',
                        canClaim
                          ? 'border-[#E6A83A]'
                          : unlocked
                            ? 'border-[#38BDF8]/50'
                            : 'border-[#262F42]',
                      ].join(' ')}
                    >
                      <GameIcon name={league.icon} className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#F1EFEA]">{league.nameFa}</div>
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
              ))
            )}
          </div>
        </div>
      ) : (
        <div key="leaderboard" className="ui-tab-fade flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          {leaderboard?.currentUser && (
            <div className="shrink-0 px-3.5 py-2.5 bg-[#0F1D2E] border border-[#38BDF8]/55 border-r-2 border-r-[#38BDF8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 bg-[#181E2B] border border-[#38BDF8]/50 text-[#38BDF8] text-[11px] font-bold game-num shrink-0">
                  رتبه #{formatFaNumber(leaderboard.currentUser.rank)}
                </span>
                {renderEntryAvatar(leaderboard.currentUser, 'h-8 w-8')}
                <span className="text-xs font-bold text-[#F1EFEA] truncate">
                  {leaderboard.currentUser.username} (جایگاه فعلی شما)
                </span>
                <LeagueBadge trophies={leaderboard.currentUser.trophies} compact />
              </div>
              <span className="text-xs game-num text-[#FDE68A] inline-flex items-center gap-1.5 shrink-0">
                <GameIcon name="trophy" className="h-4 w-4 text-[#E6A83A]" />
                <span>{formatFaNumber(leaderboard.currentUser.trophies)}</span>
              </span>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 pl-1">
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
        </div>
      )}
    </ConsolePageShell>
  );
}
