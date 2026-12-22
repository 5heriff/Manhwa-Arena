import { useEffect } from 'react';
import { useRetentionStore } from '../../store/retentionStore';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { ConsolePageShell, CountdownText, GameButton, GameIcon } from '../game-ui';

interface QuestsModalProps {
  onClose: () => void;
}

export function QuestsModal({ onClose }: QuestsModalProps) {
  const questsData = useRetentionStore((s) => s.questsData);
  const isLoading = useRetentionStore((s) => s.isLoadingQuests);
  const error = useRetentionStore((s) => s.questsError);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const loadQuests = useRetentionStore((s) => s.loadQuests);
  const claimQuest = useRetentionStore((s) => s.claimQuest);

  useEffect(() => {
    void loadQuests();
  }, [loadQuests]);

  const quests = questsData?.quests ?? [];
  const totalCount = quests.length;
  const completedCount = quests.filter((q) => q.completed || q.claimed).length;
  const claimedCount = quests.filter((q) => q.claimed).length;
  const claimableCount = quests.filter((q) => q.canClaim).length;
  const completionPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const totalGoldPossible = quests.reduce((sum, q) => sum + q.rewardGold, 0);
  const earnedGold = quests
    .filter((q) => q.claimed)
    .reduce((sum, q) => sum + q.rewardGold, 0);
  const totalXpPossible = quests.reduce((sum, q) => sum + q.rewardPassXp, 0);
  const earnedXp = quests
    .filter((q) => q.claimed)
    .reduce((sum, q) => sum + q.rewardPassXp, 0);

  return (
    <ConsolePageShell
      title="مأموریت‌های روزانه"
      ghostTitle="مأموریت"
      icon={<GameIcon name="scroll" className="h-5 w-5 text-[#38BDF8]" />}
      mood="quests"
      subtitle={
        totalCount > 0 ? (
          <span className="px-2 py-0.5 bg-[#0F1D2E] border border-[#38BDF8]/40 text-[10px] font-bold text-[#7DD3FC] game-num">
            {formatFaNumber(completedCount)}/{formatFaNumber(totalCount)} تکمیل
          </span>
        ) : undefined
      }
      showResources
      onClose={onClose}
      contentClassName="p-4 gap-3.5"
    >
      {/* نوار خلاصه وضعیت سیستم و شمارش معکوس ریست روزانه */}
      <div
        className="shrink-0 game-card-surface system-corners border border-[#38BDF8]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-4"
        style={{
          ['--corner-color' as string]: 'rgba(56, 189, 248, 0.55)',
          background:
            'radial-gradient(ellipse 46% 140% at 88% 50%, rgba(56, 189, 248, 0.16) 0%, transparent 66%), linear-gradient(180deg, rgba(18, 28, 44, 0.92) 0%, rgba(11, 16, 26, 0.96) 100%)',
        }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 bg-[#0F1D2E] border border-[#38BDF8]/55 flex items-center justify-center shrink-0">
              <GameIcon name="target" className="h-5 w-5 text-[#38BDF8]" />
            </div>
            <div>
              <div className="text-[11.5px] font-bold text-[#F1EFEA]">
                پنجره مأموریت‌های روزانه سیستم
              </div>
              <div className="text-[10px] text-[#96A0B5] mt-0.5">
                {claimableCount > 0 ? (
                  <span className="text-[#FDE68A] font-bold">
                    {formatFaNumber(claimableCount)} جایزه آماده دریافت است
                  </span>
                ) : (
                  'با تکمیل مأموریت‌ها سکه و امتیاز گذرنامه فصل دریافت کنید'
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {questsData?.expiresAt && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#090E18] border border-[#2B354B] text-[10.5px]">
              <GameIcon name="clock" className="h-3.5 w-3.5 text-[#E6A83A]" />
              <span className="text-[#96A0B5] font-medium">ریست بعدی:</span>
              <CountdownText
                targetIso={questsData.expiresAt}
                className="game-num text-[#FDE68A]"
              />
            </div>
          )}
          <GameButton
            variant="stone"
            size="xs"
            disabled={isLoading}
            onClick={() => {
              soundManager.playSfx('ui_click');
              void loadQuests();
            }}
          >
            <GameIcon name="sparkle" className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>بروزرسانی</span>
          </GameButton>
        </div>
      </div>

      {/* بدنه اصلی: حالت لودینگ، خطا با تلاش مجدد، یا شبکه پنجره‌های مأموریت سیستم */}
      <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-y-auto scroll-contain">
        {isLoading && quests.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
            <div className="h-10 w-10 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
            <span className="text-xs font-bold">در حال بارگذاری مأموریت‌های روزانه...</span>
          </div>
        ) : error && quests.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
            <div className="h-12 w-12 bg-[#1B1015] border border-[#E11D48]/50 flex items-center justify-center">
              <GameIcon name="ban" className="h-6 w-6 text-[#E11D48]" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#FFE4E6]">
                دریافت مأموریت‌ها ناموفق بود
              </div>
              <p className="text-xs text-[#96A0B5] max-w-sm">{error}</p>
            </div>
            <GameButton
              variant="gold"
              size="sm"
              onClick={() => {
                soundManager.playSfx('ui_click');
                void loadQuests();
              }}
            >
              تلاش مجدد
            </GameButton>
          </div>
        ) : quests.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
            <GameIcon name="scroll" className="h-10 w-10 text-[#647087]" />
            <div className="text-xs font-bold text-[#96A0B5]">
              در حال حاضر مأموریت فعالی ثبت نشده است.
            </div>
            <GameButton
              variant="stone"
              size="sm"
              onClick={() => {
                soundManager.playSfx('ui_click');
                void loadQuests();
              }}
            >
              تلاش مجدد
            </GameButton>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {quests.map((q) => {
                const target = Math.max(1, q.targetValue);
                const percent = Math.min(100, Math.round((q.progress / target) * 100));
                const isReady = q.canClaim && !q.claimed;

                const cornerColor = q.claimed
                  ? 'rgba(16, 185, 129, 0.55)'
                  : isReady
                    ? 'rgba(230, 168, 58, 0.80)'
                    : 'rgba(56, 189, 248, 0.58)';

                const cardBg = q.claimed
                  ? 'radial-gradient(ellipse 80% 42% at 50% 0%, rgba(16, 185, 129, 0.16) 0%, transparent 72%), linear-gradient(180deg, rgba(16, 28, 28, 0.92) 0%, rgba(11, 16, 22, 0.96) 100%)'
                  : isReady
                    ? 'radial-gradient(ellipse 82% 46% at 50% 0%, rgba(230, 168, 58, 0.24) 0%, transparent 72%), linear-gradient(180deg, rgba(36, 30, 20, 0.94) 0%, rgba(15, 16, 23, 0.97) 100%)'
                    : 'radial-gradient(ellipse 80% 42% at 50% 0%, rgba(56, 189, 248, 0.18) 0%, transparent 72%), linear-gradient(180deg, rgba(20, 28, 44, 0.92) 0%, rgba(11, 15, 24, 0.96) 100%)';

                return (
                  <article
                    key={q.id}
                    className={[
                      'relative min-h-[258px] game-card-surface system-corners border p-4 flex flex-col justify-between gap-4 overflow-hidden transition-colors',
                      q.claimed
                        ? 'border-[#10B981]/45'
                        : isReady
                          ? 'border-[#E6A83A]/75'
                          : 'border-[#38BDF8]/35 hover:border-[#38BDF8]/60',
                    ].join(' ')}
                    style={{
                      ['--corner-color' as string]: cornerColor,
                      background: cardBg,
                    }}
                  >
                    {/* خط شاخص رنگی بالایی */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                      style={{
                        background: q.claimed
                          ? 'linear-gradient(90deg, transparent, #10B981, transparent)'
                          : isReady
                            ? 'linear-gradient(90deg, transparent, #E6A83A, #FDE68A, #E6A83A, transparent)'
                            : 'linear-gradient(90deg, transparent, #38BDF8, transparent)',
                      }}
                    />

                    {/* مُهر مورب «تکمیل شد» برای مأموریت‌های دریافت‌شده */}
                    {q.claimed && (
                      <div className="pointer-events-none absolute top-3.5 left-2.5 z-20">
                        <span className="quest-completed-stamp">تکمیل شد</span>
                      </div>
                    )}

                    <div className="relative z-10 space-y-3">
                      {/* آیکون + عنوان + وضعیت */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={[
                              'h-12 w-12 shrink-0 border flex items-center justify-center',
                              isReady
                                ? 'bg-[#291F0F] border-[#E6A83A]/70'
                                : q.claimed
                                  ? 'bg-[#09241C] border-[#10B981]/55'
                                  : 'bg-[#0F1D2E] border-[#38BDF8]/50',
                            ].join(' ')}
                          >
                            <GameIcon
                              name={q.icon}
                              className={
                                isReady
                                  ? 'h-6 w-6 text-[#FDE68A]'
                                  : q.claimed
                                    ? 'h-6 w-6 text-[#34D399]'
                                    : 'h-6 w-6 text-[#38BDF8]'
                              }
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-bold text-[#F1EFEA] leading-snug">
                              {q.titleFa}
                            </h3>
                            <span
                              className={[
                                'inline-block mt-1 text-[10px] font-bold',
                                q.claimed
                                  ? 'text-[#34D399]'
                                  : isReady
                                    ? 'text-[#FDE68A]'
                                    : 'text-[#7DD3FC]',
                              ].join(' ')}
                            >
                              {q.claimed
                                ? 'پاداش دریافت شد'
                                : isReady
                                  ? 'آماده دریافت جایزه'
                                  : 'در حال انجام'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#B4BECE] leading-relaxed min-h-[38px]">
                        {q.descriptionFa}
                      </p>

                      {/* نوار پیشرفت */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px]">
                          <span className="text-[#8FA0BA] font-medium">پیشرفت</span>
                          <span className="game-num text-[#F1EFEA]">
                            {formatFaNumber(q.progress)} / {formatFaNumber(q.targetValue)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-[#080B12] border border-[#2B354B] overflow-hidden">
                          <div
                            className="h-full transition-[width] duration-300"
                            style={{
                              width: `${percent}%`,
                              background:
                                q.claimed
                                  ? 'linear-gradient(90deg, #059669, #34D399)'
                                  : isReady
                                    ? 'linear-gradient(90deg, #B86D14, #FDE68A)'
                                    : 'linear-gradient(90deg, #0284C7, #38BDF8)',
                            }}
                          />
                        </div>
                      </div>

                      {/* نمایش شفاف جوایز */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="bg-[#0B0F18]/90 border border-[#2B354B] px-2.5 py-2 flex items-center justify-between text-[10.5px]">
                          <span className="inline-flex items-center gap-1 text-[#96A0B5]">
                            <GameIcon name="gold" className="h-3.5 w-3.5 text-[#E6A83A]" />
                            <span>سکه</span>
                          </span>
                          <span className="game-num text-[#FDE68A]">
                            +{formatFaNumber(q.rewardGold)}
                          </span>
                        </div>

                        <div className="bg-[#0B0F18]/90 border border-[#2B354B] px-2.5 py-2 flex items-center justify-between text-[10.5px]">
                          <span className="inline-flex items-center gap-1 text-[#96A0B5]">
                            <GameIcon name="star" className="h-3.5 w-3.5 text-[#38BDF8]" />
                            <span>امتیاز فصل</span>
                          </span>
                          <span className="game-num text-[#E0F2FE]">
                            +{formatFaNumber(q.rewardPassXp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* دکمه اکشن */}
                    <div className="relative z-10 pt-1">
                      {q.claimed ? (
                        <GameButton variant="stone" size="sm" fullWidth disabled disabledTone="readable">
                          <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
                          <span>دریافت شد</span>
                        </GameButton>
                      ) : isReady ? (
                        <GameButton
                          variant="gold"
                          size="sm"
                          fullWidth
                          disabled={isBusy}
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void claimQuest(q.id);
                          }}
                        >
                          <GameIcon name="gift" className="h-4 w-4" />
                          <span>دریافت جایزه</span>
                        </GameButton>
                      ) : (
                        <GameButton variant="stone" size="sm" fullWidth disabled>
                          <span className="game-num">{formatFaNumber(percent)}٪ تکمیل شده</span>
                        </GameButton>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* کارت خلاصه پاداش و وضعیت روزانه برای تعادل کامل صفحه */}
            <div
              className="mt-auto shrink-0 game-card-surface system-corners border border-[#2B354B] p-4 flex flex-col gap-3"
              style={{
                ['--corner-color' as string]: completionPercent === 100
                  ? 'rgba(16, 185, 129, 0.65)'
                  : 'rgba(56, 189, 248, 0.45)',
                background:
                  'radial-gradient(ellipse 42% 140% at 88% 50%, rgba(16, 185, 129, 0.14) 0%, transparent 66%), radial-gradient(ellipse 42% 140% at 14% 50%, rgba(230, 168, 58, 0.12) 0%, transparent 68%), linear-gradient(180deg, rgba(19, 26, 39, 0.92) 0%, rgba(10, 14, 23, 0.96) 100%)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 bg-[#0F1D2E] border border-[#38BDF8]/45 flex items-center justify-center shrink-0">
                    <GameIcon name="trophy" className="h-5 w-5 text-[#E6A83A]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F1EFEA]">
                      خلاصه پاداش امروز
                    </div>
                    <div className="text-[10.5px] text-[#96A0B5] game-num">
                      {formatFaNumber(claimedCount)} از {formatFaNumber(totalCount)} مأموریت دریافت شده
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#090D16] border border-[#E6A83A]/40 game-num">
                    <GameIcon name="gold" className="h-4 w-4 text-[#E6A83A]" />
                    <span className="text-[#FDE68A] font-bold">{formatFaNumber(earnedGold)}</span>
                    <span className="text-[#647087]">/</span>
                    <span className="text-[#96A0B5]">{formatFaNumber(totalGoldPossible)} سکه</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#090D16] border border-[#38BDF8]/40 game-num">
                    <GameIcon name="star" className="h-4 w-4 text-[#38BDF8]" />
                    <span className="text-[#E0F2FE] font-bold">{formatFaNumber(earnedXp)}</span>
                    <span className="text-[#647087]">/</span>
                    <span className="text-[#96A0B5]">{formatFaNumber(totalXpPossible)} امتیاز فصل</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-3 bg-[#080B12] border border-[#2B354B] overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-300"
                    style={{
                      width: `${completionPercent}%`,
                      background:
                        completionPercent === 100
                          ? 'linear-gradient(90deg, #059669 0%, #34D399 100%)'
                          : 'linear-gradient(90deg, #0284C7 0%, #38BDF8 65%, #6EE7B7 100%)',
                    }}
                  />
                </div>
                <span className="text-xs font-extrabold game-num text-[#F1EFEA] min-w-[40px] text-left">
                  {formatFaNumber(completionPercent)}٪
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* نوار راهنمای پایین */}
      <div className="shrink-0 pt-2.5 border-t border-[#262F42] flex items-center justify-between text-[10px] text-[#7D8AA2]">
        <span>مأموریت‌های روزانه هر ۲۴ ساعت به‌صورت خودکار بازنشانی می‌شوند.</span>
        <span className="text-[#96A0B5]">تمام پیشرفت‌ها در نبردهای رتبه‌بندی و برج چالش ثبت می‌شوند.</span>
      </div>
    </ConsolePageShell>
  );
}
