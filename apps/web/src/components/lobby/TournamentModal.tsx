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
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AvatarFrame,
  ConsolePageShell,
  CountdownText,
  GameButton,
  GameIcon,
  LeagueBadge,
  SmoothImage,
} from '../game-ui';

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

function renderTournamentRankBadge(rank: number) {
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

  const headerLeft = (
    <div className="flex items-center gap-2.5">
      <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-[#090B10] border border-[#262F42] text-[10px]">
        <GameIcon name="clock" className="h-3.5 w-3.5 text-[#E6A83A]" />
        <span className="text-[#96A0B5]">پایان:</span>
        <CountdownText
          targetIso={tournament?.endsAt}
          mode="fa_relative"
          intervalMs={30_000}
          className="text-[#F1EFEA] font-bold"
        />
      </div>

      <div className="flex items-center bg-[#090B10] border border-[#262F42] p-0.5 gap-0.5">
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setTab('challenge');
          }}
          className={[
            'px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap',
            tab === 'challenge'
              ? 'bg-[#181E2B] text-[#FDE68A] border-b-2 border-b-[#E6A83A]'
              : 'text-[#96A0B5] hover:text-[#F1EFEA] border-b-2 border-b-transparent',
          ].join(' ')}
        >
          چالش من
        </button>
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setTab('leaderboard');
            void fetchLeaderboard();
          }}
          className={[
            'px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap',
            tab === 'leaderboard'
              ? 'bg-[#181E2B] text-[#FDE68A] border-b-2 border-b-[#E6A83A]'
              : 'text-[#96A0B5] hover:text-[#F1EFEA] border-b-2 border-b-transparent',
          ].join(' ')}
        >
          رده‌بندی برتر
        </button>
      </div>
    </div>
  );

  return (
    <ConsolePageShell
      title={tournament?.title ?? 'تورنمنت هفتگی آرنا'}
      ghostTitle="تورنمنت"
      icon={<GameIcon name="trophy" className="h-5 w-5 text-[#E6A83A]" />}
      subtitle={
        <span className="px-2 py-0.5 bg-[#0F1D2E] border border-[#38BDF8]/50 text-[10px] font-bold text-[#38BDF8]">
          قانون عادلانه: تمام قهرمانان لول {formatFaNumber(standardLevel)}
        </span>
      }
      headerLeft={headerLeft}
      onClose={onClose}
      contentClassName="p-4 gap-3"
    >
      {isLoading && !entry ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
          <div className="h-10 w-10 rounded-full border-2 border-[#262F42] border-t-[#E6A83A] animate-spin" />
          <span className="text-xs font-bold">در حال بارگذاری اطلاعات تورنمنت...</span>
        </div>
      ) : tab === 'challenge' ? (
        <div key="challenge" className="ui-tab-fade flex-1 min-h-0 grid grid-cols-12 gap-4 overflow-hidden">
          {/* ستون راست: وضعیت برد/باخت فعلی + اکشن اصلی */}
          <div className="col-span-12 md:col-span-5 min-h-0 flex flex-col justify-between gap-3 bg-[#11151E] border border-[#262F42] p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#262F42] pb-3">
                <div>
                  <div className="text-[10.5px] text-[#96A0B5] font-medium">وضعیت فعلی تورنمنت</div>
                  <div className="font-display text-2xl text-[#F1EFEA] mt-0.5">
                    {entry?.status === 'COMPLETED'
                      ? 'قهرمان هفته!'
                      : entry?.status === 'ACTIVE'
                        ? 'در حال رقابت'
                        : entry?.status === 'ELIMINATED'
                          ? 'حذف شده'
                          : 'آماده ورود'}
                  </div>
                </div>
                <div className="text-left bg-[#0D111A] border border-[#262F42] px-3 py-1.5">
                  <div className="text-[9.5px] text-[#647087]">بهترین رکورد</div>
                  <div className="text-sm font-bold game-num text-[#FDE68A]">
                    {formatFaNumber(bestWins)} برد
                  </div>
                </div>
              </div>

              {/* پیشرفت بردها */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#96A0B5] font-medium">بردهای این دور</span>
                  <span className="game-num text-[#FDE68A]">
                    {formatFaNumber(currentWins)} / {formatFaNumber(maxWins)}
                  </span>
                </div>
                <div className="h-2.5 bg-[#090B10] border border-[#262F42] overflow-hidden">
                  <div
                    className="h-full bg-[#E6A83A] transition-[width] duration-300"
                    style={{ width: `${Math.min(100, (currentWins / Math.max(1, maxWins)) * 100)}%` }}
                  />
                </div>
              </div>

              {/* جان‌های باقی‌مانده */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#96A0B5] font-medium">فرصت‌های باقی‌مانده</span>
                  <span className="game-num text-[#F1EFEA]">
                    {formatFaNumber(Math.max(0, maxLosses - currentLosses))} از {formatFaNumber(maxLosses)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: maxLosses }).map((_, idx) => {
                    const lost = idx < currentLosses;
                    return (
                      <div
                        key={idx}
                        className={[
                          'h-10 flex items-center justify-center gap-1.5 border text-[10.5px] font-bold',
                          lost
                            ? 'bg-[#1B1015] border-[#E11D48]/50 text-[#FDA4AF]'
                            : 'bg-[#091F18] border-[#10B981]/50 text-[#6EE7B7]',
                        ].join(' ')}
                      >
                        <GameIcon
                          name={lost ? 'skull' : 'heart'}
                          className={`h-4 w-4 ${lost ? 'text-[#E11D48]' : 'text-[#10B981]'}`}
                        />
                        <span>{lost ? 'شکست' : 'فعال'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isSearchingQueue && (
                <div className="px-3 py-2 bg-[#0F1D2E] border border-[#38BDF8]/50 text-[11px] font-bold text-[#38BDF8] flex items-center gap-2">
                  <GameIcon name="search" className="h-4 w-4 text-[#38BDF8] animate-pulse" />
                  <span>{queueMessageFa ?? 'در حال جستجوی حریف تورنمنت...'}</span>
                </div>
              )}

              <div className="bg-[#0D111A] border border-[#262F42] px-3 py-2.5 text-[10px] text-[#96A0B5] leading-relaxed flex items-start gap-2">
                <GameIcon name="shield" className="h-4 w-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  نبرد تورنمنت روی کاپ رقابتی اثری ندارد. تمام قهرمانان با سطح برابر وارد میدان می‌شوند و جوایز هر پله هفته‌ای یک‌بار اعطا می‌گردند.
                </span>
              </div>
            </div>

            {/* دکمه اصلی CTA */}
            <div className="pt-2">
              {entry?.status === 'COMPLETED' ? (
                <GameButton variant="stone" size="lg" fullWidth disabled>
                  <GameIcon name="crown" className="h-4 w-4 text-[#E6A83A]" />
                  <span>قهرمان تورنمنت شدید</span>
                </GameButton>
              ) : entry?.status === 'ELIMINATED' ? (
                <GameButton
                  variant="gold"
                  size="lg"
                  fullWidth
                  disabled={isBusy}
                  onClick={() => void handlePrimaryAction()}
                >
                  <GameIcon name="crystal" className="h-4 w-4" />
                  <span>ورود مجدد ({formatFaNumber(reentryCost)} کریستال)</span>
                </GameButton>
              ) : entry?.status === 'ACTIVE' ? (
                <GameButton
                  variant={isSearchingQueue ? 'crimson' : 'gold'}
                  size="lg"
                  fullWidth
                  disabled={isBusy}
                  onClick={() => void handlePrimaryAction()}
                >
                  <GameIcon name={isSearchingQueue ? 'close' : 'swords'} className="h-4 w-4" />
                  <span>
                    {isSearchingQueue ? 'لغو جستجو' : 'شروع نبرد تورنمنت'}
                  </span>
                </GameButton>
              ) : (
                <GameButton
                  variant="gold"
                  size="lg"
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

          {/* ستون چپ: پله‌های جوایز ۶ برد */}
          <div className="col-span-12 md:col-span-7 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            <div className="shrink-0 flex items-center justify-between text-xs font-bold text-[#F1EFEA] px-1">
              <span>پله‌های جوایز هفتگی</span>
              <span className="text-[10.5px] text-[#96A0B5] game-num">
                {formatFaNumber(claimedSet.size)} / {formatFaNumber(milestones.length)} دریافت‌شده
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-2 pl-1">
              {milestones.map((m) => {
                const isClaimed = claimedSet.has(m.wins);
                const isNextTarget =
                  !isClaimed && m.wins === currentWins + 1 && entry?.status === 'ACTIVE';

                return (
                  <div
                    key={m.wins}
                    className={[
                      'p-3 border flex items-center justify-between gap-3 transition-colors',
                      isClaimed
                        ? 'bg-[#091F18]/50 border-[#10B981]/40'
                        : isNextTarget
                          ? 'bg-[#191812] border-[#E6A83A]/75'
                          : 'bg-[#11151E] border-[#262F42]',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={[
                          'h-8 w-8 flex items-center justify-center border text-xs font-extrabold game-num shrink-0',
                          isClaimed
                            ? 'bg-[#10B981]/20 border-[#10B981] text-[#6EE7B7]'
                            : isNextTarget
                              ? 'bg-[#E6A83A] border-[#FDE68A] text-[#1A1002]'
                              : 'bg-[#181E2B] border-[#38445C] text-[#96A0B5]',
                        ].join(' ')}
                      >
                        {formatFaNumber(m.wins)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F1EFEA] truncate">
                          {m.titleFa}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10] border border-[#262F42] text-[#FDE68A] game-num">
                            <GameIcon name="gold" className="h-3 w-3 text-[#E6A83A]" />
                            {formatFaNumber(m.gold)}
                          </span>
                          {m.crystals && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10] border border-[#262F42] text-[#E0F2FE] game-num">
                              <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" />
                              {formatFaNumber(m.crystals)}
                            </span>
                          )}
                          {m.cards && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10] border border-[#262F42] text-[#F1EFEA]">
                              <GameIcon name="card" className="h-3 w-3 text-[#38BDF8]" />
                              {formatFaNumber(m.cards.count)} {RARITY_LABELS_FA[m.cards.rarity]}
                            </span>
                          )}
                          {m.passXp && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10] border border-[#262F42] text-[#6EE7B7] game-num">
                              <GameIcon name="star" className="h-3 w-3 text-[#10B981]" />
                              {formatFaNumber(m.passXp)} امتیاز فصل
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isClaimed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#091F18] border border-[#10B981]/50 text-[10px] font-bold text-[#10B981]">
                          <GameIcon name="check" className="h-3 w-3 text-[#10B981]" />
                          دریافت‌شده
                        </span>
                      ) : isNextTarget ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#E6A83A]/15 border border-[#E6A83A]/60 text-[10px] font-bold text-[#FDE68A]">
                          هدف بعدی
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#0D111A] border border-[#262F42] text-[10px] font-bold text-[#647087]">
                          <GameIcon name="lock" className="h-3 w-3 text-[#647087]" />
                          قفل
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div key="leaderboard" className="ui-tab-fade flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 pl-1">
          {!leaderboard || leaderboard.entries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-[#96A0B5]">
              <GameIcon name="trophy" className="h-9 w-9 text-[#647087]" />
              <span className="text-xs font-bold">هنوز بازیکنی در تورنمنت این هفته شرکت نکرده است.</span>
            </div>
          ) : (
            leaderboard.entries.map((row) => {
              const heroId = row.avatarHeroId || row.fallbackHeroId || null;
              return (
                <div
                  key={row.userId}
                  className={[
                    'flex items-center justify-between gap-3 px-3 py-2 border transition-colors',
                    row.rank <= 3
                      ? 'bg-[#161922] border-[#E6A83A]/40 hover:border-[#E6A83A]/70'
                      : 'bg-[#11151E] border-[#262F42] hover:border-[#38445C]',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderTournamentRankBadge(row.rank)}

                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(row.userId);
                      }}
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-right focus:outline-none"
                      title="مشاهده پروفایل"
                    >
                      <AvatarFrame
                        frameId={row.avatarFrameId}
                        collectorAvatarId={row.collectorAvatarId}
                        sizeClass="h-9 w-9"
                      >
                        {heroId ? (
                          <SmoothImage
                            src={getCharacterPortraitUrl(heroId)}
                            alt={row.username}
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

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#F1EFEA] group-hover:text-[#FDE68A] truncate max-w-[180px] transition-colors">
                            {row.username}
                          </span>
                          {row.clanTag && (
                            <span
                              dir="ltr"
                              className="text-[9.5px] latin-code font-bold px-1.5 py-0.5 bg-[#181E2B] border border-[#38445C] text-[#96A0B5]"
                            >
                              [{row.clanTag}]
                            </span>
                          )}
                          <LeagueBadge trophies={row.trophies} compact />
                        </div>
                        <div className="text-[10px] text-[#96A0B5] mt-0.5">
                          {row.status === 'COMPLETED'
                            ? 'قهرمان تورنمنت'
                            : `تلاش: ${formatFaNumber(row.attempts)}`}
                        </div>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#0D111A] border border-[#E6A83A]/45 text-[#FDE68A] text-xs font-bold game-num shrink-0">
                    <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
                    <span>{formatFaNumber(row.bestWins)} برد</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </ConsolePageShell>
  );
}
