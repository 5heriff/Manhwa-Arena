import { useEffect, useState } from 'react';
import { useRetentionStore } from '../../store/retentionStore';
import { soundManager } from '../../utils/soundManager';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

interface QuestsModalProps {
  onClose: () => void;
}

function formatCountdown(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function QuestsModal({ onClose }: QuestsModalProps) {
  const questsData = useRetentionStore((s) => s.questsData);
  const isLoading = useRetentionStore((s) => s.isLoading);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const claimQuest = useRetentionStore((s) => s.claimQuest);

  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="w-full max-w-[760px] max-h-[500px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-amber-500/25">
          <div className="flex items-center gap-2.5">
            <GameIcon name="scroll" className="h-6 w-6" />
            <div>
              <h2 className="text-sm font-black text-amber-200 game-title-stroke">
                مأموریت‌های روزانه
              </h2>
              {questsData?.expiresAt && (
                <div className="text-[10px] text-amber-100/70 font-bold mt-0.5 flex items-center gap-1.5">
                  <span>زمان باقی‌مانده تا ریست:</span>
                  <span dir="ltr" className="game-num text-amber-300">
                    {formatCountdown(questsData.expiresAt, nowMs)}
                  </span>
                </div>
              )}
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

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
          {isLoading && !questsData && (
            <div className="py-12 text-center text-xs text-neutral-300">
              در حال بارگذاری مأموریت‌ها...
            </div>
          )}

          {questsData?.quests.map((q) => {
            const percent = Math.min(100, Math.round((q.progress / Math.max(1, q.targetValue)) * 100));
            return (
              <div
                key={q.id}
                className={[
                  'p-3 border flex items-center gap-3',
                  q.claimed
                    ? 'bg-emerald-950/25 border-emerald-500/25 opacity-75'
                    : q.canClaim
                      ? 'bg-amber-900/25 border-amber-400/60 shadow-[0_0_18px_rgba(251,191,36,0.18)]'
                      : 'bg-[#171625]/90 border-white/10',
                ].join(' ')}
                style={{
                  clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                }}
              >
                <div className="h-11 w-11 shrink-0 rounded-lg bg-black/50 border border-amber-400/30 flex items-center justify-center">
                  <GameIcon name={q.icon} className="h-6 w-6" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-amber-50 game-title-stroke truncate">
                      {q.titleFa}
                    </h3>
                    <div className="flex items-center gap-2 shrink-0 text-[10px] font-black">
                      <span className="text-amber-300 game-num inline-flex items-center gap-0.5">
                        <GameIcon name="gold" className="h-3.5 w-3.5" /> {q.rewardGold.toLocaleString('fa-IR')}
                      </span>
                      <span className="text-violet-300 game-num inline-flex items-center gap-0.5">
                        <GameIcon name="star" className="h-3.5 w-3.5" /> {q.rewardPassXp.toLocaleString('fa-IR')} XP
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-neutral-300 mt-0.5 truncate">{q.descriptionFa}</p>

                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-2.5 rounded-full bg-black/75 border border-amber-500/30 overflow-hidden">
                      <div
                        className={[
                          'h-full transition-all duration-300',
                          q.completed
                            ? 'bg-gradient-to-l from-emerald-300 via-emerald-500 to-teal-600'
                            : 'bg-gradient-to-l from-amber-300 via-amber-500 to-orange-600',
                        ].join(' ')}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span dir="ltr" className="text-[10px] game-num text-amber-100 min-w-[54px] text-left">
                      {q.progress}/{q.targetValue}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 w-[116px]">
                  {q.claimed ? (
                    <GameButton variant="stone" size="xs" fullWidth disabled>
                      دریافت شد ✓
                    </GameButton>
                  ) : q.canClaim ? (
                    <GameButton
                      variant="emerald"
                      size="sm"
                      fullWidth
                      disabled={isBusy}
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        void claimQuest(q.id);
                      }}
                    >
                      دریافت جایزه
                    </GameButton>
                  ) : (
                    <GameButton variant="stone" size="xs" fullWidth disabled>
                      در حال انجام
                    </GameButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </GamePanel>
    </div>
  );
}
