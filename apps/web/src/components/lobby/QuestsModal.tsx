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
  const claimableCount = quests.filter((q) => q.canClaim).length;
  const completionPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <ConsolePageShell
      title="مأموریت‌های روزانه"
      ghostTitle="مأموریت"
      icon={<GameIcon name="scroll" className="h-5 w-5 text-[#E6A83A]" />}
      subtitle={
        totalCount > 0 ? (
          <span className="px-2 py-0.5 bg-[#181E2B] border border-[#262F42] text-[10px] font-bold text-[#96A0B5] game-num">
            {formatFaNumber(completedCount)}/{formatFaNumber(totalCount)} تکمیل
          </span>
        ) : undefined
      }
      showResources
      onClose={onClose}
      contentClassName="p-4 gap-3.5"
    >
      {/* نوار خلاصه وضعیت و شمارش معکوس ریست روزانه */}
      <div className="shrink-0 bg-[#11151E] border border-[#262F42] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 bg-[#181E2B] border border-[#38445C] flex items-center justify-center shrink-0">
              <GameIcon name="target" className="h-5 w-5 text-[#38BDF8]" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#F1EFEA]">
                پیشرفت روزانه شما
              </div>
              <div className="text-[10px] text-[#96A0B5] mt-0.5">
                {claimableCount > 0 ? (
                  <span className="text-[#10B981] font-bold">
                    {formatFaNumber(claimableCount)} جایزه آماده دریافت است
                  </span>
                ) : (
                  'با تکمیل مأموریت‌ها سکه و امتیاز گذرنامه فصل دریافت کنید'
                )}
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2.5">
            <div className="w-[180px] h-2 bg-[#090B10] border border-[#262F42] overflow-hidden">
              <div
                className="h-full transition-[width] duration-300"
                style={{
                  width: `${completionPercent}%`,
                  backgroundColor: completionPercent === 100 ? '#10B981' : '#38BDF8',
                }}
              />
            </div>
            <span className="text-[11px] game-num text-[#F1EFEA]">
              {formatFaNumber(completionPercent)}٪
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {questsData?.expiresAt && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0D111A] border border-[#262F42] text-[10.5px]">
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
            <GameIcon name="sparkle" className="h-3.5 w-3.5 text-[#96A0B5]" />
            <span>بروزرسانی</span>
          </GameButton>
        </div>
      </div>

      {/* بدنه اصلی: حالت لودینگ، خطا با تلاش مجدد، یا شبکه کارت‌ها */}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-contain">
        {isLoading && quests.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
            <div className="h-10 w-10 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
            <span className="text-xs font-bold">در حال بارگذاری مأموریت‌های روزانه...</span>
          </div>
        ) : error && quests.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-4">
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
          <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-4">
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-2">
            {quests.map((q) => {
              const target = Math.max(1, q.targetValue);
              const percent = Math.min(100, Math.round((q.progress / target) * 100));
              const isReady = q.canClaim && !q.claimed;

              return (
                <article
                  key={q.id}
                  className={[
                    'relative bg-[#11151E] border p-4 flex flex-col justify-between gap-4 transition-colors',
                    q.claimed
                      ? 'border-[#10B981]/30 opacity-75'
                      : isReady
                        ? 'border-[#E6A83A]/75 bg-[#161A24]'
                        : 'border-[#262F42] hover:border-[#38445C]',
                  ].join(' ')}
                  style={{
                    clipPath:
                      'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
                  }}
                >
                  {/* خط شاخص رنگی بالایی */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                    style={{
                      backgroundColor: q.claimed
                        ? '#10B981'
                        : isReady
                          ? '#E6A83A'
                          : '#38BDF8',
                      opacity: q.claimed ? 0.55 : isReady ? 1 : 0.65,
                    }}
                  />

                  <div className="space-y-3">
                    {/* آیکون + عنوان + وضعیت */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-11 w-11 shrink-0 bg-[#181E2B] border border-[#38445C] flex items-center justify-center">
                          <GameIcon
                            name={q.icon}
                            className={
                              isReady
                                ? 'h-6 w-6 text-[#E6A83A]'
                                : q.claimed
                                  ? 'h-6 w-6 text-[#10B981]'
                                  : 'h-6 w-6 text-[#38BDF8]'
                            }
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs font-bold text-[#F1EFEA] leading-snug">
                            {q.titleFa}
                          </h3>
                          <span
                            className={[
                              'inline-block mt-1 text-[9.5px] font-bold',
                              q.claimed
                                ? 'text-[#10B981]'
                                : isReady
                                  ? 'text-[#E6A83A]'
                                  : 'text-[#96A0B5]',
                            ].join(' ')}
                          >
                            {q.claimed
                              ? 'تکمیل و دریافت شده'
                              : isReady
                                ? 'آماده دریافت جایزه'
                                : 'در حال انجام'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#96A0B5] leading-relaxed min-h-[34px]">
                      {q.descriptionFa}
                    </p>

                    {/* نوار پیشرفت */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[#647087] font-medium">پیشرفت</span>
                        <span className="game-num text-[#F1EFEA]">
                          {formatFaNumber(q.progress)} / {formatFaNumber(q.targetValue)}
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[#090B10] border border-[#262F42] overflow-hidden">
                        <div
                          className="h-full transition-[width] duration-300"
                          style={{
                            width: `${percent}%`,
                            backgroundColor:
                              isReady || q.claimed ? '#10B981' : '#38BDF8',
                          }}
                        />
                      </div>
                    </div>

                    {/* نمایش شفاف جوایز */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10.5px]">
                        <span className="inline-flex items-center gap-1 text-[#96A0B5]">
                          <GameIcon name="gold" className="h-3.5 w-3.5 text-[#E6A83A]" />
                          <span>سکه</span>
                        </span>
                        <span className="game-num text-[#FDE68A]">
                          +{formatFaNumber(q.rewardGold)}
                        </span>
                      </div>

                      <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10.5px]">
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
                  <div className="pt-1">
                    {q.claimed ? (
                      <GameButton variant="stone" size="sm" fullWidth disabled>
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
        )}
      </div>

      {/* نوار راهنمای پایین */}
      <div className="shrink-0 pt-2.5 border-t border-[#262F42] flex items-center justify-between text-[10px] text-[#647087]">
        <span>مأموریت‌های روزانه هر ۲۴ ساعت به‌صورت خودکار بازنشانی می‌شوند.</span>
        <span className="text-[#96A0B5]">تمام پیشرفت‌ها در نبردهای رتبه‌بندی و برج چالش ثبت می‌شوند.</span>
      </div>
    </ConsolePageShell>
  );
}
