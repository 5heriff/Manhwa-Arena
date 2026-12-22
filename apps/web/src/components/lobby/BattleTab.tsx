import { useEffect, useState } from 'react';
import {
  CHEST_CYCLE_LENGTH,
  MAX_CHEST_SLOTS,
  STAT_LABELS_FA,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS } from '../arena/constants';
import { useGameStore, type LobbyTab } from '../../store/gameStore';
import { soundManager } from '../../utils/soundManager';
import { ClanBadge, GameButton, GameIcon, GamePanel } from '../game-ui';
import { LobbyChestSlot } from './LobbyChestSlot';
import { LobbyPedestalHero } from './LobbyPedestalHero';

interface BattleTabProps {
  profile: UserProfileDTO;
  connected: boolean;
  upgradableCount: number;
  onFindMatch: () => void;
  onCancelFind: () => void;
  onStartPractice: () => void;
  onOpenPveModal: () => void;
  onOpenTab: (tab: LobbyTab) => void;
}

function formatMmSsFa(totalSec: number): string {
  const safe = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}:${secs.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}`;
}

function RankedBattleButton({
  connected,
  queueSearching,
  onFindMatch,
}: {
  connected: boolean;
  queueSearching: boolean;
  onFindMatch: () => void;
}) {
  const leaverLockoutUntil = useGameStore((s) => s.leaverLockoutUntil);
  const setLeaverLockoutUntil = useGameStore((s) => s.setLeaverLockoutUntil);
  const [remainingSec, setRemainingSec] = useState(() =>
    leaverLockoutUntil ? Math.max(0, Math.ceil((leaverLockoutUntil - Date.now()) / 1000)) : 0,
  );

  useEffect(() => {
    if (!leaverLockoutUntil) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((leaverLockoutUntil - Date.now()) / 1000));
      setRemainingSec(rem);
      if (rem <= 0) {
        setLeaverLockoutUntil(null);
      }
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [leaverLockoutUntil, setLeaverLockoutUntil]);

  const isLocked = remainingSec > 0;

  return (
    <GameButton
      variant={isLocked ? 'stone' : 'gold'}
      size="md"
      fullWidth
      disabled={!connected || queueSearching || isLocked}
      onClick={() => {
        soundManager.playSfx('ui_click');
        onFindMatch();
      }}
      className="min-h-[54px]"
    >
      {isLocked ? (
        <span className="flex flex-col items-center justify-center gap-0.5 leading-none text-rose-200">
          <span className="text-[10px] font-black">قفل صف</span>
          <span className="text-xs font-black tabular-nums game-num">
            {formatMmSsFa(remainingSec)}
          </span>
        </span>
      ) : (
        <>
          <GameIcon name="swords" className="h-4 w-4" />
          <span className="text-sm">{queueSearching ? 'جستجو...' : 'نبرد!'}</span>
        </>
      )}
    </GameButton>
  );
}

export function BattleTab({
  profile,
  connected,
  upgradableCount,
  onFindMatch,
  onCancelFind,
  onStartPractice,
  onOpenPveModal,
  onOpenTab,
}: BattleTabProps) {
  const queueSearching = useGameStore((s) => s.queueSearching);
  const queueMessageFa = useGameStore((s) => s.queueMessageFa);
  const isBusy = useGameStore((s) => s.isBusy);
  const startChestUnlock = useGameStore((s) => s.startChestUnlock);
  const openChest = useGameStore((s) => s.openChest);

  const [now, setNow] = useState(Date.now());
  const [searchSeconds, setSearchSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!queueSearching) {
      setSearchSeconds(0);
      return;
    }
    const id = setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [queueSearching]);

  const charMap = new Map(profile.characters.map((c) => [c.characterId, c]));
  const chestBySlot = new Map(profile.chests.map((c) => [c.slotIndex, c]));
  const hasUnlockingChest = profile.chests.some((c) => {
    if (c.status !== 'unlocking' || !c.unlockStartAt) return false;
    const elapsed = Math.floor((now - new Date(c.unlockStartAt).getTime()) / 1000);
    return c.durationSec - elapsed > 0;
  });

  const activeSynergy = profile.activeSynergy;
  const winsUntilLegendary = CHEST_CYCLE_LENGTH - (profile.chestCycleIndex % CHEST_CYCLE_LENGTH);

  return (
    <div className="relative h-full w-full flex flex-col justify-between overflow-hidden select-none">
      {/* فضای بالا: بج شناور سینرژی فعال و سطح تیم */}
      <div className="relative z-20 pt-[62px] flex flex-col items-center gap-1 pointer-events-none">
        <div
          className="inline-flex items-center gap-2 px-4 py-1"
          style={{
            clipPath: 'polygon(12px 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0 50%)',
            background: 'linear-gradient(180deg, rgba(28,24,42,0.88), rgba(10,10,18,0.92))',
            filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.45))',
            borderBottom: '1.5px solid rgba(217,175,92,0.55)',
          }}
        >
          <span className="text-[10.5px] font-black text-amber-100 game-title-stroke">
            تیم فعال • قدرت لول{' '}
            <span className="game-num text-amber-300">{profile.teamLevelSum}</span>
          </span>
          {activeSynergy ? (
            <span
              className={`text-[9.5px] font-black px-2 py-[1px] rounded border ${FACTION_VISUALS[activeSynergy.factionId].badgeBg}`}
            >
              <GameIcon name={FACTION_VISUALS[activeSynergy.factionId].icon} className="h-3 w-3 inline ml-1" /> سینرژی {activeSynergy.factionNameFa} ({activeSynergy.count}): +{Math.round(activeSynergy.bonusPercent * 100)}% {STAT_LABELS_FA[activeSynergy.stat]}
            </span>
          ) : (
            <span className="text-[9.5px] font-bold text-neutral-400">
              بدون سینرژی فعال
            </span>
          )}
        </div>
      </div>

      {/* وسط صحنه باز: ۳ قهرمان قدی مستقیماً روی ۳ سکوی سنگی جادویی */}
      <div className="relative z-10 flex-1 min-h-0 flex items-end justify-center gap-6 pb-3 px-6">
        {profile.deck.map((charId, idx) => {
          const uc = charMap.get(charId);
          if (!uc) return null;
          return (
            <LobbyPedestalHero
              key={charId}
              characterId={charId}
              userChar={uc}
              isCenter={idx === 1}
              synergyActive={Boolean(activeSynergy)}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onOpenTab('heroes');
              }}
            />
          );
        })}

        {/* نشانگر چرخه صندوقچه افسانه‌ای گوشه راست پایین صحنه */}
        <div
          className="absolute bottom-3 right-4 z-20 hidden sm:flex items-center gap-2 px-3 py-1.5 pointer-events-none"
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
            background: 'linear-gradient(180deg, rgba(24,20,34,0.9), rgba(9,9,16,0.94))',
            borderBottom: '1.5px solid rgba(251,191,36,0.5)',
            filter: 'drop-shadow(0 3px 7px rgba(0,0,0,0.45))',
          }}
        >
          <GameIcon name="crown" className="h-5 w-5" />
          <div className="text-right leading-tight">
            <div className="text-[8.5px] font-black text-amber-200 game-title-stroke">
              {winsUntilLegendary === 1
                ? 'برد بعدی: صندوق افسانه‌ای!'
                : `${winsUntilLegendary} برد تا صندوق افسانه‌ای`}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <div className="w-20 h-1.5 rounded-full bg-black/80 overflow-hidden border border-amber-500/35">
                <div
                  className="h-full bg-gradient-to-l from-amber-300 via-purple-400 to-violet-500"
                  style={{
                    width: `${((profile.chestCycleIndex % CHEST_CYCLE_LENGTH) / CHEST_CYCLE_LENGTH) * 100}%`,
                  }}
                />
              </div>
              <span className="text-[9px] game-num text-amber-300">
                {profile.chestCycleIndex % CHEST_CYCLE_LENGTH}/{CHEST_CYCLE_LENGTH}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* پایین صحنه لابی: ناوبری آیکونی + ۴ جایگاه سکویی صندوقچه + دکمه‌های بزرگ نبرد و برج چالش */}
      <div className="relative z-30 shrink-0 px-4 pb-2.5 pt-2 flex items-end gap-3">
        {/* نوار گرادیانی بسیار نرم زیر کف لابی برای نشستن طبیعی سکوها */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[128px] bg-gradient-to-t from-[#05050a]/92 via-[#080812]/58 to-transparent -z-10"
        />

        {/* سمت راست: نوار ناوبری آیکونی جمع‌وجور (قهرمانان / فروشگاه) */}
        <div className="shrink-0 flex flex-col gap-1.5 w-[108px]">
          <GameButton
            variant="arcane"
            size="sm"
            fullWidth
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('heroes');
            }}
            className="relative"
          >
            <GameIcon name="shield" className="h-4 w-4" />
            <span>قهرمانان</span>
            {upgradableCount > 0 && (
              <span className="absolute -top-2 -left-1.5 h-5 min-w-[20px] px-1 rounded-full bg-emerald-400 text-neutral-950 text-[10px] font-black flex items-center justify-center border border-[#07070d] shadow animate-pulse">
                {upgradableCount}
              </span>
            )}
          </GameButton>

          <GameButton
            variant="stone"
            size="sm"
            fullWidth
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('shop');
            }}
          >
            <GameIcon name="cart" className="h-4 w-4" />
            <span>فروشگاه</span>
          </GameButton>

          <GameButton
            variant={profile.clanId ? 'emerald' : 'stone'}
            size="sm"
            fullWidth
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('clan');
            }}
            className="relative"
          >
            {profile.clanId ? (
              <ClanBadge
                badgeId={profile.clanBadgeId}
                sizeClass="h-5 w-5"
                iconClass="h-3 w-3"
              />
            ) : (
              <GameIcon name="users" className="h-4 w-4" />
            )}
            <span>کلن</span>
            {profile.clanTag && (
              <span
                dir="ltr"
                className="text-[8px] font-black px-1 py-[1px] rounded bg-black/55 border border-emerald-300/45 text-emerald-100 leading-none"
              >
                {profile.clanTag}
              </span>
            )}
          </GameButton>
        </div>

        {/* وسط: ۴ جایگاه سکویی صندوقچه */}
        <div className="flex-1 grid grid-cols-4 gap-2 min-w-0">
          {Array.from({ length: MAX_CHEST_SLOTS }, (_, slotIdx) => (
            <LobbyChestSlot
              key={slotIdx}
              slotIdx={slotIdx}
              chest={chestBySlot.get(slotIdx)}
              now={now}
              isBusy={isBusy}
              hasUnlockingChest={hasUnlockingChest}
              onStartUnlock={(idx) => void startChestUnlock(idx)}
              onOpenChest={(idx, instant) => void openChest(idx, instant)}
            />
          ))}
        </div>

        {/* سمت چپ: دکمه‌های بزرگ و حجاری‌شده «نبرد!» و «برج چالش» + تمرین */}
        <div className="shrink-0 w-[238px] flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <RankedBattleButton
              connected={connected}
              queueSearching={queueSearching}
              onFindMatch={onFindMatch}
            />

            <GameButton
              variant="arcane"
              size="md"
              fullWidth
              disabled={!connected || queueSearching}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onOpenPveModal();
              }}
              className="min-h-[54px]"
            >
              <span className="flex flex-col items-center justify-center gap-0.5 leading-none">
                <span className="inline-flex items-center gap-1 text-[11px] font-black">
                  <GameIcon name="tower" className="h-4 w-4" />
                  <span>برج چالش</span>
                </span>
                <span
                  className="px-2 py-[2px] rounded-full bg-[#120b24]/95 text-amber-300 text-[9px] font-black border border-amber-400/75 tabular-nums tracking-wider"
                  style={{ textShadow: 'none' }}
                >
                  {profile.pveMaxStageUnlocked ?? 1}/5
                </span>
              </span>
            </GameButton>
          </div>

          <GameButton
            variant="stone"
            size="xs"
            fullWidth
            disabled={!connected || queueSearching}
            onClick={() => {
              soundManager.playSfx('ui_click');
              onStartPractice();
            }}
          >
            <GameIcon name="bot" className="h-3.5 w-3.5" /> تمرین با ربات • بازی‌ها: <span className="game-num text-amber-200">{profile.totalMatchesPlayed}</span>
          </GameButton>
        </div>
      </div>

      {/* لایه جستجوی مچ‌میکینگ */}
      {queueSearching && (
        <div className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4">
          <GamePanel variant="arcane" chamfer="lg" className="w-full max-w-sm" contentClassName="p-6 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full border-4 border-violet-500/30 border-t-amber-400 animate-spin" />
            <div>
              <h3 className="text-lg font-black text-amber-100 game-title-stroke">
                در حال جستجوی حریف...
              </h3>
              <p className="text-xs text-neutral-300 mt-1">
                {queueMessageFa ?? 'در حال جستجوی حریف هم‌سطح...'}
              </p>
              <div className="mt-2 text-2xl game-num-lg text-amber-300">
                {searchSeconds}s
              </div>
            </div>
            <GameButton
              variant="crimson"
              size="sm"
              fullWidth
              onClick={() => {
                soundManager.playSfx('ui_click');
                onCancelFind();
              }}
            >
              لغو جستجو
            </GameButton>
          </GamePanel>
        </div>
      )}
    </div>
  );
}
