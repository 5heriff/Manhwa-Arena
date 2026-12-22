import { useState } from 'react';
import {
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  PVE_STAGES,
  type PveStageDef,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS } from '../arena/constants';
import { SmartImage } from '../common/SmartImage';
import { ConsolePageShell, GameButton, GameIcon } from '../game-ui';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';

interface PveTowerModalProps {
  maxStageUnlocked: number;
  connected: boolean;
  onStartStage: (stage: number) => void;
  onClose: () => void;
}

export function PveTowerModal({
  maxStageUnlocked,
  connected,
  onStartStage,
  onClose,
}: PveTowerModalProps) {
  const safeUnlocked = Math.max(1, Math.min(PVE_STAGES.length, maxStageUnlocked));
  const completedCount = Math.min(PVE_STAGES.length, Math.max(0, maxStageUnlocked - 1));

  const [selectedStageNum, setSelectedStageNum] = useState<number>(safeUnlocked);
  const selectedStage: PveStageDef =
    PVE_STAGES.find((s) => s.stage === selectedStageNum) ?? PVE_STAGES[0]!;

  const isSelectedLocked = selectedStage.stage > Math.max(1, maxStageUnlocked);
  const isSelectedCompleted = selectedStage.stage < Math.max(1, maxStageUnlocked);

  return (
    <ConsolePageShell
      title="برج چالش"
      ghostTitle="برج"
      icon={<GameIcon name="tower" className="h-5 w-5 text-[#E6A83A]" />}
      mood="tower"
      subtitle={
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 bg-[#181E2B] border border-[#262F42] text-[10px] font-bold text-[#FDE68A] game-num">
            طبقه {formatFaNumber(Math.max(1, maxStageUnlocked))}/{formatFaNumber(PVE_STAGES.length)}
          </span>
          <span className="px-2 py-0.5 bg-[#091F18] border border-[#10B981]/45 text-[10px] font-bold text-[#10B981] game-num">
            فتح‌شده: {formatFaNumber(completedCount)}
          </span>
        </div>
      }
      onClose={onClose}
      contentClassName="p-4 gap-3"
    >
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-4 overflow-hidden">
        {/* ستون راست: نقشه/لیست طبقات برج */}
        <div className="col-span-12 md:col-span-5 min-h-0 flex flex-col gap-2 overflow-hidden">
          <div className="shrink-0 text-xs font-bold text-[#96A0B5] px-1">
            طبقات برج داستانی
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-2 pl-1">
            {PVE_STAGES.map((stageDef) => {
              const isLocked = stageDef.stage > Math.max(1, maxStageUnlocked);
              const isCurrent = stageDef.stage === Math.max(1, maxStageUnlocked);
              const isCompleted = stageDef.stage < Math.max(1, maxStageUnlocked);
              const isSelected = stageDef.stage === selectedStage.stage;

              return (
                <button
                  key={stageDef.stage}
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setSelectedStageNum(stageDef.stage);
                  }}
                  className={[
                    'w-full px-3.5 py-3 border text-right flex items-center justify-between gap-3 transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#161B26] border-[#E6A83A] border-r-4 border-r-[#E6A83A]'
                      : isLocked
                        ? 'bg-[#0D111A] border-[#262F42] opacity-65 hover:opacity-85'
                        : 'bg-[#11151E] border-[#262F42] hover:border-[#38445C]',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={[
                        'h-10 w-10 border flex items-center justify-center shrink-0 font-display text-lg',
                        stageDef.isBoss
                          ? 'bg-[#221614] border-[#E6A83A] text-[#FDE68A]'
                          : isCurrent
                            ? 'bg-[#0F1D2E] border-[#38BDF8] text-[#38BDF8]'
                            : isCompleted
                              ? 'bg-[#091F18] border-[#10B981]/60 text-[#10B981]'
                              : 'bg-[#090B10] border-[#262F42] text-[#647087]',
                      ].join(' ')}
                    >
                      {formatFaNumber(stageDef.stage)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#F1EFEA] truncate">
                          {stageDef.titleFa}
                        </span>
                        {stageDef.isBoss && (
                          <span className="text-[9px] font-bold px-1.5 py-[1px] bg-[#E6A83A]/20 border border-[#E6A83A]/60 text-[#FDE68A] shrink-0">
                            باس
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#96A0B5] mt-0.5 game-num">
                        سطح حریف: {formatFaNumber(stageDef.enemyLevel)}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#647087]">
                        <GameIcon name="lock" className="h-3.5 w-3.5 text-[#647087]" />
                        قفل
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#10B981]">
                        <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
                        فتح‌شده
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#38BDF8]">
                        آماده
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ستون چپ: جزئیات کامل طبقه انتخاب‌شده + ترکیب دشمن + جوایز + CTA */}
        <section className="col-span-12 md:col-span-7 min-h-0 flex flex-col justify-between gap-4 bg-[#11151E] border border-[#262F42] p-5 overflow-hidden">
          <div className="space-y-4 overflow-y-auto scroll-contain min-h-0">
            <div className="flex items-start justify-between gap-3 border-b border-[#262F42] pb-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#181E2B] border border-[#38445C] text-[10px] font-bold text-[#38BDF8] game-num">
                    {selectedStage.isBoss
                      ? `باس نهایی — طبقه ${formatFaNumber(selectedStage.stage)}`
                      : `طبقه ${formatFaNumber(selectedStage.stage)}`}
                  </span>
                  {isSelectedCompleted && (
                    <span className="px-2 py-0.5 bg-[#091F18] border border-[#10B981]/50 text-[10px] font-bold text-[#10B981]">
                      فتح‌شده
                    </span>
                  )}
                </div>
                <h3 className="font-display text-3xl text-[#F1EFEA] pt-1">
                  {selectedStage.titleFa}
                </h3>
                <p className="text-xs text-[#96A0B5] leading-relaxed">
                  {selectedStage.subtitleFa}
                </p>
              </div>
              <div className="bg-[#0D111A] border border-[#E11D48]/40 px-3 py-2 text-center shrink-0">
                <div className="text-[9.5px] text-[#96A0B5]">سطح دشمن</div>
                <div className="text-lg font-extrabold game-num text-[#FDA4AF]">
                  سطح {formatFaNumber(selectedStage.enemyLevel)}
                </div>
              </div>
            </div>

            {/* ترکیب تیم دشمن */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#F1EFEA]">ترکیب تیم حریف</div>
              <div className="grid grid-cols-3 gap-3">
                {selectedStage.enemies.map((enemy) => {
                  const def = CHARACTER_BY_ID.get(enemy.characterId);
                  const factionIcon = def ? FACTION_VISUALS[def.faction].icon : 'swords';
                  return (
                    <div
                      key={enemy.characterId}
                      className="bg-[#0D111A] border border-[#262F42] overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-[#181E2B] overflow-hidden">
                        <SmartImage
                          src={getCharacterPortraitUrl(enemy.characterId)}
                          alt={def?.nameFa ?? enemy.characterId}
                          className={[
                            'w-full h-full object-cover object-top',
                            isSelectedLocked ? 'grayscale opacity-65' : '',
                          ].join(' ')}
                          fallback={
                            <div className="h-full w-full flex items-center justify-center">
                              <GameIcon name={factionIcon} className="h-8 w-8 text-[#647087]" />
                            </div>
                          }
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-[#090B10]/90 border border-[#262F42] text-[9.5px] game-num text-[#F1EFEA]">
                          سطح {formatFaNumber(enemy.level)}
                        </span>
                      </div>
                      <div className="px-2.5 py-2 text-center">
                        <div className="text-[11px] font-bold text-[#F1EFEA] truncate">
                          {def?.nameFa ?? enemy.characterId}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* جوایز پیروزی */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#F1EFEA]">جوایز پیروزی</div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="px-3 py-2 bg-[#0D111A] border border-[#262F42] flex items-center gap-2 text-xs font-bold text-[#FDE68A] game-num">
                  <GameIcon name="gold" className="h-4 w-4 text-[#E6A83A]" />
                  <span>{formatFaNumber(selectedStage.rewards.gold)} سکه</span>
                </div>
                {selectedStage.rewards.crystals && (
                  <div className="px-3 py-2 bg-[#0D111A] border border-[#262F42] flex items-center gap-2 text-xs font-bold text-[#E0F2FE] game-num">
                    <GameIcon name="crystal" className="h-4 w-4 text-[#38BDF8]" />
                    <span>{formatFaNumber(selectedStage.rewards.crystals)} کریستال</span>
                  </div>
                )}
                {selectedStage.rewards.chestType && (
                  <div className="px-3 py-2 bg-[#0D111A] border border-[#E6A83A]/45 flex items-center gap-2 text-xs font-bold text-[#F1EFEA]">
                    <GameIcon name="gift" className="h-4 w-4 text-[#E6A83A]" />
                    <span>{CHEST_LABELS_FA[selectedStage.rewards.chestType]}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0 space-y-2.5 pt-2 border-t border-[#262F42]">
            <div className="flex items-center justify-between text-[10px] text-[#96A0B5]">
              <span className="inline-flex items-center gap-1.5">
                <GameIcon name="bulb" className="h-3.5 w-3.5 text-[#E6A83A]" />
                <span>در برج چالش کاپ رتبه‌بندی کم یا زیاد نمی‌شود.</span>
              </span>
              <span className="text-[#F1EFEA] font-bold">تیم فعال شما وارد نبرد می‌شود</span>
            </div>

            <GameButton
              variant={isSelectedLocked || !connected ? 'stone' : 'gold'}
              size="lg"
              fullWidth
              disabled={isSelectedLocked || !connected}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onStartStage(selectedStage.stage);
                onClose();
              }}
            >
              {isSelectedLocked ? (
                <>
                  <GameIcon name="lock" className="h-4 w-4" />
                  <span>برای باز کردن، طبقه قبل را فتح کنید</span>
                </>
              ) : !connected ? (
                <span>قطع ارتباط با سرور</span>
              ) : (
                <>
                  <GameIcon name="swords" className="h-4 w-4" />
                  <span>
                    {selectedStage.isBoss
                      ? 'شروع نبرد با باس'
                      : isSelectedCompleted
                        ? 'تکرار نبرد'
                        : 'شروع نبرد'}
                  </span>
                </>
              )}
            </GameButton>
          </div>
        </section>
      </div>
    </ConsolePageShell>
  );
}
