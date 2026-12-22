import { memo, useState } from 'react';
import { CHEST_LABELS_FA, type LeaderboardEntryDTO } from '@manhwa-arena/shared';
import { useRetentionStore } from '../../store/retentionStore';
import { openClanProfile } from '../../store/clanInspectStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { soundManager } from '../../utils/soundManager';
import { AvatarFrame, ClanBadge, GameButton, GameIcon, GamePanel, LeagueBadge } from '../game-ui';

interface LeagueLeaderboardModalProps {
  onClose: () => void;
}

const LeaderboardRow = memo(function LeaderboardRow({ entry }: { entry: LeaderboardEntryDTO }) {
  return (
    <div
      className={[
        'px-3 py-1.5 rounded border flex items-center justify-between text-[11px] font-bold',
        entry.isCurrentUser
          ? 'bg-emerald-900/30 border-emerald-400/55 text-amber-50'
          : entry.rank <= 3
            ? 'bg-amber-900/20 border-amber-400/40 text-amber-50'
            : 'bg-[#151424]/85 border-white/10 text-neutral-200',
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
        <span
          className={[
            'w-7 text-center font-black game-num shrink-0',
            entry.rank === 1
              ? 'text-amber-300 text-sm'
              : entry.rank === 2
                ? 'text-slate-200'
                : entry.rank === 3
                  ? 'text-orange-300'
                  : 'text-neutral-400',
          ].join(' ')}
        >
          {entry.rank <= 3 ? (
            <GameIcon
              name={entry.rank === 1 ? 'medal_gold' : entry.rank === 2 ? 'medal_silver' : 'medal_bronze'}
              className="h-5 w-5"
            />
          ) : `#${entry.rank}`}
        </span>
        <AvatarFrame
          frameId={entry.equippedFrameId}
          collectorAvatarId={entry.collectorAvatarId}
          sizeClass="h-7 w-7"
        >
          <div className="h-full w-full bg-[#1a1333] flex items-center justify-center">
            <GameIcon name="crown" className="h-3.5 w-3.5" />
          </div>
        </AvatarFrame>
        <span className="truncate font-black group-hover:text-amber-300 transition-colors">
          {entry.username}
        </span>
        <LeagueBadge trophies={entry.trophies} compact />
      </button>
      <div className="flex items-center gap-2 shrink-0">
        {entry.clanId && entry.clanTag && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundManager.playSfx('ui_click');
              openClanProfile(entry.clanId!);
            }}
            className="inline-flex items-center gap-1 rounded bg-violet-950/75 hover:bg-violet-900/85 border border-violet-400/35 px-1.5 py-0.5 text-[9.5px] font-bold text-violet-100 cursor-pointer transition-colors"
            title={`مشاهده کلن ${entry.clanName ?? entry.clanTag}`}
          >
            <ClanBadge badgeId={entry.clanBadgeId ?? 'badge_shadow'} sizeClass="h-4 w-4" />
            <span dir="ltr" className="font-mono text-amber-200">
              #{entry.clanTag}
            </span>
          </button>
        )}
        <span className="game-num text-amber-300 shrink-0 inline-flex items-center gap-1">
          <GameIcon name="trophy" className="h-3.5 w-3.5" /> {entry.trophies.toLocaleString('fa-IR')}
        </span>
      </div>
    </div>
  );
});

