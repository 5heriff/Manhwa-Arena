import { useEffect, useState } from 'react';
import {
  TOURNAMENT_MAX_LOSSES,
  TOURNAMENT_MAX_WINS,
  TOURNAMENT_REENTRY_CRYSTAL_COST,
  type RarityId,
} from '@manhwa-arena/shared';
import { emitTournamentJoinQueue, emitTournamentLeaveQueue } from '../../hooks/useSocket';
import { useGameStore } from '../../store/gameStore';
import { useTournamentStore } from '../../store/tournamentStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl, getCharacterStandUrl } from '../../utils/assets';
import { formatFaNumber, toFaDigits } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AvatarFrame,
  ConsolePageShell,
  CountdownText,
  GameButton,
  GameIcon,
  LeagueBadge,
  RankNumberBadge,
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
  const leadHeroId = useGameStore((s) => s.profile?.deck[0] ?? null);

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
      title={toFaDigits(tournament?.title ?? 'تورنمنت هفتگی آرنا')}
      ghostTitle="تورنمنت"
      icon={<GameIcon name="trophy" className="h-5 w-5 text-[#E6A83A]" />}
      mood="tournament"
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
          {/* ستون راست: بنر قهرمانی دراماتیک + وضعیت فعلی تورنمنت */}
          <div
            className="relative col-span-12 md:col-span-5 min-h-0 flex flex-col justify-between gap-3 border border-[#E6A83A]/35 p-4 overflow-hidden game-card-surface system-corners"
            style={{
              ['--corner-color' as string]: 'rgba(230, 168, 58, 0.55)',
              background:
                'radial-gradient(ellipse 70% 55% at 88% 8%, rgba(230, 168, 58, 0.22) 0%, transparent 66%), radial-gradient(ellipse 65% 60% at 8% 85%, rgba(225, 29, 72, 0.20) 0%, transparent 68%), linear-gradient(180deg, rgba(28, 22, 24, 0.94) 0%, rgba(12, 13, 20, 0.97) 100%)',
            }}
          >
            {/* واترمارک قدی قهرمان اول دِک بازیکن */}
            {leadHeroId && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 -bottom-4 h-[88%] w-[68%] flex items-end justify-start z-0 overflow-hidden"
              >
                <SmoothImage
                  src={getCharacterStandUrl(leadHeroId)}
                  alt=""
                  className="h-full max-w-none object-contain object-bottom opacity-[0.16]"
                  wrapperClassName="!flex !items-end !justify-start"
                  fallback={null}
                />
              </div>
            )}

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#E6A83A]/20 pb-3">
                <div>
                  <div className="text-[10.5px] text-[#E6A83A] font-bold flex items-center gap-1">
                    <GameIcon name="flame" className="h-3.5 w-3.5 text-[#E6A83A]" />
                    <span>وضعیت فعلی تورنمنت</span>
                  </div>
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
                <div
                  className="text-center border border-[#E6A83A]/60 px-3 py-1.5 min-w-[92px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(64, 42, 14, 0.92) 0%, rgba(22, 16, 10, 0.96) 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(253, 230, 138, 0.25)',
                  }}
                >
                  <div className="text-[9.5px] text-[#E6A83A] font-bold flex items-center justify-center gap-1">
                    <GameIcon name="crown" className="h-3 w-3 text-[#FDE68A]" />
                    <span>بهترین رکورد</span>
                  </div>
                  <div className="text-base font-extrabold game-num text-[#FDE68A] mt-0.5 leading-none">
                    {formatFaNumber(bestWins)} برد
                  </div>
                </div>
              </div>

              {/* پیشرفت بردها */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1] font-medium">بردهای این دور</span>
                  <span className="game-num text-[#FDE68A]">
                    {formatFaNumber(currentWins)} / {formatFaNumber(maxWins)}
                  </span>
                </div>
                <div className="h-3 bg-[#090B10] border border-[#38445C] overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-300"
                    style={{
                      width: `${Math.min(100, (currentWins / Math.max(1, maxWins)) * 100)}%`,
                      background: 'linear-gradient(90deg, #B86D14 0%, #E6A83A 60%, #FDE68A 100%)',
                    }}
                  />
                </div>
              </div>

              {/* جان‌های باقی‌مانده */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1] font-medium">فرصت‌های باقی‌مانده</span>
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
                          'h-12 flex flex-col items-center justify-center gap-0.5 border text-[10px] font-bold transition-colors',
                          lost
                            ? 'border-[#E11D48]/60 text-[#FDA4AF]'
                            : 'border-[#10B981]/65 text-[#6EE7B7]',
                        ].join(' ')}
                        style={{
                          background: lost
                            ? 'radial-gradient(circle at 50% 35%, rgba(225, 29, 72, 0.24) 0%, rgba(24, 12, 16, 0.94) 80%)'
                            : 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.28) 0%, rgba(8, 28, 22, 0.94) 80%)',
                          boxShadow: lost
                            ? 'inset 0 1px 0 rgba(251, 113, 133, 0.16)'
                            : 'inset 0 1px 0 rgba(110, 231, 183, 0.24)',
                        }}
                      >
                        <GameIcon
                          name={lost ? 'skull' : 'shield'}
                          className={`h-4 w-4 ${lost ? 'text-[#FB7185]' : 'text-[#34D399]'}`}
                        />
                        <span>{lost ? 'شکست' : 'فعال'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isSearchingQueue && (
                <div className="px-3 py-2 bg-[#0F1D2E] border border-[#38BDF8]/55 text-[11px] font-bold text-[#38BDF8] flex items-center gap-2">
                  <GameIcon name="search" className="h-4 w-4 text-[#38BDF8] animate-pulse" />
                  <span>{queueMessageFa ?? 'در حال جستجوی حریف تورنمنت...'}</span>
                </div>
              )}

              <div className="bg-[#0B0F17]/88 border border-[#2B354B] px-3 py-2.5 text-[10.5px] text-[#B4BECE] leading-relaxed flex items-start gap-2">
                <GameIcon name="shield" className="h-4 w-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  نبرد تورنمنت روی کاپ رقابتی اثری ندارد. تمام قهرمانان با سطح برابر وارد میدان می‌شوند و جوایز هر پله هفته‌ای یک‌بار اعطا می‌گردند.
                </span>
              </div>
            </div>

            {/* دکمه اصلی CTA */}
            <div className="relative z-10 pt-2">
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
              {milestones.map((m, idx) => {
                const isClaimed = claimedSet.has(m.wins);
                const isNextTarget =
                  !isClaimed && m.wins === currentWins + 1 && entry?.status === 'ACTIVE';
                const isGrandPrize = m.wins === maxWins || idx === milestones.length - 1;

                const rightStripeColor = isClaimed
                  ? '#10B981'
                  : isGrandPrize
                    ? '#E6A83A'
                    : isNextTarget
                      ? '#38BDF8'
                      : '#38445C';

                return (
                  <div
                    key={m.wins}
                    className={[
                      'relative p-3 border border-r-[3px] flex items-center justify-between gap-3 transition-colors game-card-surface',
                      isGrandPrize && !isClaimed
                        ? 'border-[#E6A83A]/70'
                        : isClaimed
                          ? 'border-[#10B981]/45'
                          : isNextTarget
                            ? 'border-[#E6A83A]/65'
                            : 'border-[#2B354B] hover:border-[#42506E]',
                    ].join(' ')}
                    style={{
                      borderRightColor: rightStripeColor,
                      background: isGrandPrize && !isClaimed
                        ? 'radial-gradient(ellipse 65% 130% at 92% 50%, rgba(230, 168, 58, 0.24) 0%, transparent 66%), linear-gradient(180deg, rgba(52, 36, 15, 0.94) 0%, rgba(20, 15, 11, 0.97) 100%)'
                        : isClaimed
                          ? 'radial-gradient(ellipse 52% 120% at 95% 50%, rgba(16, 185, 129, 0.16) 0%, transparent 68%), linear-gradient(180deg, rgba(16, 30, 26, 0.92) 0%, rgba(10, 17, 17, 0.96) 100%)'
                          : isNextTarget
                            ? 'radial-gradient(ellipse 55% 120% at 94% 50%, rgba(230, 168, 58, 0.18) 0%, transparent 68%), linear-gradient(180deg, rgba(31, 29, 24, 0.92) 0%, rgba(13, 16, 24, 0.96) 100%)'
                            : undefined,
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={[
                          'h-9 w-9 flex items-center justify-center border text-xs font-extrabold game-num shrink-0',
                          isClaimed
                            ? 'bg-[#10B981]/20 border-[#10B981] text-[#6EE7B7]'
                            : isGrandPrize
                              ? 'bg-[#E6A83A] border-[#FDE68A] text-[#1A1002]'
                              : isNextTarget
                                ? 'bg-[#E6A83A]/85 border-[#FDE68A] text-[#1A1002]'
                                : 'bg-[#181E2B] border-[#38445C] text-[#96A0B5]',
                        ].join(' ')}
                      >
                        {isGrandPrize && !isClaimed ? (
                          <GameIcon name="crown" className="h-5 w-5 text-[#1A1002]" />
                        ) : (
                          formatFaNumber(m.wins)
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-xs font-bold truncate ${
                              isGrandPrize && !isClaimed ? 'text-[#FDE68A]' : 'text-[#F1EFEA]'
                            }`}
                          >
                            {m.titleFa}
                          </span>
                          {isGrandPrize && (
                            <span className="shrink-0 px-1.5 py-0.5 bg-[#E6A83A]/20 border border-[#E6A83A]/60 text-[9px] font-bold text-[#FDE68A]">
                              جایزه بزرگ هفته
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10]/85 border border-[#2B354B] text-[#FDE68A] game-num">
                            <GameIcon name="gold" className="h-3 w-3 text-[#E6A83A]" />
                            {formatFaNumber(m.gold)}
                          </span>
                          {m.crystals && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10]/85 border border-[#2B354B] text-[#E0F2FE] game-num">
                              <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" />
                              {formatFaNumber(m.crystals)}
                            </span>
                          )}
                          {m.cards && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10]/85 border border-[#2B354B] text-[#F1EFEA]">
                              <GameIcon name="card" className="h-3 w-3 text-[#38BDF8]" />
                              {formatFaNumber(m.cards.count)} {RARITY_LABELS_FA[m.cards.rarity]}
                            </span>
                          )}
                          {m.passXp && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#090B10]/85 border border-[#2B354B] text-[#6EE7B7] game-num">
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
                      ) : isGrandPrize ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#3B2A10]/80 border border-[#E6A83A]/60 text-[10px] font-bold text-[#FDE68A]">
                          <GameIcon name="crown" className="h-3 w-3 text-[#E6A83A]" />
                          برد {formatFaNumber(m.wins)}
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
        <div key="leaderboard" className="ui-tab-fade flex-1 min-h-0 flex flex-col overflow-hidden -mx-4 -mb-4">
          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 px-4 pb-3">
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
                    <RankNumberBadge rank={row.rank} />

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

          {/* داک ثابت و مجزای جایگاه فعلی بازیکن در تورنمنت */}
          {leaderboard?.myEntry && (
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
                  <RankNumberBadge rank={leaderboard.myEntry.rank} />
                  <AvatarFrame
                    frameId={leaderboard.myEntry.avatarFrameId}
                    collectorAvatarId={leaderboard.myEntry.collectorAvatarId}
                    sizeClass="h-9 w-9"
                  >
                    {leaderboard.myEntry.avatarHeroId || leaderboard.myEntry.fallbackHeroId ? (
                      <SmoothImage
                        src={getCharacterPortraitUrl(
                          (leaderboard.myEntry.avatarHeroId || leaderboard.myEntry.fallbackHeroId)!,
                        )}
                        alt={leaderboard.myEntry.username}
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
                    <div className="text-[10px] font-bold text-[#38BDF8] tracking-wide">
                      جایگاه فعلی شما در تورنمنت
                    </div>
                    <div className="flex items-center gap-2 min-w-0 mt-0.5">
                      <span className="font-display text-sm text-[#F1EFEA] truncate leading-tight">
                        {leaderboard.myEntry.username}
                      </span>
                      <LeagueBadge trophies={leaderboard.myEntry.trophies} compact />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#090B10]/85 border border-[#E6A83A]/55 text-[#FDE68A] text-xs font-bold game-num shrink-0">
                  <GameIcon name="trophy" className="h-4 w-4 text-[#E6A83A]" />
                  <span>{formatFaNumber(leaderboard.myEntry.bestWins)} برد</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </ConsolePageShell>
  );
}
