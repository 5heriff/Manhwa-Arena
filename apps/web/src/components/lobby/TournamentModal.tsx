import { useEffect, useState } from 'react';
import {
  TOURNAMENT_MAX_LOSSES,
  TOURNAMENT_MAX_WINS,
  TOURNAMENT_REENTRY_CRYSTAL_COST,
  TOURNAMENT_STANDARD_LEVEL,
  type RarityId,
} from '@manhwa-arena/shared';
import { emitTournamentJoinQueue, emitTournamentLeaveQueue } from '../../hooks/useSocket';
import { useTournamentStore } from '../../store/tournamentStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { soundManager } from '../../utils/soundManager';
import { AvatarFrame, CountdownText, GameButton, GameIcon, GamePanel, LeagueBadge } from '../game-ui';

type TournamentTab = 'challenge' | 'leaderboard';

interface TournamentModalProps {
  onClose: () => void;
}

const RARITY_LABELS_FA: Record<RarityId, string> = {
  common: 'معمولی',
  rare: 'نادر',
  epic: 'حماسی',
  legendary: 'افسانه‌ای',
};

export function TournamentModal({ onClose }: TournamentModalProps) {
  const [tab, setTab] = useState<TournamentTab>('challenge');

  const tournament = useTournamentStore((s) => s.tournament);
  const entry = useTournamentStore((s) => s.entry);
  const milestones = useTournamentStore((s) => s.milestones);
  const leaderboard = useTournamentStore((s) => s.leaderboard);
  const isLoading = useTournamentStore((s) => s.isLoading);
  const isBusy = useTournamentStore((s) => s.isBusy);
  const isSearchingQueue = useTournamentStore((s) => s.isSearchingQueue);
  const queueMessageFa = useTournamentStore((s) => s.queueMessageFa);

  const fetchCurrent = useTournamentStore((s) => s.fetchCurrent);
  const fetchLeaderboard = useTournamentStore((s) => s.fetchLeaderboard);
  const enterTournament = useTournamentStore((s) => s.enterTournament);

  useEffect(() => {
    void fetchCurrent();
    void fetchLeaderboard();
  }, [fetchCurrent, fetchLeaderboard]);

  const handlePrimaryAction = async () => {
    if (!entry) return;
    soundManager.playSfx('ui_click');

    if (entry.status === 'IDLE' || entry.status === 'ELIMINATED') {
      await enterTournament();
      return;
    }

    if (entry.status === 'ACTIVE') {
      if (isSearchingQueue) {
        await emitTournamentLeaveQueue();
      } else {
        await emitTournamentJoinQueue();
      }
    }
  };

  const maxWins = tournament?.maxWins ?? TOURNAMENT_MAX_WINS;
  const maxLosses = tournament?.maxLosses ?? TOURNAMENT_MAX_LOSSES;
  const reentryCost = tournament?.reentryCrystalCost ?? TOURNAMENT_REENTRY_CRYSTAL_COST;
  const standardLevel = tournament?.standardLevel ?? TOURNAMENT_STANDARD_LEVEL;
  const currentWins = entry?.currentWins ?? 0;
  const currentLosses = entry?.currentLosses ?? 0;
  const bestWins = entry?.bestWins ?? 0;
  const claimedSet = new Set(entry?.claimedMilestones ?? []);

  return (
    <div
      className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="gold"
        chamfer="lg"
        className="w-full h-full max-w-[980px] max-h-[545px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5 gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* هدر تورنمنت */}
        <div className="shrink-0 flex items-center justify-between gap-3 pb-2.5 border-b border-amber-400/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <GameIcon name="trophy" className="h-6 w-6 text-amber-300" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-black text-amber-200 game-title-stroke truncate">
                  {tournament?.title ?? 'تورنمنت هفتگی آرنا'}
                </h2>
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-violet-950/80 border border-violet-400/45 text-violet-200">
                  قانون عادلانه: تمام قهرمانان لول {standardLevel.toLocaleString('fa-IR')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-100/75 mt-0.5">
                <GameIcon name="clock" className="h-3.5 w-3.5 text-amber-300" />
                <span>زمان باقی‌مانده: <CountdownText targetIso={tournament?.endsAt} mode="fa_relative" intervalMs={30_000} /></span>
              </div>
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
            <GameIcon name="close" className="h-3.5 w-3.5" />
            <span>بستن</span>
          </GameButton>
        </div>

        {/* تب‌ها */}
        <div className="shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GameButton
              variant={tab === 'challenge' ? 'gold' : 'stone'}
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                setTab('challenge');
              }}
            >
              <GameIcon name="swords" className="h-3.5 w-3.5" />
              <span>چالش من</span>
            </GameButton>

            <GameButton
              variant={tab === 'leaderboard' ? 'gold' : 'stone'}
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                setTab('leaderboard');
                void fetchLeaderboard();
              }}
            >
              <GameIcon name="crown" className="h-3.5 w-3.5" />
              <span>رده‌بندی برتر</span>
            </GameButton>
          </div>

          <div className="text-[10px] font-bold text-amber-200/80">
            بهترین رکورد هفته: <strong className="text-amber-300 game-num">{bestWins.toLocaleString('fa-IR')}</strong> برد
          </div>
        </div>

        {/* بدنه */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-contain pl-1">
          {isLoading && !entry ? (
            <div className="h-full flex items-center justify-center text-xs font-bold text-amber-100/75">
              در حال بارگذاری اطلاعات تورنمنت...
            </div>
          ) : tab === 'challenge' ? (
            <div className="flex flex-col gap-3 h-full">
              {/* وضعیت ۶ برد و ۳ باخت */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-center px-3.5 py-3 rounded-lg bg-black/50 border border-amber-500/25">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-amber-200 flex items-center gap-1.5">
                      <GameIcon name="trophy" className="h-4 w-4 text-amber-300" />
                      <span>
                        پیشرفت فعلی: <span className="game-num text-amber-300">{currentWins.toLocaleString('fa-IR')}</span> از {maxWins.toLocaleString('fa-IR')} برد
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      {Array.from({ length: maxLosses }).map((_, idx) => {
                        const lost = idx < currentLosses;
                        return (
                          <span
                            key={idx}
                            className={[
                              'h-6 w-6 rounded flex items-center justify-center border',
                              lost
                                ? 'bg-rose-950/90 border-rose-500/60'
                                : 'bg-emerald-950/70 border-emerald-400/50',
                            ].join(' ')}
                            title={lost ? 'شکست' : 'جان باقی‌مانده'}
                          >
                            <GameIcon name={lost ? 'skull' : 'heart'} className="h-3.5 w-3.5" />
                          </span>
                        );
                      })}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-black/70 overflow-hidden border border-amber-500/25">
                    <div
                      className="h-full bg-gradient-to-l from-amber-300 via-amber-500 to-emerald-400 transition-transform duration-300"
                      style={{ width: `${Math.min(100, (currentWins / maxWins) * 100)}%` }}
                    />
                  </div>
                  {isSearchingQueue && (
                    <div className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                      <GameIcon name="search" className="h-3.5 w-3.5 animate-pulse" />
                      <span>{queueMessageFa ?? 'در حال جستجوی حریف تورنمنت...'}</span>
                    </div>
                  )}
                </div>

                {/* دکمه اصلی هوشمند */}
                <div className="shrink-0 min-w-[210px]">
                  {entry?.status === 'COMPLETED' ? (
                    <GameButton variant="gold" size="md" fullWidth disabled>
                      <GameIcon name="crown" className="h-4 w-4" />
                      <span>قهرمان تورنمنت شدید!</span>
                    </GameButton>
                  ) : entry?.status === 'ELIMINATED' ? (
                    <GameButton
                      variant="arcane"
                      size="md"
                      fullWidth
                      disabled={isBusy}
                      onClick={() => void handlePrimaryAction()}
                    >
                      <GameIcon name="crystal" className="h-4 w-4" />
                      <span>ورود مجدد ({reentryCost.toLocaleString('fa-IR')} کریستال)</span>
                    </GameButton>
                  ) : entry?.status === 'ACTIVE' ? (
                    <GameButton
                      variant={isSearchingQueue ? 'crimson' : 'emerald'}
                      size="md"
                      fullWidth
                      disabled={isBusy}
                      onClick={() => void handlePrimaryAction()}
                    >
                      <GameIcon name={isSearchingQueue ? 'close' : 'swords'} className="h-4 w-4" />
                      <span>
                        {isSearchingQueue ? 'لغو جستجو...' : 'جستجوی نبرد تورنمنت'}
                      </span>
                    </GameButton>
                  ) : (
                    <GameButton
                      variant="emerald"
                      size="md"
                      fullWidth
                      disabled={isBusy}
                      onClick={() => void handlePrimaryAction()}
                    >
                      <GameIcon name="swords" className="h-4 w-4" />
                      <span>ورود رایگان به تورنمنت</span>
                    </GameButton>
                  )}
                </div>
              </div>

              {/* نوار ۶ پله جایزه */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {milestones.map((m) => {
                  const isClaimed = claimedSet.has(m.wins);
                  const isNextTarget = !isClaimed && m.wins === currentWins + 1 && entry?.status === 'ACTIVE';
                  return (
                    <div
                      key={m.wins}
                      className={[
                        'rounded-lg p-2.5 border flex flex-col justify-between gap-2',
                        isClaimed
                          ? 'bg-emerald-950/45 border-emerald-400/50'
                          : isNextTarget
                            ? 'bg-amber-950/50 border-amber-400/75 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                            : 'bg-black/45 border-white/10',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-black text-amber-100">
                          برد {m.wins.toLocaleString('fa-IR')} — {m.titleFa}
                        </span>
                        {isClaimed ? (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 flex items-center gap-0.5">
                            <GameIcon name="check" className="h-3 w-3" />
                            دریافت‌شده
                          </span>
                        ) : isNextTarget ? (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/55 text-amber-200">
                            هدف بعدی
                          </span>
                        ) : (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/10 text-neutral-400 flex items-center gap-0.5">
                            <GameIcon name="lock" className="h-3 w-3" />
                            قفل
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 flex items-center gap-1 game-num">
                          <GameIcon name="gold" className="h-3 w-3" />
                          {m.gold.toLocaleString('fa-IR')}
                        </span>
                        {m.crystals && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200 flex items-center gap-1 game-num">
                            <GameIcon name="crystal" className="h-3 w-3" />
                            {m.crystals.toLocaleString('fa-IR')}
                          </span>
                        )}
                        {m.cards && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-400/35 text-violet-200 flex items-center gap-1">
                            <GameIcon name="card" className="h-3 w-3" />
                            {m.cards.count.toLocaleString('fa-IR')} کارت {RARITY_LABELS_FA[m.cards.rarity]}
                          </span>
                        )}
                        {m.passXp && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 flex items-center gap-1 game-num">
                            <GameIcon name="star" className="h-3 w-3" />
                            {m.passXp.toLocaleString('fa-IR')} XP بتل‌پس
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-[10px] font-bold text-neutral-300 bg-black/35 rounded-lg px-3 py-2 border border-white/5 flex items-center gap-1.5">
                <GameIcon name="shield" className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                <span>
                  نبرد تورنمنت روی کاپ PvP و سقف سکه روزانه اثری ندارد. جایزه هر پله در هر هفته فقط یک‌بار اعطا می‌شود و در ورود مجدد، بهترین رکورد و جوایز دریافت‌شده حفظ می‌گردند.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              {!leaderboard || leaderboard.entries.length === 0 ? (
                <div className="text-xs font-bold text-neutral-400 text-center py-8">
                  هنوز بازیکنی در تورنمنت این هفته شرکت نکرده است.
                </div>
              ) : (
                leaderboard.entries.map((row) => (
                  <div
                    key={row.userId}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-black/45 border border-amber-500/20"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={[
                          'h-6 w-6 rounded flex items-center justify-center text-[11px] font-black game-num shrink-0',
                          row.rank === 1
                            ? 'bg-amber-500/30 border border-amber-300 text-amber-200'
                            : row.rank === 2
                              ? 'bg-slate-400/25 border border-slate-300 text-slate-100'
                              : row.rank === 3
                                ? 'bg-amber-800/35 border border-amber-600 text-amber-300'
                                : 'bg-white/5 border border-white/15 text-neutral-300',
                        ].join(' ')}
                      >
                        {row.rank.toLocaleString('fa-IR')}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          openPlayerProfile(row.userId);
                        }}
                        className="flex items-center gap-2 min-w-0 cursor-pointer group text-right focus:outline-none"
                        title="مشاهده پروفایل"
                      >
                        <AvatarFrame frameId={row.avatarFrameId} sizeClass="h-9 w-9">
                          <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                            <GameIcon name="crown" className="h-4 w-4" />
                          </div>
                        </AvatarFrame>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-amber-50 group-hover:text-amber-300 truncate max-w-[160px] transition-colors">
                              {row.username}
                            </span>
                            {row.clanTag && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-600/60 text-amber-200">
                                [{row.clanTag}]
                              </span>
                            )}
                            <LeagueBadge trophies={row.trophies} compact />
                          </div>
                          <div className="text-[10px] font-bold text-neutral-400">
                            {row.status === 'COMPLETED' ? 'قهرمان تورنمنت' : `تلاش: ${row.attempts.toLocaleString('fa-IR')}`}
                          </div>
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-black game-num shrink-0">
                      <GameIcon name="trophy" className="h-3.5 w-3.5" />
                      <span>{row.bestWins.toLocaleString('fa-IR')} برد</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </GamePanel>
    </div>
  );
}
