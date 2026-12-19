import { useEffect, useMemo, useState } from 'react';
import {
  BattleUnit,
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  EmoteId,
  FACTION_BY_ID,
  PlayerSide,
  SkillDef,
  SkillSlot,
  SUDDEN_DEATH_TURN,
  TURN_DURATION_SECONDS,
} from '@manhwa-arena/shared';
import { useBattleStore } from '../../store/battleStore';
import { EMOTE_ITEMS, FACTION_VISUALS } from './constants';
import { SkillDock } from './SkillDock';
import { UltimatePanel } from './UltimatePanel';
import { UnitStandee } from './UnitStandee';

interface ArenaViewProps {
  onSendAction: (action: { casterId: string; skillSlot: SkillSlot; targetId?: string }) => void;
  onEndTurn: () => void;
  onSendEmote: (emoteId: EmoteId) => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

const ALLY_STAGGER = [
  'translate-y-4 z-10',
  '-translate-y-2 z-20',
  'translate-y-6 z-10',
];

const ENEMY_STAGGER = [
  'translate-y-4 z-10',
  '-translate-y-2 z-20',
  'translate-y-6 z-10',
];

export function ArenaView({
  onSendAction,
  onEndTurn,
  onSendEmote,
  onRematch,
  onBackToLobby,
}: ArenaViewProps) {
  const state = useBattleStore((s) => s.state);
  const yourSide = useBattleStore((s) => s.yourSide);
  const matchMode = useBattleStore((s) => s.matchMode);
  const playerName = useBattleStore((s) => s.playerName);
  const playerTrophies = useBattleStore((s) => s.playerTrophies);
  const opponentName = useBattleStore((s) => s.opponentName);
  const opponentTrophies = useBattleStore((s) => s.opponentTrophies);
  const lastReward = useBattleStore((s) => s.lastReward);
  const turnDeadline = useBattleStore((s) => s.turnDeadline);
  const selectedAction = useBattleStore((s) => s.selectedAction);
  const shakingUnits = useBattleStore((s) => s.shakingUnits);
  const castingUnitId = useBattleStore((s) => s.castingUnitId);
  const floatingTexts = useBattleStore((s) => s.floatingTexts);
  const activeUltPanel = useBattleStore((s) => s.activeUltPanel);
  const activeEmotes = useBattleStore((s) => s.activeEmotes);
  const bannerText = useBattleStore((s) => s.bannerText);
  const errorToast = useBattleStore((s) => s.errorToast);
  const isAnimating = useBattleStore((s) => s.isAnimating);

  const setSelectedAction = useBattleStore((s) => s.setSelectedAction);

  const [secondsLeft, setSecondsLeft] = useState(TURN_DURATION_SECONDS);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);

  useEffect(() => {
    const updateTimer = () => {
      if (!turnDeadline) {
        setSecondsLeft(TURN_DURATION_SECONDS);
        return;
      }
      const remaining = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(Math.min(TURN_DURATION_SECONDS, remaining));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 200);
    return () => clearInterval(timer);
  }, [turnDeadline]);

  const enemySide: PlayerSide = yourSide === 'p1' ? 'p2' : 'p1';
  const myPlayer = state?.players[yourSide];
  const enemyPlayer = state?.players[enemySide];
  const isMyTurn = Boolean(state && !state.winner && state.activeSide === yourSide);

  const selectedCaster: BattleUnit | null = useMemo(() => {
    if (!myPlayer || !selectedAction) return null;
    return myPlayer.units.find((u) => u.instanceId === selectedAction.casterId) ?? null;
  }, [myPlayer, selectedAction]);

  const selectedSkill: SkillDef | null = useMemo(() => {
    if (!selectedCaster || !selectedAction) return null;
    return CHARACTER_BY_ID.get(selectedCaster.characterId)?.skills[selectedAction.skillSlot] ?? null;
  }, [selectedCaster, selectedAction]);

