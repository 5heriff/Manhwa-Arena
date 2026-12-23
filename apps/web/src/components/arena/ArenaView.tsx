import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ARENA_THEME_BY_ID,
  BattleUnit,
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  EmoteId,
  PlayerSide,
  PVE_STAGE_BY_NUMBER,
  PVE_TOTAL_STAGES,
  SkillDef,
  SkillSlot,
  TURN_DURATION_SECONDS,
  getEscalationModifiers,
} from '@manhwa-arena/shared';
import { useBattleStore } from '../../store/battleStore';
import { useSettingsStore } from '../../store/settingsStore';
import { getBackgroundUrl, getCharacterPortraitUrl, getCharacterStandUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import {
  AnimatedSticker,
  ArenaThemeOverlay,
  AvatarFrame,
  BannerBackground,
  GameButton,
  GameIcon,
  GamePanel,
  PlayerTitleBadge,
} from '../game-ui';
import { ArenaTopHud } from './ArenaTopHud';
import { CombatVfxLayer } from './CombatVfxLayer';
import { FinisherVfxOverlay } from './FinisherVfxOverlay';
import { SkillDock } from './SkillDock';
import { UltimatePanel } from './UltimatePanel';
import { UnitStandee } from './UnitStandee';

interface ArenaViewProps {
  onSendAction: (action: { casterId: string; skillSlot: SkillSlot; targetId?: string }) => void;
  onEndTurn: () => void;
  onSendEmote: (emoteId: EmoteId) => void;
  onRematch: () => void;
  onNextPveStage?: (nextStage: number) => void;
  onBackToLobby: () => void;
  onUnmountCleanup?: (matchId: string) => void;
}

// چیدمان قفل‌شده روی کف صاف سنگفرش حیاط (یک‌سوم پایینی صحنه مبارزه):
// نفر عقب (کنار صفحه): bottom 14%, scale 0.91 (z-10)
// نفر وسط:             bottom 11%, scale 0.96 (z-20)
// نفر جلو (نزدیک مرکز): bottom 7%,  scale 1.02 (z-30)
interface GroundSlot {
  style: CSSProperties;
  zClass: string;
}

const ALLY_GROUND_SLOTS: GroundSlot[] = [
  { style: { bottom: '14%', left: '4%', transform: 'scale(0.91)' }, zClass: 'z-10' },
  { style: { bottom: '11%', left: '16.5%', transform: 'scale(0.96)' }, zClass: 'z-20' },
  { style: { bottom: '7%', left: '29%', transform: 'scale(1.02)' }, zClass: 'z-30' },
];

const ENEMY_GROUND_SLOTS: GroundSlot[] = [
  { style: { bottom: '7%', right: '29%', transform: 'scale(1.02)' }, zClass: 'z-30' },
  { style: { bottom: '11%', right: '16.5%', transform: 'scale(0.96)' }, zClass: 'z-20' },
  { style: { bottom: '14%', right: '4%', transform: 'scale(0.91)' }, zClass: 'z-10' },
];

export function ArenaView({
  onSendAction,
  onEndTurn,
  onSendEmote,
  onRematch,
  onNextPveStage,
  onBackToLobby,
  onUnmountCleanup,
}: ArenaViewProps) {
  const connected = useBattleStore((s) => s.connected);
  const matchId = useBattleStore((s) => s.matchId);
  const state = useBattleStore((s) => s.state);
  const yourSide = useBattleStore((s) => s.yourSide);
  const matchMode = useBattleStore((s) => s.matchMode);
  const pveStage = useBattleStore((s) => s.pveStage);
  const playerName = useBattleStore((s) => s.playerName);
  const playerTrophies = useBattleStore((s) => s.playerTrophies);
  const playerAvatarHeroId = useBattleStore((s) => s.playerAvatarHeroId);
  const playerFrameId = useBattleStore((s) => s.playerFrameId);
  const playerCollectorAvatarId = useBattleStore((s) => s.playerCollectorAvatarId);
  const playerBannerId = useBattleStore((s) => s.playerBannerId);
  const playerTitleId = useBattleStore((s) => s.playerTitleId);
  const arenaThemeId = useBattleStore((s) => s.arenaThemeId);
  const wasReconnected = useBattleStore((s) => s.wasReconnected);
  const opponentName = useBattleStore((s) => s.opponentName);
  const opponentTrophies = useBattleStore((s) => s.opponentTrophies);
  const opponentAvatarHeroId = useBattleStore((s) => s.opponentAvatarHeroId);
  const opponentFrameId = useBattleStore((s) => s.opponentFrameId);
  const opponentCollectorAvatarId = useBattleStore((s) => s.opponentCollectorAvatarId);
  const opponentBannerId = useBattleStore((s) => s.opponentBannerId);
  const opponentTitleId = useBattleStore((s) => s.opponentTitleId);
  const activeFinisherVfx = useBattleStore((s) => s.activeFinisherVfx);
  const lastReward = useBattleStore((s) => s.lastReward);
  const turnDeadline = useBattleStore((s) => s.turnDeadline);
  const selectedAction = useBattleStore((s) => s.selectedAction);
  const shakingUnits = useBattleStore((s) => s.shakingUnits);
  const screenShake = useBattleStore((s) => s.screenShake);
  const critFlashKey = useBattleStore((s) => s.critFlashKey);
  const ultImpact = useBattleStore((s) => s.ultImpact);
  const castingUnitId = useBattleStore((s) => s.castingUnitId);
  const castingFaction = useBattleStore((s) => s.castingFaction);
  const castingFromAlly = useBattleStore((s) => s.castingFromAlly);
  const vfxItems = useBattleStore((s) => s.vfxItems);
  const floatingTexts = useBattleStore((s) => s.floatingTexts);
  const activeUltPanel = useBattleStore((s) => s.activeUltPanel);
  const activeEmotes = useBattleStore((s) => s.activeEmotes);
  const emoteCooldownUntil = useBattleStore((s) => s.emoteCooldownUntil);
  const bannerText = useBattleStore((s) => s.bannerText);
  const errorToast = useBattleStore((s) => s.errorToast);
  const isAnimating = useBattleStore((s) => s.isAnimating);
  const muteOpponentStickers = useSettingsStore((s) => s.muteOpponentStickers);

  const setSelectedAction = useBattleStore((s) => s.setSelectedAction);

  const [secondsLeft, setSecondsLeft] = useState(TURN_DURATION_SECONDS);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [emoteCooldownLeft, setEmoteCooldownLeft] = useState(0);
  const [showVsOverlay, setShowVsOverlay] = useState(false);
  const [vsOverlayClosing, setVsOverlayClosing] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const activeArenaThemeDef = useMemo(
    () => ARENA_THEME_BY_ID.get(arenaThemeId),
    [arenaThemeId],
  );

  // نمایش کارت رویارویی سینمایی ۲ ثانیه‌ای با محو شدن نرم ۲۰۰ms در شروع هر نبرد جدید (نه ریکانکت)
  useEffect(() => {
    setConfirmLeaveOpen(false);
    if (!matchId || wasReconnected) {
      setShowVsOverlay(false);
      setVsOverlayClosing(false);
      return;
    }
    setShowVsOverlay(true);
    setVsOverlayClosing(false);
    const fadeTimer = window.setTimeout(() => setVsOverlayClosing(true), 1800);
    const hideTimer = window.setTimeout(() => {
      setShowVsOverlay(false);
      setVsOverlayClosing(false);
    }, 2000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [matchId, wasReconnected]);

  const pendingLeaveTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const onUnmountCleanupRef = useRef(onUnmountCleanup);
  onUnmountCleanupRef.current = onUnmountCleanup;

  // اجرای دوباره انیمیشن لرزش صحنه بدون remount کردن کامپوننت‌ها یا تصاویر
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.classList.remove('animate-screen-shake-crit', 'animate-screen-shake-ult', 'arena-hit-shake');
    if (!screenShake) return;
    void el.offsetWidth;
    el.classList.add(
      screenShake.level === 'ko'
        ? 'arena-hit-shake'
        : screenShake.level === 'ult'
          ? 'animate-screen-shake-ult'
          : 'animate-screen-shake-crit',
    );
  }, [screenShake]);

  // هنگام آن‌مانت واقعی صفحه Arena: پاک‌سازی فوری صف انیمیشن، تایمرها، ارسال match:leave و بازگشت موزیک به lobby
  useEffect(() => {
    if (pendingLeaveTimerRef.current !== null) {
      window.clearTimeout(pendingLeaveTimerRef.current);
      pendingLeaveTimerRef.current = null;
    }

    const activeMatchId = matchId;
    return () => {
      if (!activeMatchId) return;
      // تاخیر صفر میلی‌ثانیه‌ای برای جلوگیری از ارسال match:leave کاذب در double-mount حالت StrictMode
      pendingLeaveTimerRef.current = window.setTimeout(() => {
        pendingLeaveTimerRef.current = null;
        if (useBattleStore.getState().matchId === activeMatchId) {
          onUnmountCleanupRef.current?.(activeMatchId);
          useBattleStore.getState().leaveMatch();
          soundManager.playBgm('lobby');
        }
      }, 0);
    };
  }, [matchId]);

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

  useEffect(() => {
    const updateEmoteCooldown = () => {
      const rem = Math.max(0, Math.ceil((emoteCooldownUntil - Date.now()) / 1000));
      setEmoteCooldownLeft(rem);
    };
    updateEmoteCooldown();
    if (emoteCooldownUntil <= Date.now()) return;
    const timer = setInterval(updateEmoteCooldown, 150);
    return () => clearInterval(timer);
  }, [emoteCooldownUntil]);

  const enemySide: PlayerSide = yourSide === 'p1' ? 'p2' : 'p1';
  const myPlayer = state?.players[yourSide];
  const enemyPlayer = state?.players[enemySide];
  const isMyTurn = Boolean(state && !state.winner && state.activeSide === yourSide);
  const vsPlayerHeroId = playerAvatarHeroId ?? myPlayer?.units[0]?.characterId ?? null;
  const vsOpponentHeroId = opponentAvatarHeroId ?? enemyPlayer?.units[0]?.characterId ?? null;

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

  const isTargetingEnemy = selectedSkill?.target === 'single_enemy';
  const isTargetingAlly = selectedSkill?.target === 'single_ally';
  const hasEnemyTaunt = Boolean(
    isTargetingEnemy &&
      enemyPlayer.units.some((u) => u.alive && u.statuses.some((s) => s.id === 'taunt')),
  );

  const myEmote = activeEmotes[yourSide] ?? null;
  const enemyEmote = muteOpponentStickers ? null : (activeEmotes[enemySide] ?? null);
  const pveStageDef = matchMode === 'pve' && pveStage ? PVE_STAGE_BY_NUMBER.get(pveStage) : undefined;
  const isEmoteOnCooldown = emoteCooldownLeft > 0;

  const handleSkillClick = (caster: BattleUnit, slot: SkillSlot, skill: SkillDef) => {
    if (!isMyTurn || isAnimating) return;
    soundManager.playSfx('ui_click');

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
    soundManager.playSfx('ui_click');

    onSendAction({
      casterId: selectedAction.casterId,
      skillSlot: selectedAction.skillSlot,
      targetId: unit.instanceId,
    });
  };

  const handleAllyClick = (unit: BattleUnit) => {
    if (!isTargetingAlly || !selectedAction) return;
    if (!validAllyTargetIds.has(unit.instanceId)) return;
    soundManager.playSfx('ui_click');

    onSendAction({
      casterId: selectedAction.casterId,
      skillSlot: selectedAction.skillSlot,
      targetId: unit.instanceId,
    });
  };

  const handlePickEmote = (emoteId: EmoteId) => {
    if (isEmoteOnCooldown || !connected) return;
    soundManager.playSfx('ui_click');
    onSendEmote(emoteId);
    setEmoteMenuOpen(false);
  };

  const handleRequestLeave = () => {
    if (state.winner || matchMode === 'practice' || matchMode === 'friendly') {
      onBackToLobby();
      return;
    }
    setConfirmLeaveOpen(true);
  };

  return (
    <div className="arena-stage-enter relative flex flex-col h-full w-full overflow-hidden select-none bg-transparent">
      {/* فضای بالای سینی مهارت‌ها (Battle Stage + Top HUD) — کل پس‌زمینه اینجا نمایش داده می‌شود و پشت SkillDock هدر نمی‌رود */}
      <section
        ref={stageRef}
        dir="ltr"
        className="relative flex-1 min-h-0 w-full overflow-hidden bg-transparent"
      >
        {/* پس‌زمینه صحنه نبرد (یا پس‌زمینه اختصاصی تم لوکس انتخابی با fallback به آرنای پیش‌فرض) */}
        <SmartImage
          src={activeArenaThemeDef?.backgroundImageUrl ?? getBackgroundUrl('arena_default')}
          alt="صحنه نبرد"
          className="absolute inset-0 w-full h-full object-cover object-bottom z-0 pointer-events-none"
          fallback={
            <SmartImage
              src={getBackgroundUrl('arena_default')}
              alt="صحنه نبرد"
              className="absolute inset-0 w-full h-full object-cover object-bottom z-0 pointer-events-none"
              fallback={
                <>
                  <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_20%,_rgba(56,68,92,0.28),_rgba(17,21,30,0.75)_52%,_rgba(9,11,16,1)_100%)] pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 z-0 h-[36%] bg-gradient-to-t from-[#090B10] via-[#11151E]/85 to-transparent border-t border-[#262F42] arena-floor-grid pointer-events-none" />
                </>
              }
            />
          }
          overlay={
            <div
              aria-hidden="true"
              className="absolute inset-0 z-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, transparent 52%, rgba(5, 6, 14, 0.32) 100%)',
              }}
            />
          }
        />

        {/* تم نورپردازی و ذرات محیطی آرنا */}
        <ArenaThemeOverlay
          themeId={arenaThemeId}
          paused={
            showVsOverlay ||
            Boolean(activeUltPanel) ||
            confirmLeaveOpen ||
            Boolean(state.winner && !isAnimating)
          }
        />

        {/* افکت ضربه آلتیمیت و فینیشر KO اختصاصی بازیکن مهاجم */}
        {activeFinisherVfx && (
          <FinisherVfxOverlay
            key={activeFinisherVfx.key}
            vfxId={activeFinisherVfx.vfxId}
            intensity={activeFinisherVfx.intensity}
            label={activeFinisherVfx.label}
          />
        )}

        {/* الف) نوار بالای حجاری‌شده (تاج وسط آویزان + پلاک‌های نامتقارن چپ و راست) */}
        <ArenaTopHud
          playerName={playerName}
          playerTrophies={playerTrophies}
          playerFrameId={playerFrameId}
          playerCollectorAvatarId={playerCollectorAvatarId}
          playerAvatarHeroId={playerAvatarHeroId}
          playerFallbackHeroId={myPlayer.units[0]?.characterId ?? null}
          mySynergyFaction={myPlayer.synergyFaction ?? null}
          mySynergyCount={myPlayer.synergyCount}
          opponentName={opponentName}
          opponentTrophies={opponentTrophies}
          opponentFrameId={opponentFrameId}
          opponentCollectorAvatarId={opponentCollectorAvatarId}
          opponentAvatarHeroId={opponentAvatarHeroId}
          opponentFallbackHeroId={enemyPlayer.units[0]?.characterId ?? null}
          enemySynergyFaction={enemyPlayer.synergyFaction ?? null}
          enemySynergyCount={enemyPlayer.synergyCount}
          matchMode={matchMode}
          turn={state.turn}
          isMyTurn={isMyTurn}
          isAnimating={isAnimating}
          secondsLeft={secondsLeft}
          connected={connected}
          emoteMenuOpen={emoteMenuOpen}
          emoteCooldownLeft={emoteCooldownLeft}
          onToggleEmoteMenu={() => setEmoteMenuOpen((v) => !v)}
          onPickEmote={handlePickEmote}
          onEndTurn={onEndTurn}
          onBackToLobby={handleRequestLeave}
        />

        {/* استیکر برش‌آزاد شناور بدون کادر بالای سمت بازیکن فرستنده (۳.۴ ثانیه) */}
        {myEmote && (
          <div
            key={`my_emote_${myEmote.id}`}
            className="pointer-events-none absolute top-[62px] left-[6%] z-40"
          >
            <AnimatedSticker
              stickerId={myEmote.emoteId}
              sizeClass="h-24 w-24"
              showCallout
              calloutVariant="floating"
              bubbleSide="right"
              calloutTone="amber"
            />
          </div>
        )}
        {enemyEmote && (
          <div
            key={`enemy_emote_${enemyEmote.id}`}
            className="pointer-events-none absolute top-[62px] right-[6%] z-40"
          >
            <AnimatedSticker
              stickerId={enemyEmote.emoteId}
              sizeClass="h-24 w-24"
              showCallout
              calloutVariant="floating"
              bubbleSide="left"
              calloutTone="rose"
            />
          </div>
        )}

        {/* بنر اکشن میانی / راهنمای هدف‌گیری (زیر لایه z-[45] منوهای بالا) */}
        <div
          dir="rtl"
          className="absolute top-[74px] left-1/2 -translate-x-1/2 z-[25] flex items-center gap-2"
        >
          {selectedSkill ? (
            <div
              className="flex items-center gap-2 px-3.5 py-1 text-[11px] font-black text-amber-100 game-title-stroke"
              style={{
                clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)',
                backgroundColor: '#1E150A',
                borderBottom: '2px solid #E6A83A',
              }}
            >
              <span>
                <GameIcon name="target" className="h-3.5 w-3.5 inline ml-1" />{' '}
                {isTargetingEnemy
                  ? hasEnemyTaunt
                    ? 'تمسخر فعال است — فقط به هدف مشخص‌شده می‌توانید حمله کنید'
                    : 'یک دشمن را برای حمله انتخاب کنید'
                  : 'یک هم‌تیمی را انتخاب کنید'}
                : «{selectedSkill.nameFa}»
              </span>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setSelectedAction(null);
                }}
                className="px-1.5 py-0.5 bg-black/60 text-rose-300 hover:bg-black/90 cursor-pointer text-[10px] font-black rounded"
              >
                لغو ✕
              </button>
            </div>
          ) : (
            bannerText && (
              <div
                className="px-4 py-1 text-[11px] font-black text-amber-50 game-title-stroke"
                style={{
                  clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%)',
                  backgroundColor: '#0E121B',
                  borderBottom: '1.5px solid #E6A83A',
                }}
              >
                {bannerText}
              </div>
            )
          )}
          {state.turn >= 8 && (() => {
            const esc = getEscalationModifiers(state.turn);
            const dmgPct = Math.round((esc.damageMult - 1) * 100);
            const healDropPct = Math.round((1 - esc.sustainMult) * 100);
            const fatiguePct = Math.round(esc.fatiguePercent * 100);
            return (
              <span
                className={`px-3 py-1 text-[10px] font-black text-white game-num ${state.suddenDeath ? 'animate-pulse' : ''}`}
                style={{
                  clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%)',
                  backgroundColor: state.suddenDeath ? '#8E1131' : '#7C470B',
                }}
              >
                {state.suddenDeath ? 'مرگ ناگهانی! ' : 'تشدید نبرد: '}
                +{formatFaNumber(dmgPct)}٪ آسیب / -{formatFaNumber(healDropPct)}٪ درمان
                {fatiguePct > 0 ? ` / ${formatFaNumber(fatiguePct)}٪ خستگی` : ''}
              </span>
            );
          })()}
        </div>

        {/* لایه کاراکترها (مقید به z-20 تا هرگز روی منوی استیکر یا صدا در z-[45] نیفتند) */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          {/* سمت چپ: ۳ کاراکتر قدی تیم خودی — قفل‌شده روی کف صاف سنگفرش */}
          {myPlayer.units.map((unit, idx) => {
            const slot = ALLY_GROUND_SLOTS[idx] ?? ALLY_GROUND_SLOTS[0]!;
            return (
              <UnitStandee
                key={unit.instanceId}
                unit={unit}
                isAlly
                slotStyle={slot.style}
                zClass={slot.zClass}
                isTargetable={validAllyTargetIds.has(unit.instanceId)}
                isDimmedTarget={isTargetingAlly && !validAllyTargetIds.has(unit.instanceId)}
                shakeState={shakingUnits[unit.instanceId]}
                isCasting={castingUnitId === unit.instanceId}
                vfxItems={vfxItems.filter((v) => v.targetId === unit.instanceId)}
                floatingTexts={floatingTexts.filter((f) => f.targetId === unit.instanceId)}
                onClick={() => handleAllyClick(unit)}
              />
            );
          })}

          {/* سمت راست: ۳ کاراکتر قدی تیم حریف — قفل‌شده روی کف صاف سنگفرش */}
          {enemyPlayer.units.map((unit, idx) => {
            const slot = ENEMY_GROUND_SLOTS[idx] ?? ENEMY_GROUND_SLOTS[0]!;
            return (
              <UnitStandee
                key={unit.instanceId}
                unit={unit}
                isAlly={false}
                slotStyle={slot.style}
                zClass={slot.zClass}
                isTargetable={validEnemyTargetIds.has(unit.instanceId)}
                isDimmedTarget={isTargetingEnemy && !validEnemyTargetIds.has(unit.instanceId)}
                shakeState={shakingUnits[unit.instanceId]}
                isCasting={castingUnitId === unit.instanceId}
                vfxItems={vfxItems.filter((v) => v.targetId === unit.instanceId)}
                floatingTexts={floatingTexts.filter((f) => f.targetId === unit.instanceId)}
                onClick={() => handleEnemyClick(unit)}
              />
            );
          })}
        </div>

        {/* لایه افکت‌های بصری تمام‌صحنه (فلش کریت، هاله جناح مهاجم، موج ضربه اولتیمیت) */}
        <CombatVfxLayer
          critFlashKey={critFlashKey}
          ultImpact={ultImpact}
          castingFaction={castingFaction}
          castingFromAlly={castingFromAlly}
        />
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

      {/* نوار هشدار قطع اتصال اینترنت موبایل و تلاش برای اتصال مجدد */}
      {!connected && !state.winner && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-amber-950/95 border border-amber-400/70 px-4 py-1.5 text-xs font-black text-amber-200 shadow-2xl flex items-center gap-2">
          <span className="h-3 w-3 rounded-full border-2 border-amber-300/40 border-t-amber-300 animate-spin" />
          <span>اتصال اینترنت قطع شد — در حال بازیابی خودکار...</span>
        </div>
      )}

      {/* پیام خطای سرور */}
      {errorToast && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-rose-950/95 border border-rose-400/60 px-4 py-2 text-center text-xs font-bold text-rose-100 shadow-xl">
          {errorToast}
        </div>
      )}

      {/* بنر سینمایی افقی تمام‌عرض پنل مانهوایی اولتیمیت (۳.۰ ثانیه) */}
      {activeUltPanel && <UltimatePanel panel={activeUltPanel} />}

      {/* صحنه رویارویی مانهوایی ۲ ثانیه‌ای شروع نبرد — Diagonal Split Clash (۱۰۰٪ CSS و بدون backdrop-blur) */}
      {showVsOverlay && (
        <div
          dir="rtl"
          className={[
            'absolute inset-0 z-[60] bg-[#090B10]/96 overflow-hidden flex items-center justify-center p-4',
            vsOverlayClosing ? 'vs-backdrop-out pointer-events-none' : 'ui-backdrop-in',
          ].join(' ')}
        >
          {/* بافت خطی مورب پس‌زمینه */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 surface-hatch opacity-85" />

          {/* نوار نورانی قطری سبز-سیان سمت بازیکن (چپ صحنه، هم‌راستا با تیم خودی) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(16, 185, 129, 0.22) 0%, rgba(56, 189, 248, 0.14) 24%, transparent 52%)',
            }}
          />

          {/* نوار نورانی قطری سرخ سمت حریف (راست صحنه، هم‌راستا با تیم حریف) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(305deg, rgba(225, 29, 72, 0.26) 0%, rgba(190, 18, 60, 0.10) 26%, transparent 54%)',
            }}
          />

          {/* هاله قطری نرم پشت خط برش مرکزی */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[78px] h-[160%] -rotate-[15deg]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(230, 168, 58, 0.22) 50%, transparent 100%)',
            }}
          />

          {/* خط برش مورب طلایی-سرخ در مرکز صحنه */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[160%] -rotate-[15deg]"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, #E11D48 26%, #FDE68A 50%, #E6A83A 64%, #10B981 82%, transparent 100%)',
              boxShadow: '0 0 18px rgba(230, 168, 58, 0.45)',
            }}
          />

          <div className="relative z-10 w-full max-w-[920px] flex items-center justify-center">
            {/* کارت حریف (اولین فرزند در RTL => سمت راست، هم‌راستا با تیم حریف) با برش مورب تهاجمی */}
            <div
              className="vs-card-right relative flex-1 min-w-0 p-[2px]"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 20px) 0, 100% 100%, 44px 100%)',
                background: 'linear-gradient(135deg, #E11D48 0%, #9F1239 58%, #1E293B 100%)',
              }}
            >
              <div
                className="relative min-h-[168px] overflow-hidden bg-[#0D111A] pr-7 pl-14 py-6 flex items-center"
                style={{
                  clipPath: 'polygon(1px 0, calc(100% - 20px) 0, 100% 100%, 43px 100%)',
                }}
              >
                <BannerBackground bannerId={opponentBannerId} />

                {/* واترمارک قدی قهرمان اول تیم حریف (رو به چپ به‌سمت بازیکن) */}
                {vsOpponentHeroId && (
                  <SmartImage
                    src={getCharacterStandUrl(vsOpponentHeroId)}
                    alt=""
                    className="pointer-events-none absolute -bottom-2 left-8 h-[196px] w-[150px] object-contain object-bottom opacity-20 scale-x-[-1] select-none"
                    fallback={null}
                  />
                )}

                {/* نوار سرخ تفکیک لبه خارجی */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-b from-[#E11D48] via-[#FB7185] to-[#E11D48]"
                />

                <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                  <div className="shrink-0 rounded-full ring-2 ring-[#E11D48]/80">
                    <AvatarFrame
                      frameId={opponentFrameId}
                      collectorAvatarId={opponentCollectorAvatarId}
                      sizeClass="h-16 w-16"
                    >
                      {vsOpponentHeroId ? (
                        <SmartImage
                          src={getCharacterPortraitUrl(vsOpponentHeroId)}
                          alt={opponentName}
                          className="h-full w-full object-cover object-top"
                          fallback={
                            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                              <GameIcon name="boss" className="h-7 w-7 text-[#E11D48]" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                          <GameIcon name="boss" className="h-7 w-7 text-[#E11D48]" />
                        </div>
                      )}
                    </AvatarFrame>
                  </div>
                  <div className="min-w-0 flex flex-col items-start gap-1.5">
                    <span className="text-[9.5px] font-bold tracking-wide text-[#FDA4AF] px-1.5 py-[1px] bg-[#260D15] border border-[#E11D48]/45">
                      {matchMode === 'pve' ? 'باس مرحله' : 'حریف'}
                    </span>
                    <div className="font-display text-2xl text-[#F1EFEA] truncate leading-none pt-0.5 max-w-[210px]">
                      {opponentName}
                    </div>
                    <PlayerTitleBadge titleId={opponentTitleId} compact className="w-fit" />
                    <div className="text-[11px] font-bold text-[#FDA4AF] flex items-center gap-1 num-live">
                      <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E11D48]" />
                      <span>{formatFaNumber(opponentTrophies)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* نشان برخورد هندسی مرکز صحنه (Hex Clash Crest) */}
            <div className="vs-badge-slam relative z-20 shrink-0 -mx-7 flex items-center justify-center">
              <div
                className="w-[122px] h-[116px] p-[2.5px]"
                style={{
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                  background: 'linear-gradient(205deg, #FDE68A 0%, #E6A83A 46%, #E11D48 100%)',
                }}
              >
                <div
                  className="h-full w-full flex flex-col items-center justify-center gap-0.5 px-2"
                  style={{
                    clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                    background: 'radial-gradient(circle at 50% 42%, #241914 0%, #11151E 58%, #090B10 100%)',
                  }}
                >
                  <GameIcon name="swords" className="h-7 w-7 text-[#E6A83A]" />
                  <span
                    className="font-display text-[26px] text-[#FFF8E7] leading-none whitespace-nowrap pt-0.5"
                    style={{ textShadow: '0 2px 0 #472404' }}
                  >
                    در برابر
                  </span>
                </div>
              </div>
            </div>

            {/* کارت بازیکن (سومین فرزند در RTL => سمت چپ، هم‌راستا با تیم خودی) با برش مورب تهاجمی */}
            <div
              className="vs-card-left relative flex-1 min-w-0 p-[2px]"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 44px) 0, 100% 100%, 20px 100%)',
                background: 'linear-gradient(225deg, #10B981 0%, #38BDF8 58%, #1E293B 100%)',
              }}
            >
              <div
                className="relative min-h-[168px] overflow-hidden bg-[#0D111A] pl-7 pr-14 py-6 flex items-center justify-end"
                style={{
                  clipPath: 'polygon(0 0, calc(100% - 43px) 0, calc(100% - 1px) 100%, 20px 100%)',
                }}
              >
                <BannerBackground bannerId={playerBannerId} />

                {/* واترمارک قدی قهرمان اول تیم بازیکن (رو به راست به‌سمت حریف) */}
                {vsPlayerHeroId && (
                  <SmartImage
                    src={getCharacterStandUrl(vsPlayerHeroId)}
                    alt=""
                    className="pointer-events-none absolute -bottom-2 right-8 h-[196px] w-[150px] object-contain object-bottom opacity-20 select-none"
                    fallback={null}
                  />
                )}

                {/* نوار سبز تفکیک لبه خارجی */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#10B981] via-[#38BDF8] to-[#10B981]"
                />

                <div className="relative z-10 flex flex-row-reverse items-center gap-3.5 text-left min-w-0">
                  <div className="shrink-0 rounded-full ring-2 ring-[#10B981]/80">
                    <AvatarFrame
                      frameId={playerFrameId}
                      collectorAvatarId={playerCollectorAvatarId}
                      sizeClass="h-16 w-16"
                    >
                      {vsPlayerHeroId ? (
                        <SmartImage
                          src={getCharacterPortraitUrl(vsPlayerHeroId)}
                          alt={playerName}
                          className="h-full w-full object-cover object-top"
                          fallback={
                            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                              <GameIcon name="crown" className="h-7 w-7 text-[#E6A83A]" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                          <GameIcon name="crown" className="h-7 w-7 text-[#E6A83A]" />
                        </div>
                      )}
                    </AvatarFrame>
                  </div>
                  <div className="min-w-0 flex flex-col items-end gap-1.5">
                    <span className="text-[9.5px] font-bold tracking-wide text-[#38BDF8] px-1.5 py-[1px] bg-[#0F1D2E] border border-[#38BDF8]/45">
                      شما
                    </span>
                    <div className="font-display text-2xl text-[#F1EFEA] truncate leading-none pt-0.5 max-w-[210px]">
                      {playerName}
                    </div>
                    <PlayerTitleBadge titleId={playerTitleId} compact className="w-fit" />
                    <div className="text-[11px] font-bold text-[#E6A83A] flex items-center gap-1 num-live">
                      <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
                      <span>{formatFaNumber(playerTrophies)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* مودال تأیید خروج از نبرد (بدون backdrop-blur برای حفظ ۶۰ FPS) */}
      {confirmLeaveOpen && !state.winner && (
        <div
          dir="rtl"
          className="ui-backdrop-in absolute inset-0 z-50 bg-[#090B10]/90 flex items-center justify-center p-4"
        >
          <GamePanel
            variant="crimson"
            chamfer="lg"
            className="ui-modal-pop w-full max-w-sm"
            contentClassName="p-5 text-center space-y-4"
          >
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-500/20 border border-rose-400/50 flex items-center justify-center">
              <GameIcon name="warning" className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-amber-100 game-title-stroke">
                خروج از نبرد؟
              </h3>
              <p className="text-xs leading-6 text-neutral-200 font-bold">
                {matchMode === 'tournament'
                  ? 'با خروج از نبرد یک باخت در تورنمنت ثبت می‌شود. مطمئنید؟'
                  : matchMode === 'pve'
                    ? 'با خروج از این مرحله پیشرفت فعلی از بین می‌رود. مطمئنید؟'
                    : 'با خروج از نبرد بازنده محسوب می‌شوید، هیچ سکه یا اکس‌پی گذرنامه دریافت نمی‌کنید و خروج مکرر باعث قفل شدن موقت صف رده‌بندی می‌شود.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <GameButton
                variant="emerald"
                size="sm"
                fullWidth
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setConfirmLeaveOpen(false);
                }}
              >
                ادامه نبرد
              </GameButton>
              <GameButton
                variant="crimson"
                size="sm"
                fullWidth
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setConfirmLeaveOpen(false);
                  onBackToLobby();
                }}
              >
                تسلیم و خروج
              </GameButton>
            </div>
          </GamePanel>
        </div>
      )}

      {/* مودال پایان مبارزه */}
      {state.winner && !isAnimating && (
        <div className="ui-backdrop-in absolute inset-0 z-50 bg-[#090B10]/90 flex items-center justify-center p-6">
          <GamePanel
            variant={state.winner === yourSide ? 'gold' : 'crimson'}
            chamfer="lg"
            className="ui-modal-pop w-full max-w-sm"
            contentClassName="p-6 text-center space-y-4 bg-[#0D111A]"
          >
            <div className="flex justify-center">
              <GameIcon
                name={state.winner === yourSide ? 'trophy' : 'skull'}
                className={`h-12 w-12 ${state.winner === yourSide ? 'text-[#E6A83A]' : 'text-[#E11D48]'}`}
              />
            </div>
            <h2
              className={[
                'font-display text-3xl leading-none pt-1',
                state.winner === yourSide ? 'text-[#FDE68A]' : 'text-[#FDA4AF]',
              ].join(' ')}
            >
              {state.winner === yourSide ? 'پیروزی!' : 'شکست'}
            </h2>
            <p className="text-xs text-[#96A0B5] font-medium">
              مبارزه در نوبت <span className="game-num text-[#F1EFEA]">{formatFaNumber(state.turn)}</span> به پایان رسید.
              {matchMode === 'practice' && ' (حالت تمرینی)'}
              {matchMode === 'friendly' && ' — نبرد دوستانه (بدون تغییر کاپ)'}
              {matchMode === 'tournament' && ` — نبرد تورنمنت (سطح برابر ${formatFaNumber(5)})`}
              {matchMode === 'pve' && pveStageDef && (
                <>
                  {' '}
                  — برج چالش، مرحله {formatFaNumber(pveStageDef.stage)}: «{pveStageDef.titleFa}»
                </>
              )}
            </p>

            {/* جوایز محاسبه‌شده توسط سرور */}
            {lastReward && (
              <div className="bg-black/50 border border-amber-500/25 p-3 space-y-2 text-xs font-black" style={{ clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)' }}>
                <div className="flex flex-wrap items-center justify-center gap-2 game-num">
                  {lastReward.trophyDelta !== 0 && (
                    <span
                      className={
                        lastReward.trophyDelta > 0
                          ? 'px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                          : 'px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-400/45'
                      }
                    >
                      <GameIcon name="trophy" className="h-3.5 w-3.5 inline ml-0.5" /> {lastReward.trophyDelta > 0 ? '+' : ''}
                      {formatFaNumber(lastReward.trophyDelta)} کاپ
                    </span>
                  )}
                  {lastReward.goldEarned > 0 && (
                    <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 border border-amber-400/45">
                      <GameIcon name="gold" className="h-3.5 w-3.5 inline ml-0.5" /> +{formatFaNumber(lastReward.goldEarned)} سکه
                    </span>
                  )}
                  {Boolean(lastReward.crystalsEarned && lastReward.crystalsEarned > 0) && (
                    <span className="px-2.5 py-1 rounded bg-sky-500/20 text-sky-200 border border-sky-400/45">
                      <GameIcon name="crystal" className="h-3.5 w-3.5 inline ml-0.5" /> +{formatFaNumber(lastReward.crystalsEarned ?? 0)} کریستال
                    </span>
                  )}
                </div>

                {lastReward.abandonedPenalty && (
                  <div className="bg-rose-500/20 border border-rose-400/55 px-3 py-2 text-rose-100 rounded text-[11px] leading-5 space-y-1">
                    <div>
                      به دلیل خروج یا عدم فعالیت، پاداش سکه، اکس‌پی و پیشرفت مأموریت این نبرد تعلق نگرفت.
                    </div>
                    {Boolean(lastReward.leaverLockoutSec && lastReward.leaverLockoutSec > 0) && (
                      <div className="text-amber-200 font-black">
                        صف رده‌بندی به مدت{' '}
                        {Math.max(1, Math.round((lastReward.leaverLockoutSec ?? 0) / 60)).toLocaleString('fa-IR')}{' '}
                        دقیقه قفل شد.
                      </div>
                    )}
                  </div>
                )}

                {lastReward.earlyForfeitPenalty && !lastReward.abandonedPenalty && (
                  <div className="bg-amber-500/20 border border-amber-400/55 px-3 py-2 text-amber-100 rounded text-[11px] leading-5">
                    به دلیل تسلیم زودهنگام، پاداش کامل سکه، اکس‌پی و پیشرفت مأموریت برای این نبرد ثبت نشد.
                  </div>
                )}

                {lastReward.pveStageUnlockedNext && lastReward.pveMaxStageUnlocked && (
                  <div className="bg-emerald-500/20 border border-emerald-400/45 px-3 py-1.5 text-emerald-200 rounded">
                    <GameIcon name="unlock" className="h-3.5 w-3.5 inline ml-0.5" /> مرحله {formatFaNumber(lastReward.pveMaxStageUnlocked)} برج چالش باز شد!
                  </div>
                )}

                {lastReward.mode === 'pve' &&
                  lastReward.won &&
                  lastReward.pveStage === PVE_TOTAL_STAGES && (
                    <div className="bg-amber-500/20 border border-amber-400/50 px-3 py-1.5 text-amber-200 rounded">
                      <GameIcon name="crown" className="h-3.5 w-3.5 inline ml-0.5" /> تبریک! برج چالش را کامل فتح کردید!
                    </div>
                  )}

                {lastReward.chestAwarded && (
                  <div className="bg-[#0F1D2E] border border-[#38BDF8]/50 px-3 py-1.5 text-[#E0F2FE] text-[11px]">
                    <GameIcon name="gift" className="h-3.5 w-3.5 inline ml-1 text-[#38BDF8]" />
                    {CHEST_LABELS_FA[lastReward.chestAwarded.chestType]} به جایگاه {formatFaNumber(lastReward.chestAwarded.slotIndex + 1)} اضافه شد!
                  </div>
                )}

                {lastReward.chestSlotsFull && (
                  <div className="bg-amber-500/15 border border-amber-400/35 px-3 py-1.5 text-amber-200 text-[11px] rounded">
                    جایگاه‌های صندوقچه پر است (۴/۴) — صندوقچه‌ای دریافت نشد.
                  </div>
                )}

                {lastReward.mode === 'practice' && (
                  <div className="text-[10px] text-neutral-400">
                    در مبارزه تمرینی کاپ تغییر نمی‌کند و صندوقچه رتبه‌بندی‌شده داده نمی‌شود.
                  </div>
                )}

                {lastReward.mode === 'friendly' && (
                  <div className="bg-[#0F1D2E] border border-[#38BDF8]/45 px-3 py-1.5 text-[#E0F2FE] text-[11px]">
                    نبرد دوستانه (بدون تغییر کاپ) — پاداش، سکه و صندوقچه‌ای ثبت نمی‌شود.
                  </div>
                )}

                {lastReward.mode === 'tournament' && lastReward.tournamentResult && (
                  <div className="space-y-1.5">
                    <div className="bg-amber-500/20 border border-amber-400/45 px-3 py-1.5 text-amber-100 rounded text-[11px]">
                      نبرد تورنمنت (سطح برابر {formatFaNumber(5)}) — رکورد فعلی:{' '}
                      <strong className="game-num text-amber-300">
                        {lastReward.tournamentResult.currentWins.toLocaleString('fa-IR')} برد
                      </strong>{' '}
                      /{' '}
                      <strong className="game-num text-rose-300">
                        {lastReward.tournamentResult.currentLosses.toLocaleString('fa-IR')} باخت
                      </strong>
                    </div>
                    {lastReward.tournamentResult.milestoneReward && (
                      <div className="bg-emerald-500/20 border border-emerald-400/50 px-3 py-1.5 text-emerald-100 rounded text-[11px]">
                        جایزه پله {lastReward.tournamentResult.milestoneReward.wins.toLocaleString('fa-IR')} باز شد: +
                        {lastReward.tournamentResult.milestoneReward.goldEarned.toLocaleString('fa-IR')} سکه
                        {lastReward.tournamentResult.milestoneReward.crystalsEarned > 0
                          ? ` + ${lastReward.tournamentResult.milestoneReward.crystalsEarned.toLocaleString('fa-IR')} کریستال`
                          : ''}
                        {lastReward.tournamentResult.milestoneReward.passXpEarned > 0
                          ? ` + ${formatFaNumber(lastReward.tournamentResult.milestoneReward.passXpEarned)} امتیاز فصل`
                          : ''}
                        {lastReward.tournamentResult.milestoneReward.cardDrop
                          ? ` + ${lastReward.tournamentResult.milestoneReward.cardDrop.cardsAdded.toLocaleString('fa-IR')} کارت`
                          : ''}
                      </div>
                    )}
                    {lastReward.tournamentResult.status === 'COMPLETED' && (
                      <div className="bg-amber-500/25 border border-amber-300/60 px-3 py-1.5 text-amber-200 rounded text-[11px]">
                        تبریک! قهرمان تورنمنت هفتگی شدید!
                      </div>
                    )}
                    {lastReward.tournamentResult.status === 'ELIMINATED' && (
                      <div className="bg-rose-500/20 border border-rose-400/50 px-3 py-1.5 text-rose-200 rounded text-[11px]">
                        از این دور تورنمنت حذف شدید — می‌توانید از صفحه تورنمنت دوباره وارد شوید.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {matchMode === 'pve' &&
                state.winner === yourSide &&
                pveStage &&
                pveStage < PVE_TOTAL_STAGES &&
                onNextPveStage && (
                  <GameButton
                    variant="gold"
                    size="md"
                    fullWidth
                    onClick={() => {
                      soundManager.playSfx('ui_click');
                      onNextPveStage(pveStage + 1);
                    }}
                  >
                    <GameIcon name="swords" className="h-4 w-4" /> مرحله بعدی ({formatFaNumber(pveStage + 1)}/{formatFaNumber(PVE_TOTAL_STAGES)})
                  </GameButton>
                )}
              {(matchMode === 'practice' || matchMode === 'pve') && (
                <GameButton
                  variant="arcane"
                  size="md"
                  fullWidth
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    onRematch();
                  }}
                >
                  {matchMode === 'practice'
                    ? 'تمرین مجدد با ربات'
                    : matchMode === 'pve'
                      ? 'تکرار این مرحله'
                      : 'مبارزه مجدد'}
                </GameButton>
              )}
              <GameButton
                variant="stone"
                size="sm"
                fullWidth
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  onBackToLobby();
                }}
              >
                بازگشت به لابی
              </GameButton>
            </div>
          </GamePanel>
        </div>
      )}
    </div>
  );
}
