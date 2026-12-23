import { useEffect, useState } from 'react';
import {
  CHEST_CYCLE_LENGTH,
  MAX_CHEST_SLOTS,
  STAT_LABELS_FA,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS } from '../arena/constants';
import { useGameStore, type LobbyTab } from '../../store/gameStore';
import { getCharacterPortraitUrl, getChestImageUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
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

  // قهرمانان دسته‌کارت بادبزنی (اولویت با تیم فعال و fallback به قهرمانان بازیکن)
  const deckFallbackIds: string[] = [];
  for (const id of profile.deck) {
    if (id && !deckFallbackIds.includes(id)) deckFallbackIds.push(id);
  }
  for (const uc of profile.characters) {
    if (uc.characterId && !deckFallbackIds.includes(uc.characterId)) {
      deckFallbackIds.push(uc.characterId);
    }
    if (deckFallbackIds.length >= 3) break;
  }
  const centerHeroId = deckFallbackIds[0] ?? null;
  const leftHeroId = deckFallbackIds[1] ?? centerHeroId;
  const rightHeroId = deckFallbackIds[2] ?? leftHeroId;

  const bannerClip = 'polygon(0 0, 100% 0, 100% 76%, 50% 100%, 0 76%)';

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
          className="hidden sm:flex items-center gap-2 h-[30px] px-2.5 border border-[#E6A83A]/35 shrink-0"
          style={{
            clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
            background:
              'linear-gradient(90deg, rgba(28, 21, 13, 0.94) 0%, rgba(13, 17, 26, 0.94) 55%, rgba(18, 22, 34, 0.94) 100%)',
          }}
        >
          <SmartImage
            src={getChestImageUrl('legendary')}
            alt="صندوقچه افسانه‌ای"
            className="h-5 w-5 object-contain shrink-0"
            fallback={<GameIcon name="crown" className="h-4 w-4 text-[#E6A83A]" />}
          />
          <span className="text-[9.5px] font-bold text-[#E5E7EB] whitespace-nowrap">
            {winsUntilLegendary === 1
              ? 'برد بعدی: افسانه‌ای'
              : `${formatFaNumber(winsUntilLegendary)} برد تا افسانه‌ای`}
          </span>
          <div className="w-16 h-[6px] bg-[#0B0F18] overflow-hidden border border-[#E6A83A]/30 rounded-[1px]">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(cycleProgress / CHEST_CYCLE_LENGTH) * 100}%`,
                background: 'linear-gradient(90deg, #B86D14 0%, #E6A83A 58%, #FDE68A 100%)',
              }}
            />
          </div>
          <span className="text-[9.5px] game-num text-[#FDE68A]">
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

        {/* سمت راست: ۳ آرتیفکت آزاد با آرت واقعی بازی (قهرمانان / فروشگاه / کلن) */}
        <nav
          aria-label="ناوبری اصلی لابی"
          className="shrink-0 w-[234px] h-[88px] flex items-end justify-between px-1 pb-0.5 gap-2"
        >
          {/* ۱. قهرمانان — دسته‌کارت بادبزنی ۳تایی زنده */}
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('heroes');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1 active:scale-[0.95] transition-transform duration-150 cursor-pointer select-none focus:outline-none"
          >
            <div className="h-[58px] w-[62px] flex items-center justify-center relative">
              {/* هاله نوری نرم CSS آبی-طلایی (بدون blur) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-8 w-16 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.30) 0%, rgba(230, 168, 58, 0.20) 48%, transparent 74%)',
                }}
              />

              {/* کارت چپ */}
              <div className="absolute w-[30px] h-[40px] rounded-[3px] border border-[#38445C] bg-[#0D111A] overflow-hidden -rotate-12 -translate-x-3 translate-y-[2px] opacity-85 transition-transform duration-200 group-hover:-rotate-[18deg] group-hover:-translate-x-3.5 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                {leftHeroId ? (
                  <SmartImage
                    src={getCharacterPortraitUrl(leftHeroId)}
                    alt=""
                    className="h-full w-full object-cover object-top"
                    fallback={
                      <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                        <GameIcon name="shield" className="h-3.5 w-3.5 text-[#647087]" />
                      </div>
                    }
                  />
                ) : (
                  <div className="h-full w-full bg-[#181E2B]" />
                )}
              </div>

              {/* کارت راست */}
              <div className="absolute w-[30px] h-[40px] rounded-[3px] border border-[#38445C] bg-[#0D111A] overflow-hidden rotate-12 translate-x-3 translate-y-[2px] opacity-85 transition-transform duration-200 group-hover:rotate-[18deg] group-hover:translate-x-3.5 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                {rightHeroId ? (
                  <SmartImage
                    src={getCharacterPortraitUrl(rightHeroId)}
                    alt=""
                    className="h-full w-full object-cover object-top"
                    fallback={
                      <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                        <GameIcon name="shield" className="h-3.5 w-3.5 text-[#647087]" />
                      </div>
                    }
                  />
                ) : (
                  <div className="h-full w-full bg-[#181E2B]" />
                )}
              </div>

              {/* کارت وسط (قهرمان اول تیم) */}
              <div className="relative z-10 w-[38px] h-[48px] rounded-[4px] border border-[#E6A83A]/85 bg-[#0D111A] transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105 shadow-[0_6px_14px_rgba(0,0,0,0.6)]">
                <div className="h-full w-full rounded-[3px] overflow-hidden">
                  {centerHeroId ? (
                    <SmartImage
                      src={getCharacterPortraitUrl(centerHeroId)}
                      alt="قهرمانان"
                      className="h-full w-full object-cover object-top"
                      fallback={
                        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                          <GameIcon name="swords" className="h-4 w-4 text-[#E6A83A]" />
                        </div>
                      }
                    />
                  ) : (
                    <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                      <GameIcon name="swords" className="h-4 w-4 text-[#E6A83A]" />
                    </div>
                  )}
                </div>

                {upgradableCount > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 z-20 h-[17px] min-w-[17px] px-1 rounded-sm bg-[#10B981] text-[#052016] text-[9px] font-extrabold game-num flex items-center justify-center leading-none border border-[#090B10]">
                    {formatFaNumber(upgradableCount)}
                  </span>
                )}
              </div>
            </div>

            <span className="inline-flex flex-col items-center gap-[2px]">
              <span
                className="text-[11px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors whitespace-nowrap"
                style={{ textShadow: '0 2px 4px rgba(0,0,0,0.95), 0 1px 0 #07080d' }}
              >
                قهرمانان
              </span>
              <span
                aria-hidden="true"
                className="w-6 h-[2px] bg-[#E6A83A] opacity-0 group-hover:opacity-100 transition-opacity duration-150"
              />
            </span>
          </button>

          {/* ۲. فروشگاه — صندوقچه گنجینه آزاد */}
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('shop');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1 active:scale-[0.95] transition-transform duration-150 cursor-pointer select-none focus:outline-none"
          >
            <div className="h-[58px] w-[62px] flex items-center justify-center relative">
              {/* هاله گرم کهربایی پشت صندوقچه */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[60px] w-[60px] rounded-full transition-opacity duration-200 opacity-85 group-hover:opacity-100"
                style={{
                  background:
                    'radial-gradient(circle, rgba(230, 168, 58, 0.34) 0%, transparent 68%)',
                }}
              />
              {/* سایه کف نرم بدون حاشیه زیر پای صندوقچه */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[1px] left-1/2 -translate-x-1/2 h-3.5 w-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(0, 0, 0, 0.72) 0%, rgba(230, 168, 58, 0.16) 46%, transparent 74%)',
                }}
              />

              <SmartImage
                src={getChestImageUrl('gold')}
                alt="فروشگاه"
                className="relative z-10 h-[54px] w-[54px] object-contain transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105"
                fallback={
                  <GameIcon
                    name="gold_vault"
                    className="relative z-10 h-11 w-11 text-[#E6A83A] transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105"
                  />
                }
              />
            </div>

            <span className="inline-flex flex-col items-center gap-[2px]">
              <span
                className="text-[11px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors whitespace-nowrap"
                style={{ textShadow: '0 2px 4px rgba(0,0,0,0.95), 0 1px 0 #07080d' }}
              >
                فروشگاه
              </span>
              <span
                aria-hidden="true"
                className="w-6 h-[2px] bg-[#E6A83A] opacity-0 group-hover:opacity-100 transition-opacity duration-150"
              />
            </span>
          </button>

          {/* ۳. کلن — پرچم جنگی آویزان */}
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onOpenTab('clan');
            }}
            className="group relative flex-1 flex flex-col items-center justify-end gap-1 active:scale-[0.95] transition-transform duration-150 cursor-pointer select-none focus:outline-none"
          >
            <div className="h-[58px] w-[62px] flex items-center justify-center relative">
              {/* هاله پایه پرچم */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-6 w-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(230, 168, 58, 0.24) 0%, transparent 72%)',
                }}
              />

              <div className="relative flex flex-col items-center transition-transform duration-200 group-hover:-translate-y-1">
                {/* میله افقی ظریف طلایی بالای پرچم */}
                <div className="relative z-20 flex items-center justify-center w-[46px]">
                  <span className="h-[5px] w-[5px] rounded-full bg-[#E6A83A] border border-[#472404] shrink-0" />
                  <span className="h-[2.5px] flex-1 bg-gradient-to-b from-[#FDE68A] via-[#E6A83A] to-[#8C5312]" />
                  <span className="h-[5px] w-[5px] rounded-full bg-[#E6A83A] border border-[#472404] shrink-0" />
                </div>

                {/* بدنه پرچم جنگی عمودی */}
                <div
                  className="relative -mt-[1px] h-[43px] w-[39px] p-[1.5px] bg-[#5B4D36] group-hover:bg-[#E6A83A] transition-colors"
                  style={{ clipPath: bannerClip }}
                >
                  <div
                    className="relative h-full w-full flex flex-col items-center justify-start pt-1"
                    style={{
                      clipPath: bannerClip,
                      background:
                        'linear-gradient(180deg, #2B2016 0%, #191E33 48%, #0E1322 100%)',
                      boxShadow: 'inset 0 2px 0 rgba(253, 230, 138, 0.22)',
                    }}
                  >
                    {/* خط تزئینی مرکزی محو */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-[#E6A83A]/15"
                    />
                    <div className="relative z-10 flex items-center justify-center">
                      {profile.clanId ? (
                        <ClanBadge
                          badgeId={profile.clanBadgeId}
                          sizeClass="h-[22px] w-[22px]"
                          iconClass="h-3 w-3"
                        />
                      ) : (
                        <GameIcon
                          name="users"
                          className="h-4 w-4 text-[#E6A83A]/90 group-hover:text-[#FDE68A] transition-colors"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* بج تگ کلن تراز روی لبه پایینی پرچم */}
                {profile.clanTag && (
                  <span
                    dir="ltr"
                    className="absolute bottom-[1px] left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] bg-[#0B0F18]/90 text-[#FDE68A] text-[7.5px] font-bold leading-none rounded-sm latin-code whitespace-nowrap"
                  >
                    {profile.clanTag}
                  </span>
                )}
              </div>
            </div>

            <span className="inline-flex flex-col items-center gap-[2px]">
              <span
                className="text-[11px] font-bold leading-none text-[#F1EFEA] group-hover:text-[#FDE68A] transition-colors whitespace-nowrap"
                style={{ textShadow: '0 2px 4px rgba(0,0,0,0.95), 0 1px 0 #07080d' }}
              >
                کلن
              </span>
              <span
                aria-hidden="true"
                className="w-6 h-[2px] bg-[#E6A83A] opacity-0 group-hover:opacity-100 transition-opacity duration-150"
              />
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