  // اهداف مجاز برای هایلایت (با رعایت قانون Taunt)
  const validEnemyTargetIds = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn || !enemyPlayer || selectedSkill?.target !== 'single_enemy') return set;
    const aliveEnemies = enemyPlayer.units.filter((u) => u.alive);
    const taunters = aliveEnemies.filter((u) => u.statuses.some((s) => s.id === 'taunt'));
    const pool = taunters.length > 0 ? taunters : aliveEnemies;
    for (const u of pool) set.add(u.instanceId);
    return set;
  }, [isMyTurn, enemyPlayer, selectedSkill]);

  const validAllyTargetIds = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn || !myPlayer || selectedSkill?.target !== 'single_ally') return set;
    for (const u of myPlayer.units) {
      if (u.alive) set.add(u.instanceId);
    }
    return set;
  }, [isMyTurn, myPlayer, selectedSkill]);

  if (!state || !myPlayer || !enemyPlayer) return null;

  const timerPercent = (secondsLeft / TURN_DURATION_SECONDS) * 100;
  const isTargetingEnemy = selectedSkill?.target === 'single_enemy';
  const isTargetingAlly = selectedSkill?.target === 'single_ally';

  const mySynergyDef = myPlayer.synergyFaction ? FACTION_BY_ID.get(myPlayer.synergyFaction) : undefined;
  const enemySynergyDef = enemyPlayer.synergyFaction ? FACTION_BY_ID.get(enemyPlayer.synergyFaction) : undefined;

  const myEmote = activeEmotes[yourSide];
  const enemyEmote = activeEmotes[enemySide];
  const myEmoteItem = myEmote ? EMOTE_ITEMS.find((e) => e.id === myEmote.emoteId) : undefined;
  const enemyEmoteItem = enemyEmote ? EMOTE_ITEMS.find((e) => e.id === enemyEmote.emoteId) : undefined;

  const handleSkillClick = (caster: BattleUnit, slot: SkillSlot, skill: SkillDef) => {
    if (!isMyTurn || isAnimating) return;

    if (skill.target === 'single_enemy' || skill.target === 'single_ally') {
      const same =
        selectedAction?.casterId === caster.instanceId &&
        selectedAction?.skillSlot === slot;
      setSelectedAction(same ? null : { casterId: caster.instanceId, skillSlot: slot });
      return;
    }

    // مهارت‌های AoE / Self / Lowest Ally با همان کلیک اول اجرا می‌شوند
    onSendAction({
      casterId: caster.instanceId,
      skillSlot: slot,
    });
  };

  const handleEnemyClick = (unit: BattleUnit) => {
    if (!isTargetingEnemy || !selectedAction) return;
    if (!validEnemyTargetIds.has(unit.instanceId)) return;

    onSendAction({
      casterId: selectedAction.casterId,
      skillSlot: selectedAction.skillSlot,
      targetId: unit.instanceId,
    });
  };

  const handleAllyClick = (unit: BattleUnit) => {
    if (!isTargetingAlly || !selectedAction) return;
    if (!validAllyTargetIds.has(unit.instanceId)) return;

    onSendAction({
      casterId: selectedAction.casterId,
      skillSlot: selectedAction.skillSlot,
      targetId: unit.instanceId,
    });
  };

  const handlePickEmote = (emoteId: EmoteId) => {
    onSendEmote(emoteId);
    setEmoteMenuOpen(false);
  };

  return (
    <div className="relative flex flex-col h-full w-full overflow-hidden select-none">
      {/* الف) نوار بالای صفحه (Top HUD) — حدود ۱۱٪ ارتفاع */}
      <header
        dir="ltr"
        className="relative h-[11%] min-h-[58px] px-4 flex items-center justify-between bg-gradient-to-b from-black/90 via-[#0d0f1d]/90 to-transparent z-30"
      >
        {/* گوشه چپ: نام بازیکن خودی + تعداد کاپ + بج سینرژی فعال */}
        <div dir="rtl" className="relative flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500/30 to-sky-600/30 border border-emerald-400/50 flex items-center justify-center text-lg shadow">
            ⚔️
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white truncate max-w-[140px]">
                {playerName}
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 tabular-nums">
                🏆 {playerTrophies.toLocaleString('fa-IR')}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              {mySynergyDef && myPlayer.synergyCount >= 2 ? (
                <span
                  className={`text-[9px] font-bold px-1.5 py-[1px] rounded border ${FACTION_VISUALS[mySynergyDef.id].badgeBg}`}
                >
                  {FACTION_VISUALS[mySynergyDef.id].icon} سینرژی {mySynergyDef.nameFa} ({myPlayer.synergyCount})
                </span>
              ) : (
                <span className="text-[9px] text-neutral-400">بدون سینرژی فعال</span>
              )}
            </div>
          </div>

          {/* حباب ایموت خودی */}
          {myEmoteItem && (
            <div className="absolute top-12 right-0 z-40 rounded-xl bg-white text-neutral-950 px-2.5 py-1 text-xs font-black shadow-lg border-2 border-neutral-950 whitespace-nowrap animate-bounce">
              {myEmoteItem.icon} {myEmoteItem.labelFa}
            </div>
          )}
        </div>

        {/* پنل یکپارچه وسط بالا: دکمه اتمام نوبت + شمارنده نوبت (۱/۲۰) + نوار تایمر ۱۸ ثانیه‌ای + دکمه ایموجی */}
        <div className="absolute left-1/2 -translate-x-1/2 top-1.5 flex flex-col items-center z-40">
          <div
            dir="rtl"
            className="flex items-center gap-2.5 rounded-2xl bg-[#111322]/95 border border-white/15 px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.85)]"
          >
            <button
              type="button"
              disabled={!isMyTurn || isAnimating}
              onClick={onEndTurn}
              className={[
                'px-3 py-1 rounded-xl text-[11px] font-black transition-all whitespace-nowrap',
                isMyTurn && !isAnimating
                  ? 'bg-gradient-to-l from-amber-400 to-orange-500 text-neutral-950 shadow-md shadow-amber-500/25 hover:brightness-110 active:scale-95 cursor-pointer'
                  : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
              ].join(' ')}
            >
              اتمام نوبت
            </button>

            <div className="flex flex-col items-center min-w-[92px]">
              <div className="flex items-center gap-1.5 text-[11px] font-black leading-none">
                <span className="text-white tabular-nums">
                  {state.turn}/{SUDDEN_DEATH_TURN}
                </span>
                <span
                  className={[
                    'text-[10px] font-extrabold',
                    isMyTurn ? 'text-emerald-300' : 'text-rose-300',
                  ].join(' ')}
                >
                  {isMyTurn ? 'نوبت شما' : 'نوبت ربات'}
                </span>
              </div>

              {/* نوار تایمر ۱۸ ثانیه‌ای زیر شمارنده */}
              <div className="mt-1 w-full h-1.5 rounded-full bg-neutral-900 overflow-hidden border border-white/10">
                <div
                  className={[
                    'h-full transition-all duration-200',
                    secondsLeft <= 5
                      ? 'bg-rose-500'
                      : isMyTurn
                        ? 'bg-emerald-400'
                        : 'bg-amber-400',
                  ].join(' ')}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            </div>

            <span
              className={[
                'text-[11px] font-black tabular-nums min-w-[26px] text-center',
                secondsLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-neutral-200',
              ].join(' ')}
            >
              {secondsLeft}s
            </span>
          </div>

          {/* دکمه کوچک ایموجی چسبیده زیر پنل وسط */}
          <div className="relative -mt-1">
            <button
              type="button"
              onClick={() => setEmoteMenuOpen((v) => !v)}
              title="ارسال ایموت"
              className="px-2.5 py-0.5 rounded-b-lg bg-[#191c30] border-x border-b border-white/15 text-[11px] font-black text-neutral-300 hover:text-amber-300 hover:bg-[#232742] transition cursor-pointer shadow"
            >
              •••
            </button>

            {emoteMenuOpen && (
              <div
                dir="rtl"
                className="absolute top-7 left-1/2 -translate-x-1/2 grid grid-cols-3 gap-1 p-1.5 rounded-xl bg-[#111322]/95 border border-white/15 shadow-2xl w-[220px] z-50"
              >
                {EMOTE_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePickEmote(item.id)}
                    className="flex flex-col items-center gap-0.5 rounded-lg bg-white/5 hover:bg-amber-400/20 px-1.5 py-1 text-center transition cursor-pointer"
                  >
                    <span className="text-base leading-none">{item.icon}</span>
                    <span className="text-[9px] font-bold text-neutral-200 whitespace-nowrap">
                      {item.labelFa}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* گوشه راست: نام حریف + تعداد کاپ + بج سینرژی حریف + خروج */}
        <div dir="rtl" className="relative flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToLobby}
            className="text-[10px] font-bold text-neutral-400 hover:text-white px-2 py-1 rounded-lg bg-white/5 border border-white/10 cursor-pointer"
          >
            خروج
          </button>
          <div className="text-left min-w-0">
            <div className="flex items-center justify-end gap-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-400/40 tabular-nums">
                🏆 {opponentTrophies.toLocaleString('fa-IR')}
              </span>
              <span className="text-xs font-black text-white truncate max-w-[140px]">
                {opponentName}
              </span>
            </div>
            <div className="flex items-center justify-end gap-1.5 mt-0.5">
              {enemySynergyDef && enemyPlayer.synergyCount >= 2 ? (
                <span
                  className={`text-[9px] font-bold px-1.5 py-[1px] rounded border ${FACTION_VISUALS[enemySynergyDef.id].badgeBg}`}
                >
                  {FACTION_VISUALS[enemySynergyDef.id].icon} سینرژی {enemySynergyDef.nameFa} ({enemyPlayer.synergyCount})
                </span>
              ) : (
                <span className="text-[9px] text-neutral-400">بدون سینرژی فعال</span>
              )}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-rose-500/30 to-purple-600/30 border border-rose-400/50 flex items-center justify-center text-lg shadow">
            🤖
          </div>

          {/* حباب ایموت حریف */}
          {enemyEmoteItem && (
            <div className="absolute top-12 left-0 z-40 rounded-xl bg-white text-neutral-950 px-2.5 py-1 text-xs font-black shadow-lg border-2 border-neutral-950 whitespace-nowrap animate-bounce">
              {enemyEmoteItem.icon} {enemyEmoteItem.labelFa}
            </div>
          )}
        </div>
      </header>

      {/* ب) صحنه میانی مبارزه (Battle Stage — حدود ۶۵٪ ارتفاع) */}
      <section
        dir="ltr"
        className="relative h-[65%] flex-1 w-full overflow-hidden flex items-end justify-between px-6 pb-5"
      >
        {/* پس‌زمینه اتمسفریک دارک‌فانتزی صحنه نبرد */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,_rgba(124,58,237,0.28),_rgba(15,23,42,0.7)_52%,_rgba(6,7,14,1)_100%)] pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#090a14] via-[#13152a]/80 to-transparent border-t border-violet-500/15 arena-floor-grid pointer-events-none" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[520px] h-[180px] rounded-full bg-violet-600/10 blur-[80px] pointer-events-none" />

        {/* بنر اکشن میانی / راهنمای هدف‌گیری */}
        <div
          dir="rtl"
          className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2"
        >
          {selectedSkill ? (
            <div className="flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/60 backdrop-blur-sm px-3.5 py-1 text-[11px] font-bold text-amber-200 shadow-lg">
              <span>
                🎯{' '}
                {isTargetingEnemy
                  ? 'یک دشمن را برای حمله انتخاب کنید'
                  : 'یک هم‌تیمی را انتخاب کنید'}
                : «{selectedSkill.nameFa}»
              </span>
              <button
                type="button"
                onClick={() => setSelectedAction(null)}
                className="px-1.5 py-0.5 rounded-full bg-black/50 text-rose-300 hover:bg-black/80 cursor-pointer text-[10px]"
              >
                لغو ✕
              </button>
            </div>
          ) : (
            bannerText && (
              <div className="rounded-full bg-black/55 border border-white/10 backdrop-blur-sm px-3.5 py-1 text-[11px] font-bold text-neutral-200 shadow">
                {bannerText}
              </div>
            )
          )}
          {state.suddenDeath && (
            <span className="rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black text-white animate-pulse">
              مرگ ناگهانی ×۲
            </span>
          )}
        </div>

        {/* سمت چپ: ۳ کاراکتر قدی تیم خودی (پلکانی، رو به راست) */}
        <div className="relative z-10 flex items-end gap-3 pl-2">
          {myPlayer.units.map((unit, idx) => (
            <UnitStandee
              key={unit.instanceId}
              unit={unit}
              isAlly
              staggerClass={ALLY_STAGGER[idx] ?? ''}
              isTargetable={validAllyTargetIds.has(unit.instanceId)}
              isDimmedTarget={isTargetingAlly && !validAllyTargetIds.has(unit.instanceId)}
              isShaking={Boolean(shakingUnits[unit.instanceId])}
              isCasting={castingUnitId === unit.instanceId}
              floatingTexts={floatingTexts.filter((f) => f.targetId === unit.instanceId)}
              onClick={() => handleAllyClick(unit)}
            />
          ))}
        </div>

        {/* سمت راست: ۳ کاراکتر قدی تیم حریف (پلکانی، رو به چپ) */}
        <div className="relative z-10 flex items-end gap-3 pr-2">
          {enemyPlayer.units.map((unit, idx) => (
            <UnitStandee
              key={unit.instanceId}
              unit={unit}
              isAlly={false}
              staggerClass={ENEMY_STAGGER[idx] ?? ''}
              isTargetable={validEnemyTargetIds.has(unit.instanceId)}
              isDimmedTarget={isTargetingEnemy && !validEnemyTargetIds.has(unit.instanceId)}
              isShaking={Boolean(shakingUnits[unit.instanceId])}
              isCasting={castingUnitId === unit.instanceId}
              floatingTexts={floatingTexts.filter((f) => f.targetId === unit.instanceId)}
              onClick={() => handleEnemyClick(unit)}
            />
          ))}
        </div>
      </section>

      {/* ج) سینی مهارت‌های پایین صفحه (Bottom Skill Dock — حدود ۲۴٪ ارتفاع، نمایش هم‌زمان ۹ مهارت) */}
      <SkillDock
        units={myPlayer.units}
        teamEnergy={myPlayer.energy}
        isMyTurn={isMyTurn}
        isAnimating={isAnimating}
        selectedAction={selectedAction}
        onSkillClick={handleSkillClick}
      />

      {/* پیام خطای سرور */}
      {errorToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-rose-950/95 border border-rose-400/60 px-4 py-2 text-center text-xs font-bold text-rose-100 shadow-xl">
          {errorToast}
        </div>
      )}

      {/* بنر سینمایی افقی تمام‌عرض پنل مانهوایی اولتیمیت (۲ ثانیه) */}
      {activeUltPanel && <UltimatePanel panel={activeUltPanel} />}

      {/* مودال پایان مبارزه */}
      {state.winner && !isAnimating && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-3xl bg-[#111322] border border-white/15 p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">
              {state.winner === yourSide ? '🏆' : '💀'}
            </div>
            <h2
              className={[
                'text-2xl font-black',
                state.winner === yourSide ? 'text-amber-300' : 'text-rose-400',
              ].join(' ')}
            >
              {state.winner === yourSide ? 'پیروزی در آرنا!' : 'شکست خوردید!'}
            </h2>
            <p className="text-xs text-neutral-400">
              مبارزه در نوبت {state.turn} به پایان رسید.
              {matchMode === 'practice' && ' (حالت تمرینی)'}
            </p>

            {/* جوایز محاسبه‌شده توسط سرور */}
            {lastReward && (
              <div className="rounded-2xl bg-black/45 border border-white/10 p-3 space-y-2 text-xs font-bold">
                <div className="flex items-center justify-center gap-3 tabular-nums">
                  {lastReward.trophyDelta !== 0 && (
                    <span
                      className={
                        lastReward.trophyDelta > 0
                          ? 'px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-400/40'
                      }
                    >
                      🏆 {lastReward.trophyDelta > 0 ? '+' : ''}
                      {lastReward.trophyDelta} کاپ
                    </span>
                  )}
                  {lastReward.goldEarned > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/40">
                      🪙 +{lastReward.goldEarned} سکه
                    </span>
                  )}
                </div>

                {lastReward.chestAwarded && (
                  <div className="rounded-xl bg-violet-500/20 border border-violet-400/40 px-3 py-1.5 text-violet-200">
                    🎁 {CHEST_LABELS_FA[lastReward.chestAwarded.chestType]} به جایگاه {lastReward.chestAwarded.slotIndex + 1} اضافه شد!
                  </div>
                )}

                {lastReward.chestSlotsFull && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-1.5 text-amber-200 text-[11px]">
                    جایگاه‌های صندوقچه پر است (۴/۴) — صندوقچه‌ای دریافت نشد.
                  </div>
                )}

                {lastReward.mode === 'practice' && (
                  <div className="text-[10px] text-neutral-400">
                    در مبارزه تمرینی کاپ تغییر نمی‌کند و صندوقچه رتبه‌بندی‌شده داده نمی‌شود.
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {matchMode !== 'pvp' && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-l from-violet-600 to-indigo-600 text-white font-extrabold text-sm hover:brightness-110 active:scale-95 transition cursor-pointer"
                >
                  {matchMode === 'practice' ? 'تمرین مجدد با ربات' : 'مبارزه مجدد'}
                </button>
              )}
              <button
                type="button"
                onClick={onBackToLobby}
                className="w-full py-2.5 rounded-xl bg-white/10 text-neutral-100 font-extrabold text-xs hover:bg-white/15 transition cursor-pointer"
              >
                بازگشت به لابی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
