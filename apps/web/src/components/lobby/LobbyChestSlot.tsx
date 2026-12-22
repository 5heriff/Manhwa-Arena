import {
  CHEST_LABELS_FA,
  type ChestType,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { getChestImageUrl } from '../../utils/assets';
import { formatFaNumber, toFaDigits } from '../../utils/format';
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

const CHEST_META: Record<ChestType, { icon: string; barColor: string; labelColor: string }> = {
  silver: { icon: 'chest_silver', barColor: '#96A0B5', labelColor: 'text-[#CBD5E1]' },
  gold: { icon: 'chest_gold', barColor: '#E6A83A', labelColor: 'text-[#FDE68A]' },
  epic: { icon: 'chest_epic', barColor: '#A78BFA', labelColor: 'text-[#DDD6FE]' },
  legendary: { icon: 'chest_legendary', barColor: '#E6A83A', labelColor: 'text-[#FDE68A]' },
};

function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const raw =
    h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return toFaDigits(raw);
}

const SOCKET_CLIP =
  'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 8px)';
const SOCKET_INNER_CLIP =
  'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 7px)';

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
        className="relative h-[88px] p-[1px] select-none"
        style={{ clipPath: SOCKET_CLIP, backgroundColor: '#262F42' }}
      >
        <div
          className="h-full w-full flex flex-col items-center justify-center gap-1 bg-[#0C1018]/90 surface-hatch"
          style={{
            clipPath: SOCKET_INNER_CLIP,
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.65), inset 0 -1px 0 rgba(255,255,255,0.03)',
          }}
        >
          <GameIcon name="chest_empty" className="h-5 w-5 text-[#647087] opacity-40" />
          <span className="text-[9.5px] font-medium text-[#647087]">جایگاه خالی</span>
        </div>
      </div>
    );
  }

  const meta = CHEST_META[chest.chestType];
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
  const progressPct = isReady
    ? 100
    : chest.durationSec > 0
      ? Math.max(0, Math.min(100, ((chest.durationSec - remainingSec) / chest.durationSec) * 100))
      : 0;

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

  const frameColor = isReady ? '#E6A83A' : isUnlocking ? '#38BDF8' : '#2E384D';
  const progressColor = isReady ? '#10B981' : isUnlocking ? '#38BDF8' : meta.barColor;

  return (
    <div
      className="relative h-[88px] p-[1px] select-none"
      style={{ clipPath: SOCKET_CLIP, backgroundColor: frameColor }}
    >
      <div
        className="relative h-full w-full px-2 py-1.5 flex flex-col justify-between gap-1 overflow-hidden bg-[#0E131D]/95"
        style={{
          clipPath: SOCKET_INNER_CLIP,
          boxShadow: isReady
            ? 'inset 0 1px 0 rgba(253, 230, 138, 0.25)'
            : isUnlocking
              ? 'inset 0 1px 0 rgba(56, 189, 248, 0.22)'
              : 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        }}
      >
        {/* نوار وضعیت ظریف در لبه بالایی هنگام باز شدن یا آماده بودن */}
        {(isReady || isUnlocking) && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#090B10]">
            <div
              className="h-full transition-[width] duration-500"
              style={{
                width: `${progressPct}%`,
                backgroundColor: progressColor,
              }}
            />
          </div>
        )}

        {/* ردیف بالا: تصویر صندوقچه، نام و زمان */}
        <div className="relative z-10 flex items-center gap-2 min-w-0">
          <div
            className={[
              'relative h-9 w-9 shrink-0 flex items-center justify-center',
              isReady ? 'animate-pulse' : '',
            ].join(' ')}
          >
            <SmartImage
              src={getChestImageUrl(chest.chestType)}
              alt={CHEST_LABELS_FA[chest.chestType]}
              className="w-full h-full object-contain pointer-events-none"
              fallback={<GameIcon name={meta.icon} className="h-7 w-7" />}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className={`text-[10.5px] font-bold truncate leading-tight ${meta.labelColor}`}>
              {CHEST_LABELS_FA[chest.chestType].replace('صندوقچه ', '')}
            </div>
            <div
              className={[
                'text-[10px] game-num leading-tight mt-0.5 whitespace-nowrap',
                isReady ? 'text-[#10B981]' : isUnlocking ? 'text-[#38BDF8]' : 'text-[#96A0B5]',
              ].join(' ')}
            >
              {isReady ? (
                'آماده!'
              ) : isUnlocking ? (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <GameIcon name="hourglass" className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                  <span dir="ltr">{formatDuration(remainingSec)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <GameIcon name="clock" className="h-3 w-3 shrink-0 text-[#647087]" />
                  <span dir="ltr">{formatDuration(chest.durationSec)}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ردیف پایین: دکمه‌های عمل */}
        <div className="relative z-10 flex items-center justify-between gap-1.5 w-full">
          {isReady ? (
            <GameButton
              variant="gold"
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
                  <GameIcon name="crystal" className="h-2.5 w-2.5 shrink-0 text-[#38BDF8]" />
                  <span className="game-num">{formatFaNumber(instantCost)}</span>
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
                  className="shrink-0 h-[24px] px-2 bg-[#11151E] border border-[#262F42] text-[8.5px] font-bold text-[#10B981] hover:border-[#10B981]/60 hover:text-[#ECFDF5] active:scale-[0.97] cursor-pointer disabled:opacity-45 whitespace-nowrap transition-[transform,background-color,border-color]"
                >
                  تبلیغ
                </button>
              )}
            </>
          ) : (
            <>
              <GameButton
                variant={hasUnlockingChest ? 'stone' : 'arcane'}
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
                className="shrink-0 h-[24px] px-1.5 bg-[#0F1D2E] border border-[#38BDF8]/40 text-[9.5px] game-num text-[#E0F2FE] hover:border-[#38BDF8] cursor-pointer active:scale-[0.97] transition-[transform,background-color,border-color] whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-0.5">
                  <GameIcon name="crystal" className="h-2.5 w-2.5 shrink-0 text-[#38BDF8]" />
                  <span>{formatFaNumber(instantCost)}</span>
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
