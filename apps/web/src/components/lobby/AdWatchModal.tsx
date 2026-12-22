import { useEffect, useState } from 'react';
import { formatFaNumber } from '../../utils/format';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

interface AdWatchModalProps {
  durationSec: number;
  titleFa: string;
  rewardLabelFa: string;
  isBusy: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

export function AdWatchModal({
  durationSec,
  titleFa,
  rewardLabelFa,
  isBusy,
  onComplete,
  onCancel,
}: AdWatchModalProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(0);
    const id = setInterval(() => {
      setElapsed((prev) => {
        if (prev >= durationSec) {
          clearInterval(id);
          return durationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [durationSec]);

  const finished = elapsed >= durationSec;
  const percent = Math.min(100, Math.round((elapsed / Math.max(1, durationSec)) * 100));

  return (
    <div className="ui-backdrop-in absolute inset-0 z-[80] bg-[#06040d]/85 flex items-center justify-center p-4">
      <GamePanel
        variant="arcane"
        chamfer="lg"
        className="ui-modal-pop w-full max-w-sm"
        contentClassName="p-5 text-center space-y-4"
      >
        <div className="mx-auto h-14 w-14 rounded-full bg-violet-950 border-2 border-amber-400 flex items-center justify-center">
          <GameIcon name={finished ? 'gift' : 'play'} className="h-7 w-7" />
        </div>

        <div>
          <h3 className="text-sm font-black text-amber-200 game-title-stroke">{titleFa}</h3>
          <p className="text-[11px] text-neutral-300 mt-1">
            جایزه پس از پایان پخش: <span className="text-emerald-300 font-black">{rewardLabelFa}</span>
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="h-3 rounded-full bg-black/80 border border-amber-400/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-amber-300 via-violet-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="text-[10px] game-num text-amber-200">
            {finished
              ? 'پخش کامل شد! جایزه آماده دریافت است.'
              : `در حال پخش تبلیغ شبیه‌سازی‌شده... ${formatFaNumber(durationSec - elapsed)} ثانیه`}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <GameButton
            variant="emerald"
            size="sm"
            fullWidth
            disabled={!finished || isBusy}
            onClick={onComplete}
          >
            دریافت جایزه
          </GameButton>
          <GameButton variant="stone" size="sm" disabled={isBusy} onClick={onCancel}>
            انصراف
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}
