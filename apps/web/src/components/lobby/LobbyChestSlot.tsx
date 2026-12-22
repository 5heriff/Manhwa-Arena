import {
  CHEST_LABELS_FA,
  type ChestType,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { getChestImageUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon } from '../game-ui';
import { useShopStore } from '../../store/shopStore';

interface LobbyChestSlotProps {
  slotIdx: number;
  chest?: UserProfileDTO['chests'][number];
  now: number;
  isBusy: boolean;
  hasUnlockingChest: boolean;
  onStartUnlock: (slotIdx: number) => void;
  onOpenChest: (slotIdx: number, instant: boolean) => void;
}

const CHEST_GLOW: Record<ChestType, { icon: string; color: string; rim: string }> = {
  silver: { icon: 'chest_silver', color: '#94a3b8', rim: 'linear-gradient(180deg, #cbd5e1, #475569)' },
  gold: { icon: 'chest_gold', color: '#facc15', rim: 'linear-gradient(180deg, #fef08a, #b45309)' },
  epic: { icon: 'chest_epic', color: '#c084fc', rim: 'linear-gradient(180deg, #e9d5ff, #6b21a8)' },
  legendary: { icon: 'chest_legendary', color: '#fbbf24', rim: 'linear-gradient(180deg, #fef9c3, #d97706, #9333ea)' },
};

function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function LobbyChestSlot({
  slotIdx,
  chest,
  now,
  isBusy,
  hasUnlockingChest,
  onStartUnlock,
  onOpenChest,
}: LobbyChestSlotProps) {
  const adStatus = useShopStore((s) => s.adStatus);
  const startAd = useShopStore((s) => s.startAd);
  if (!chest) {
    return (
      <div
        className="relative h-[92px] flex flex-col items-center justify-center p-[2px] select-none"
        style={{
          clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 10px)',
          background: 'linear-gradient(180deg, rgba(148,163,184,0.28), rgba(30,41,59,0.4))',
          filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.85))',
        }}
      >
        <div
          className="h-full w-full flex flex-col items-center justify-center gap-1 bg-[#0b0c15]/82"
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 8px)',
          }}
        >
          <GameIcon name="chest_empty" className="h-6 w-6 opacity-35" />
          <span className="text-[9.5px] font-black text-neutral-400 game-title-stroke">
            جایگاه خالی
          </span>
        </div>
      </div>
    );
  }

  const meta = CHEST_GLOW[chest.chestType];
  const remainingSec =
    chest.status === 'ready'
      ? 0
      : chest.status === 'unlocking' && chest.unlockStartAt
        ? Math.max(
            0,
            chest.durationSec -
              Math.floor((now - new Date(chest.unlockStartAt).getTime()) / 1000),
          )
        : chest.durationSec;

  const isReady = remainingSec === 0;
  const isUnlocking = chest.status === 'unlocking' && !isReady;
  const instantCost = Math.max(
    1,
    Math.min(
      chest.chestType === 'silver'
        ? 12
        : chest.chestType === 'gold'
          ? 30
          : chest.chestType === 'epic'
            ? 55
            : 90,
      Math.ceil(remainingSec / 600),
    ),
  );

  return (
    <div
      className="relative h-[92px] p-[2px] select-none"
      style={{
        clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 10px)',
        background: isReady
          ? 'linear-gradient(180deg, #6ee7b7, #10b981, #064e3b)'
          : meta.rim,
        filter: isReady
          ? 'drop-shadow(0 6px 14px rgba(16,185,129,0.45))'
          : 'drop-shadow(0 6px 14px rgba(0,0,0,0.88))',
      }}
    >
      <div
        className="relative h-full w-full px-2 py-1.5 flex flex-col justify-between gap-1 overflow-hidden"
        style={{
          clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 8px)',
          background: 'linear-gradient(180deg, #1f1b2d 0%, #0e0e18 65%, #07070e 100%)',
        }}
      >
        {/* نورپردازی کمیابی زیر صندوقچه */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 right-1 h-12 w-16 rounded-full blur-[16px] opacity-55"
          style={{ background: isReady ? '#34d399' : meta.color }}
        />

        {/* ردیف بالا: تصویر صندوقچه، نام و زمان بدون تداخل با دکمه‌ها */}
        <div className="relative z-10 flex items-center gap-2 min-w-0">
          <div
            className={[
              'relative h-10 w-10 shrink-0 flex items-center justify-center',
              isReady ? 'animate-bounce' : '',
            ].join(' ')}
          >
            <SmartImage
              src={getChestImageUrl(chest.chestType)}
              alt={CHEST_LABELS_FA[chest.chestType]}
              className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.9)] pointer-events-none"
              fallback={<GameIcon name={meta.icon} className="h-8 w-8" />}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] font-black text-amber-50 truncate game-title-stroke leading-tight">
              {CHEST_LABELS_FA[chest.chestType].replace('صندوقچه ', '')}
            </div>
            <div
              className={[
                'text-[10.5px] game-num leading-tight mt-0.5 whitespace-nowrap',
                isReady ? 'text-emerald-300' : isUnlocking ? 'text-sky-300' : 'text-neutral-300',
              ].join(' ')}
            >
              {isReady ? (
                'آماده!'
              ) : isUnlocking ? (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <GameIcon name="hourglass" className="h-3 w-3 shrink-0" />
                  <span dir="ltr">{formatDuration(remainingSec)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <GameIcon name="clock" className="h-3 w-3 shrink-0" />
                  <span dir="ltr">{formatDuration(chest.durationSec)}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ردیف پایین: دکمه‌های عمل تمام‌عرض بدون هم‌پوشانی */}
        <div className="relative z-10 flex items-center justify-between gap-1.5 w-full">
          {isReady ? (
            <GameButton
              variant="emerald"
              size="xs"
              fullWidth
              disabled={isBusy}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onOpenChest(slotIdx, false);
              }}
            >
              باز کن!
            </GameButton>
          ) : isUnlocking ? (
            <>
              <GameButton
                variant="arcane"
                size="xs"
                disabled={isBusy}
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  onOpenChest(slotIdx, true);
                }}
                className="flex-1 min-w-0"
              >
                <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
                  <GameIcon name="crystal" className="h-2.5 w-2.5 shrink-0" />
                  <span>{instantCost}</span>
                </span>
              </GameButton>
              {adStatus?.enabled && adStatus.remainingToday > 0 && (
                <button
                  type="button"
                  disabled={isBusy || !adStatus.canWatch}
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    void startAd('reduce_chest_time', slotIdx);
                  }}
                  title="کاهش زمان با تبلیغ"
                  className="shrink-0 h-6 px-2 rounded bg-emerald-950/85 border border-emerald-400/50 text-[8.5px] font-black text-emerald-300 hover:text-white hover:bg-emerald-900/90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  کاهش (تبلیغ)
                </button>
              )}
            </>
          ) : (
            <>
              <GameButton
                variant={hasUnlockingChest ? 'stone' : 'gold'}
                size="xs"
                disabled={isBusy || hasUnlockingChest}
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  onStartUnlock(slotIdx);
                }}
                className="flex-1 min-w-0"
              >
                شروع
              </GameButton>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  onOpenChest(slotIdx, true);
                }}
                className="shrink-0 h-6 px-1.5 rounded bg-sky-950/75 border border-sky-400/40 text-[9px] game-num text-sky-200 hover:text-white cursor-pointer active:scale-95 transition whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-0.5">
                  <GameIcon name="crystal" className="h-2.5 w-2.5 shrink-0" />
                  <span>{instantCost}</span>
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
