import { useEffect, useState } from 'react';
import {
  CHEST_CYCLE_LENGTH,
  MAX_CHEST_SLOTS,
  STAT_LABELS_FA,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS } from '../arena/constants';
import { useGameStore, type LobbyTab } from '../../store/gameStore';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { ClanBadge, GameIcon } from '../game-ui';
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
          : 'cursor-pointer hover:brightness-105 active:scale-[0.97]',
      ].join(' ')}
      style={{
        clipPath: bladeClip,
        backgroundColor: isLocked
          ? 'rgba(225, 29, 72, 0.55)'
          : isDisabled
            ? '#262F42'
            : '#E6A83A',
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
              : 'linear-gradient(180deg, #A96818 0%, #7C470B 100%)',
          borderBottomColor: isLocked
            ? '#4C0D1D'
            : isDisabled
              ? '#090B10'
              : '#472404',
          boxShadow: isDisabled
            ? 'none'
            : 'inset 0 1px 0 rgba(253, 230, 138, 0.55)',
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
                  : 'h-5 w-5 text-[#FFF8E7]'
              }
            />
            <span
              className={[
                'font-display text-[28px] leading-none pt-0.5 tracking-wide',
                isDisabled ? 'text-[#647087]' : 'text-[#FFF8E7]',
              ].join(' ')}
              style={{
                textShadow: isDisabled
                  ? 'none'
                  : '0 2px 0 #3B1E03',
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
  onStartPractice,
  onOpenPveModal,
  onOpenTab,
}: BattleTabProps) {
  const queueSearching = useGameStore((s) => s.queueSearching);
  const isBusy = useGameStore((s) => s.isBusy);
  const startChestUnlock = useGameStore((s) => s.startChestUnlock);
  const openChest = useGameStore((s) => s.openChest);

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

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
            {winsUntilLegendary === 1
              ? 'برد بعدی: افسانه‌ای'
              : `${formatFaNumber(winsUntilLegendary)} برد تا افسانه‌ای`}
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
            {formatFaNumber(cycleProgress)}/{formatFaNumber(CHEST_CYCLE_LENGTH)}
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
            <span className="game-num text-[#F1EFEA]">{formatFaNumber(profile.teamLevelSum)}</span>
          </div>
          <span aria-hidden="true" className="h-3 w-[1px] bg-[#262F42]" />
          {activeSynergy ? (
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#38BDF8] whitespace-nowrap">
              <GameIcon
                name={FACTION_VISUALS[activeSynergy.factionId].icon}
                className="h-3.5 w-3.5 text-[#38BDF8]"
              />
              <span>
                سینرژی {activeSynergy.factionNameFa} ({formatFaNumber(activeSynergy.count)}): +
                {formatFaNumber(Math.round(activeSynergy.bonusPercent * 100))}٪ {STAT_LABELS_FA[activeSynergy.stat]}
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

        {/* سمت راست: ۳ مدالیون شش‌ضلعی شناور (قهرمانان / فروشگاه / کلن) */}
        <nav
          aria-label="ناوبری اصلی لابی"
          className="shrink-0 w-[234px] h-[88px] flex items-end justify-between px-1 pb-0.5 gap-2"
        >
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('heroes');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer select-none focus:outline-none"
          >
            <div className="relative">
              <div
                className="h-[60px] w-[58px] p-[1.5px] bg-[#38445C] group-hover:bg-[#E6A83A] transition-colors"
                style={{
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                }}
              >
                <div
                  className="h-full w-full flex items-center justify-center transition-colors"
                  style={{
                    clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                    background: 'radial-gradient(circle at 50% 30%, #242E42 0%, #121722 66%, #090C12 100%)',
                  }}
                >
                  <GameIcon
                    name="shield"
                    className="h-6 w-6 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
                  />
                </div>
              </div>
              {upgradableCount > 0 && (
                <span className="absolute -top-0.5 -left-1 z-20 h-[18px] min-w-[18px] px-1 bg-[#10B981] text-[#052016] text-[9.5px] game-num flex items-center justify-center leading-none border border-[#090B10]">
                  {formatFaNumber(upgradableCount)}
                </span>
              )}
            </div>
            <span className="text-[10.5px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors">
              قهرمانان
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('shop');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer select-none focus:outline-none"
          >
            <div className="relative">
              <div
                className="h-[60px] w-[58px] p-[1.5px] bg-[#38445C] group-hover:bg-[#E6A83A] transition-colors"
                style={{
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                }}
              >
                <div
                  className="h-full w-full flex items-center justify-center transition-colors"
                  style={{
                    clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                    background: 'radial-gradient(circle at 50% 30%, #242E42 0%, #121722 66%, #090C12 100%)',
                  }}
                >
                  <GameIcon
                    name="cart"
                    className="h-6 w-6 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
                  />
                </div>
              </div>
            </div>
            <span className="text-[10.5px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors">
              فروشگاه
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('clan');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer select-none focus:outline-none"
          >
            <div className="relative">
              <div
                className="h-[60px] w-[58px] p-[1.5px] bg-[#38445C] group-hover:bg-[#E6A83A] transition-colors"
                style={{
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                }}
              >
                <div
                  className="h-full w-full flex items-center justify-center transition-colors"
                  style={{
                    clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                    background: 'radial-gradient(circle at 50% 30%, #242E42 0%, #121722 66%, #090C12 100%)',
                  }}
                >
                  {profile.clanId ? (
                    <ClanBadge
                      badgeId={profile.clanBadgeId}
                      sizeClass="h-6 w-6"
                      iconClass="h-3.5 w-3.5"
                    />
                  ) : (
                    <GameIcon
                      name="users"
                      className="h-6 w-6 text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors"
                    />
                  )}
                </div>
              </div>
              {profile.clanTag && (
                <span
                  dir="ltr"
                  className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 text-[7.5px] font-bold px-1 py-[1px] bg-[#11151E] border border-[#38445C] group-hover:border-[#E6A83A] text-[#96A0B5] group-hover:text-[#FDE68A] leading-none latin-code whitespace-nowrap transition-colors"
                >
                  [{profile.clanTag}]
                </span>
              )}
            </div>
            <span className="text-[10.5px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors">
              کلن
            </span>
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
              className="group h-full flex items-center justify-center gap-1.5 px-2 bg-[#11151E]/92 border border-[#2B354B] text-[10.5px] font-bold text-[#F1EFEA] hover:border-[#38445C] hover:bg-[#181E2B] hover:text-[#FDE68A] active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed transition-[transform,background-color,border-color] cursor-pointer whitespace-nowrap"
              style={{
                clipPath: 'polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            >
              <GameIcon name="tower" className="h-3.5 w-3.5 text-[#96A0B5] group-hover:text-[#FDE68A]" />
              <span>برج چالش</span>
              <span className="text-[9px] game-num text-[#38BDF8]">
                {formatFaNumber(profile.pveMaxStageUnlocked ?? 1)}/{formatFaNumber(5)}
              </span>
            </button>

            <button
              type="button"
              disabled={!connected || queueSearching}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onStartPractice();
              }}
              className="group h-full flex items-center justify-center gap-1.5 px-2 bg-[#11151E]/92 border border-[#2B354B] text-[10.5px] font-bold text-[#F1EFEA] hover:border-[#38445C] hover:bg-[#181E2B] hover:text-[#FDE68A] active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed transition-[transform,background-color,border-color] cursor-pointer whitespace-nowrap"
              style={{
                clipPath: 'polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            >
              <GameIcon name="bot" className="h-3.5 w-3.5 text-[#96A0B5] group-hover:text-[#FDE68A]" />
              <span>تمرین</span>
              <span className="text-[9px] game-num text-[#96A0B5]">
                {formatFaNumber(profile.totalMatchesPlayed)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
