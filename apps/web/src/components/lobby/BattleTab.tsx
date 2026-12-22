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
  const isDisabled = !connected || queueSearching || isLocked;
  const bladeClip =
    'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';
  const bladeInnerClip =
    'polygon(13px 0, 100% 0, 100% calc(100% - 13px), calc(100% - 13px) 100%, 0 100%, 0 13px)';

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => {
        soundManager.playSfx('ui_click');
        onFindMatch();
      }}
      className={[
        'group relative w-full h-[54px] p-[1.5px] pb-[3px] select-none transition-[transform,filter] duration-100',
        isDisabled
          ? 'cursor-not-allowed opacity-75'
          : 'cursor-pointer hover:brightness-105 active:translate-y-[1px]',
      ].join(' ')}
      style={{
        clipPath: bladeClip,
        backgroundColor: isLocked
          ? 'rgba(225, 29, 72, 0.55)'
          : isDisabled
            ? '#262F42'
            : '#FDE68A',
      }}
    >
      <div
        className={[
          'relative w-full h-full flex items-center justify-center gap-2.5 overflow-hidden border-b-2',
          !isDisabled && !isLocked ? 'brass-sheen' : '',
        ].join(' ')}
        style={{
          clipPath: bladeInnerClip,
          background: isLocked
            ? 'linear-gradient(180deg, #1E1318 0%, #11151E 100%)'
            : isDisabled
              ? 'linear-gradient(180deg, #181E2B 0%, #11151E 100%)'
              : 'linear-gradient(180deg, #E6A83A 0%, #C47A1A 68%, #B86D14 100%)',
          borderBottomColor: isLocked
            ? '#4C0D1D'
            : isDisabled
              ? '#090B10'
              : '#6E3B06',
          boxShadow: isDisabled
            ? 'none'
            : 'inset 0 1px 0 rgba(253, 230, 138, 0.85)',
        }}
      >
        {isLocked ? (
          <span className="relative z-10 flex items-center justify-center gap-2 text-[#FDA4AF]">
            <GameIcon name="lock" className="h-4 w-4 text-[#E11D48]" />
            <span className="text-xs font-bold">قفل صف</span>
            <span className="text-sm font-extrabold game-num text-[#FFF1F2]" dir="ltr">
              {formatMmSsFa(remainingSec)}
            </span>
          </span>
        ) : (
          <span className="relative z-10 inline-flex items-center justify-center gap-2.5">
            <GameIcon
              name="swords"
              className={
                isDisabled
                  ? 'h-5 w-5 text-[#647087]'
                  : 'h-5 w-5 text-[#1A1002]'
              }
            />
            <span
              className={[
                'font-display text-[28px] leading-none pt-0.5 tracking-wide',
                isDisabled ? 'text-[#647087]' : 'text-[#1A1002]',
              ].join(' ')}
              style={{
                textShadow: isDisabled
                  ? 'none'
                  : '0 1px 0 rgba(253, 230, 138, 0.45)',
              }}
            >
              {queueSearching ? 'جستجو...' : 'نبرد!'}
            </span>
          </span>
        )}
      </div>
    </button>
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
  const cycleProgress = profile.chestCycleIndex % CHEST_CYCLE_LENGTH;
  const winsUntilLegendary = CHEST_CYCLE_LENGTH - cycleProgress;

  return (
    <div className="relative h-full w-full flex flex-col justify-end overflow-hidden select-none">
      {/* صحنه باز میانی: آسمان کاملاً آزاد + ۳ قهرمان قدی روی سکوها */}
      <div className="relative z-10 flex-1 min-h-0 flex items-end justify-center gap-7 pb-2 px-8 pt-10">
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
      </div>

      {/* نوار تلِمتری باریک و منسجم در پایه سکوی قهرمانان (بالای جایگاه صندوقچه‌ها) */}
      <div className="relative z-20 shrink-0 px-4 mb-1.5 flex items-center justify-between gap-3 pointer-events-none">
        {/* چرخه صندوقچه افسانه‌ای — تراز روی داک راست */}
        <div
          className="hidden sm:flex items-center gap-2 h-[28px] px-2.5 bg-[#0D111A]/90 border border-[#262F42] shrink-0"
          style={{
            clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
          }}
        >
          <GameIcon name="crown" className="h-3.5 w-3.5 text-[#E6A83A]" />
          <span className="text-[9.5px] font-medium text-[#96A0B5] whitespace-nowrap">
            {winsUntilLegendary === 1 ? 'برد بعدی: افسانه‌ای' : `${winsUntilLegendary} برد تا افسانه‌ای`}
          </span>
          <div className="w-16 h-[4px] bg-[#181E2B] overflow-hidden border border-[#262F42]">
            <div
              className="h-full bg-[#E6A83A]"
              style={{
                width: `${(cycleProgress / CHEST_CYCLE_LENGTH) * 100}%`,
              }}
            />
          </div>
          <span className="text-[9.5px] game-num text-[#F1EFEA]">
            {cycleProgress}/{CHEST_CYCLE_LENGTH}
          </span>
        </div>

        {/* تلِمتری تیم فعال: قدرت لول + وضعیت سینرژی (System Cyan وقتی فعال است) */}
        <div
          className="flex items-center gap-2.5 h-[28px] px-3.5 bg-[#0D111A]/92 border border-[#262F42] mx-auto"
          style={{
            clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
            borderBottomColor: activeSynergy ? '#38BDF8' : '#262F42',
          }}
        >
          <div className="inline-flex items-center gap-1.5 text-[10.5px] whitespace-nowrap">
            <span className="text-[#96A0B5] font-medium">قدرت تیم</span>
            <span className="game-num text-[#F1EFEA]">{profile.teamLevelSum}</span>
          </div>
          <span aria-hidden="true" className="h-3 w-[1px] bg-[#262F42]" />
          {activeSynergy ? (
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#38BDF8] whitespace-nowrap">
              <GameIcon
                name={FACTION_VISUALS[activeSynergy.factionId].icon}
                className="h-3.5 w-3.5 text-[#38BDF8]"
              />
              <span>
                سینرژی {activeSynergy.factionNameFa} ({activeSynergy.count}): +
                {Math.round(activeSynergy.bonusPercent * 100)}% {STAT_LABELS_FA[activeSynergy.stat]}
              </span>
            </div>
          ) : (
            <span className="text-[10px] font-medium text-[#647087] whitespace-nowrap">
              بدون سینرژی فعال
            </span>
          )}
        </div>

        {/* فضای متقارن سمت چپ برای تراز مرکزی نوار تلِمتری */}
        <div className="hidden sm:block w-[238px] shrink-0" aria-hidden="true" />
      </div>

      {/* داک پایین لابی: داک یکپارچه سه‌تکه + ۴ سوکت صندوقچه + نقطه ثقل نبرد */}
      <div className="relative z-30 shrink-0 px-4 pb-2.5 pt-1 flex items-end gap-3">
        {/* سایه گرادیانی تیره و تمیز برای نشستن طبیعی داک روی کف صحنه */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[126px] bg-gradient-to-t from-[#090B10]/96 via-[#090B10]/65 to-transparent -z-10"
        />

        {/* سمت راست: داک سه‌تکه یکپارچه فولادی-تیره (قهرمانان / فروشگاه / کلن) */}
        <nav
          aria-label="ناوبری اصلی لابی"
          className="shrink-0 w-[234px] h-[88px] grid grid-cols-3 bg-[#0E121B]/92 border border-[#303B52] divide-x divide-x-reverse divide-[#262F42]"
          style={{
            clipPath:
              'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 8px)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('heroes');
            }}
            className="group relative flex flex-col items-center justify-center gap-1.5 text-[#F1EFEA] hover:bg-[#181E2B] hover:text-[#FDE68A] transition-colors cursor-pointer"
          >
            <GameIcon
              name="shield"
              className="h-5 w-5 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
            />
            <span className="text-[10.5px] font-bold leading-none">قهرمانان</span>
            {upgradableCount > 0 && (
              <span className="absolute top-1.5 left-1.5 h-[18px] min-w-[18px] px-1 bg-[#10B981] text-[#052016] text-[9.5px] game-num flex items-center justify-center leading-none border border-[#090B10]">
                {upgradableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('shop');
            }}
            className="group relative flex flex-col items-center justify-center gap-1.5 text-[#F1EFEA] hover:bg-[#181E2B] hover:text-[#FDE68A] transition-colors cursor-pointer"
          >
            <GameIcon
              name="cart"
              className="h-5 w-5 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
            />
            <span className="text-[10.5px] font-bold leading-none">فروشگاه</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('clan');
            }}
            className="group relative flex flex-col items-center justify-center gap-1.5 text-[#F1EFEA] hover:bg-[#181E2B] hover:text-[#FDE68A] transition-colors cursor-pointer"
          >
            {profile.clanId ? (
              <ClanBadge
                badgeId={profile.clanBadgeId}
                sizeClass="h-5 w-5"
                iconClass="h-3 w-3"
              />
            ) : (
              <GameIcon
                name="users"
                className="h-5 w-5 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
              />
            )}
            <span className="text-[10.5px] font-bold leading-none">کلن</span>
            {profile.clanTag && (
              <span
                dir="ltr"
                className="text-[8px] font-bold px-1 py-[1px] bg-[#181E2B] border border-[#38445C] text-[#96A0B5] leading-none latin-code"
              >
                [{profile.clanTag}]
              </span>
            )}
          </button>
        </nav>

        {/* وسط: ۴ سوکت فرورفته سنگی-فلزی صندوقچه */}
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

        {/* سمت چپ: نقطه ثقل صفحه — دکمه بزرگ «نبرد!» + دو گزینه فرعی هم‌قد فولادی */}
        <div className="shrink-0 w-[238px] h-[88px] flex flex-col justify-between gap-1.5">
          <RankedBattleButton
            connected={connected}
            queueSearching={queueSearching}
            onFindMatch={onFindMatch}
          />

          <div className="grid grid-cols-2 gap-1.5 h-[28px]">
            <button
              type="button"
              disabled={!connected || queueSearching}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onOpenPveModal();
              }}
              className="group h-full flex items-center justify-center gap-1.5 px-2 bg-[#11151E]/92 border border-[#2B354B] text-[10.5px] font-bold text-[#F1EFEA] hover:border-[#38445C] hover:bg-[#181E2B] hover:text-[#FDE68A] active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              style={{
                clipPath: 'polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            >
              <GameIcon name="tower" className="h-3.5 w-3.5 text-[#96A0B5] group-hover:text-[#FDE68A]" />
              <span>برج چالش</span>
              <span className="text-[9px] game-num text-[#38BDF8]" dir="ltr">
                {profile.pveMaxStageUnlocked ?? 1}/5
              </span>
            </button>

            <button
              type="button"
              disabled={!connected || queueSearching}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onStartPractice();
              }}
              className="group h-full flex items-center justify-center gap-1.5 px-2 bg-[#11151E]/92 border border-[#2B354B] text-[10.5px] font-bold text-[#F1EFEA] hover:border-[#38445C] hover:bg-[#181E2B] hover:text-[#FDE68A] active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              style={{
                clipPath: 'polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            >
              <GameIcon name="bot" className="h-3.5 w-3.5 text-[#96A0B5] group-hover:text-[#FDE68A]" />
              <span>تمرین</span>
              <span className="text-[9px] game-num text-[#96A0B5]">
                {profile.totalMatchesPlayed}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* لایه جستجوی مچ‌میکینگ */}
      {queueSearching && (
        <div className="absolute inset-0 z-50 bg-[#090B10]/90 flex items-center justify-center p-4">
          <GamePanel
            variant="arcane"
            chamfer="lg"
            className="w-full max-w-sm"
            contentClassName="p-6 text-center space-y-4"
          >
            <div className="mx-auto h-12 w-12 rounded-full border-2 border-[#262F42] border-t-[#38BDF8] animate-spin" />
            <div>
              <h3 className="font-display text-2xl text-[#F1EFEA]">
                در حال جستجوی حریف
              </h3>
              <p className="text-xs text-[#96A0B5] mt-1">
                {queueMessageFa ?? 'در حال جستجوی حریف هم‌سطح...'}
              </p>
              <div className="mt-2 text-2xl game-num-lg text-[#38BDF8]" dir="ltr">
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