export function LeagueLeaderboardModal({ onClose }: LeagueLeaderboardModalProps) {
  const [subTab, setSubTab] = useState<'leagues' | 'leaderboard'>('leagues');
  const leagueStatus = useRetentionStore((s) => s.leagueStatus);
  const leaderboard = useRetentionStore((s) => s.leaderboard);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const claimLeagueReward = useRetentionStore((s) => s.claimLeagueReward);

  return (
    <div
      className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="arcane"
        chamfer="lg"
        className="w-full max-w-[860px] h-[510px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between pb-2.5 mb-2.5 border-b border-violet-400/30">
          <div className="flex items-center gap-2">
            <GameIcon name="trophy" className="h-6 w-6" />
            <h2 className="text-sm font-black text-amber-200 game-title-stroke">
              لیگ و رده‌بندی برتر
            </h2>
            <div className="flex items-center gap-1.5 mr-3">
              <GameButton
                variant={subTab === 'leagues' ? 'gold' : 'stone'}
                size="xs"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setSubTab('leagues');
                }}
              >
                مسیر لیگ‌ها
              </GameButton>
              <GameButton
                variant={subTab === 'leaderboard' ? 'gold' : 'stone'}
                size="xs"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setSubTab('leaderboard');
                }}
              >
                برترین‌ها (Top 50)
              </GameButton>
            </div>
          </div>

          <GameButton
            variant="crimson"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onClose();
            }}
          >
            بستن ✕
          </GameButton>
        </div>

        {subTab === 'leagues' ? (
          <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
            {leagueStatus && (
              <div className="shrink-0 p-3 rounded-lg border border-amber-400/35 bg-black/45 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-violet-950/90 border-2 border-amber-400 flex items-center justify-center text-2xl shadow">
                    <GameIcon name={leagueStatus.currentLeague.icon} className="h-7 w-7" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-200 game-title-stroke">
                      {leagueStatus.currentLeague.nameFa}
                    </div>
                    <div className="text-[10.5px] text-amber-100/80 font-bold mt-0.5">
                      کاپ فعلی:{' '}
                      <span className="game-num text-amber-300">
                        {leagueStatus.trophies.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 max-w-[300px]">
                  <div className="flex items-center justify-between text-[9.5px] font-bold text-neutral-300 mb-1">
                    <span>
                      {leagueStatus.nextLeague
                        ? `تا ${leagueStatus.nextLeague.shortLabelFa}`
                        : 'بالاترین لیگ ممکن!'}
                    </span>
                    <span className="game-num text-amber-300">
                      {leagueStatus.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-black/80 border border-amber-400/35 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-l from-amber-300 via-violet-400 to-fuchsia-500 transition-transform duration-300"
                      style={{ width: `${leagueStatus.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-2 pr-1">
              {leagueStatus?.leagues.map(({ league, unlocked, claimed, canClaim }) => (
                <div
                  key={league.id}
                  className={[
                    'p-3 border flex items-center justify-between gap-3',
                    canClaim
                      ? 'bg-amber-900/25 border-amber-300/70 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                      : unlocked
                        ? 'bg-violet-950/35 border-violet-400/35'
                        : 'bg-[#12121f]/85 border-white/10 opacity-75',
                  ].join(' ')}
                  style={{
                    clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GameIcon name={league.icon} className="h-7 w-7 shrink-0" />
                    <div>
                      <div className="text-xs font-black text-amber-50 game-title-stroke">
                        {league.nameFa}
                      </div>
                      <div className="text-[10px] text-neutral-300 font-bold mt-0.5">
                        {league.maxTrophies !== null
                          ? `${league.minTrophies.toLocaleString('fa-IR')} تا ${league.maxTrophies.toLocaleString('fa-IR')} کاپ`
                          : `بالای ${league.minTrophies.toLocaleString('fa-IR')} کاپ`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[10px] font-black">
                    {league.reward ? (
                      <>
                        {league.reward.gold && (
                          <span className="px-2 py-0.5 rounded bg-black/50 border border-amber-500/30 text-amber-300 game-num inline-flex items-center gap-1">
                            <GameIcon name="gold" className="h-3 w-3" /> {league.reward.gold.toLocaleString('fa-IR')}
                          </span>
                        )}
                        {league.reward.crystals && (
                          <span className="px-2 py-0.5 rounded bg-black/50 border border-cyan-500/30 text-cyan-300 game-num inline-flex items-center gap-1">
                            <GameIcon name="crystal" className="h-3 w-3" /> {league.reward.crystals.toLocaleString('fa-IR')}
                          </span>
                        )}
                        {league.reward.chestType && (
                          <span className="px-2 py-0.5 rounded bg-black/50 border border-violet-400/35 text-violet-200 inline-flex items-center gap-1">
                            <GameIcon name={`chest_${league.reward.chestType}`} className="h-3.5 w-3.5" /> {CHEST_LABELS_FA[league.reward.chestType]}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-neutral-400">لیگ شروع</span>
                    )}
                  </div>

                  <div className="shrink-0 w-[114px]">
                    {!league.reward ? (
                      <GameButton variant="stone" size="xs" fullWidth disabled>
                        فعال
                      </GameButton>
                    ) : claimed ? (
                      <GameButton variant="stone" size="xs" fullWidth disabled>
                        دریافت شد ✓
                      </GameButton>
                    ) : canClaim ? (
                      <GameButton
                        variant="emerald"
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
                        <span className="inline-flex items-center gap-1"><GameIcon name="lock" className="h-3 w-3" /> قفل</span>
                      </GameButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            {leaderboard?.currentUser && (
              <div className="shrink-0 px-3 py-2 rounded-lg border border-emerald-400/50 bg-emerald-950/35 flex items-center justify-between text-xs font-black">
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/30 text-emerald-200 game-num">
                    رتبه #{leaderboard.currentUser.rank}
                  </span>
                  <span className="text-amber-50">{leaderboard.currentUser.username} (شما)</span>
                  <LeagueBadge trophies={leaderboard.currentUser.trophies} compact />
                </div>
                <span className="text-amber-300 game-num inline-flex items-center gap-1">
                  <GameIcon name="trophy" className="h-3.5 w-3.5" /> {leaderboard.currentUser.trophies.toLocaleString('fa-IR')}
                </span>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 pr-1">
              {!leaderboard ? (
                <div className="py-12 text-center text-xs text-neutral-300">
                  در حال بارگذاری جدول برترین‌ها...
                </div>
              ) : (
                leaderboard.entries.map((entry) => (
                  <LeaderboardRow key={entry.userId} entry={entry} />
                ))
              )}
            </div>
          </div>
        )}
      </GamePanel>
    </div>
  );
}
