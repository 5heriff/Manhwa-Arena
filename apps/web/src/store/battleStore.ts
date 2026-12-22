import { create } from 'zustand';
import {
  BattleState,
  BattleUnit,
  CHARACTER_BY_ID,
  CombatEvent,
  EMOTE_COOLDOWN_MS,
  EMOTE_DISPLAY_MS,
  EmoteId,
  FactionId,
  MatchMode,
  MatchRewardDTO,
  PlayerSide,
  SkillSlot,
  StatusId,
} from '@manhwa-arena/shared';
import type { CombatVfxItem, StageUltImpact } from '../components/arena/CombatVfxLayer';
import { STATUS_VISUALS } from '../components/arena/constants';
import { formatFaNumber } from '../utils/format';
import { useSettingsStore } from './settingsStore';
import { soundManager } from '../utils/soundManager';

export const ULT_PANEL_DURATION_MS = 3000;

export interface FloatingTextItem {
  id: string;
  targetId: string;
  text: string;
  kind: 'damage' | 'crit' | 'heal' | 'shield' | 'status' | 'cheat_death' | 'counter' | 'dead';
}

export interface ActiveUltPanel {
  casterId: string;
  characterId: string;
  quote: string;
}

export interface ShakingUnitState {
  key: number;
  isCrit: boolean;
}

export interface ScreenShakeState {
  key: number;
  level: 'crit' | 'ult' | 'ko';
}

export interface SelectedSkillAction {
  casterId: string;
  skillSlot: SkillSlot;
}

export interface ActiveEmoteBubble {
  side: PlayerSide;
  emoteId: EmoteId;
  id: number;
}

interface PendingBatch {
  events: CombatEvent[];
  nextState: BattleState;
  nextTurnDeadline: number;
}

interface BattleStore {
  connected: boolean;
  matchId: string | null;
  matchMode: MatchMode;
  pveStage: number | null;
  arenaThemeId: string;
  yourSide: PlayerSide;
  playerName: string;
  playerTrophies: number;
  playerAvatarHeroId: string | null;
  playerFrameId: string;
  playerCollectorAvatarId: string | null;
  playerBannerId: string;
  playerTitleId: string;
  playerFinisherVfxId: string;
  playerArenaThemeId: string;
  opponentName: string;
  opponentTrophies: number;
  opponentAvatarHeroId: string | null;
  opponentFrameId: string;
  opponentCollectorAvatarId: string | null;
  opponentBannerId: string;
  opponentTitleId: string;
  opponentFinisherVfxId: string;
  opponentArenaThemeId: string;
  activeFinisherVfx: { key: number; vfxId: string; intensity: 'ult' | 'ko'; label: string } | null;
  wasReconnected: boolean;
  lastReward: MatchRewardDTO | null;
  state: BattleState | null;
  turnDeadline: number;

  selectedAction: SelectedSkillAction | null;

  shakingUnits: Record<string, ShakingUnitState>;
  screenShake: ScreenShakeState | null;
  critFlashKey: number | null;
  ultImpact: StageUltImpact | null;
  castingUnitId: string | null;
  castingFaction: FactionId | null;
  castingFromAlly: boolean;
  vfxItems: CombatVfxItem[];
  floatingTexts: FloatingTextItem[];
  activeUltPanel: ActiveUltPanel | null;
  activeEmotes: Partial<Record<PlayerSide, ActiveEmoteBubble>>;
  emoteCooldownUntil: number;
  bannerText: string | null;
  errorToast: string | null;
  isAnimating: boolean;

  setConnected: (connected: boolean) => void;
  setMatchState: (payload: {
    matchId: string;
    yourSide: PlayerSide;
    state: BattleState;
    turnDeadline: number;
    matchMode?: MatchMode;
    pveStage?: number;
    reconnected?: boolean;
    arenaThemeId?: string;
    playerName?: string;
    playerTrophies?: number;
    playerAvatarHeroId?: string | null;
    playerFrameId?: string;
    playerCollectorAvatarId?: string | null;
    playerBannerId?: string;
    playerTitleId?: string;
    playerFinisherVfxId?: string;
    playerArenaThemeId?: string;
    opponentName?: string;
    opponentTrophies?: number;
    opponentAvatarHeroId?: string | null;
    opponentFrameId?: string;
    opponentCollectorAvatarId?: string | null;
    opponentBannerId?: string;
    opponentTitleId?: string;
    opponentFinisherVfxId?: string;
    opponentArenaThemeId?: string;
  }) => void;
  setMatchReward: (reward: MatchRewardDTO) => void;
  enqueueEventBatch: (batch: PendingBatch) => void;
  setSelectedAction: (action: SelectedSkillAction | null) => void;
  pushEmote: (side: PlayerSide, emoteId: EmoteId) => void;
  tryConsumeEmoteCooldown: () => boolean;
  showError: (message: string) => void;
  leaveMatch: () => void;
  resetBattle: () => void;
}

let floatCounter = 0;
let vfxCounter = 0;
let fxKeyCounter = 0;
let emoteCounter = 0;
let batchQueue: PendingBatch[] = [];
let isProcessingQueue = false;
let queueRunId = 0;
let errorTimer: ReturnType<typeof setTimeout> | null = null;
const activeTimers = new Set<ReturnType<typeof setTimeout>>();
const sleepResolvers = new Set<() => void>();

const findUnit = (battleState: BattleState | null, unitId: string): BattleUnit | undefined => {
  if (!battleState) return undefined;
  return (
    battleState.players.p1.units.find((u) => u.instanceId === unitId) ??
    battleState.players.p2.units.find((u) => u.instanceId === unitId)
  );
};

const scheduleTimer = (fn: () => void, ms: number): ReturnType<typeof setTimeout> => {
  const id = setTimeout(() => {
    activeTimers.delete(id);
    fn();
  }, ms);
  activeTimers.add(id);
  return id;
};

const clearAllTimersAndSleeps = () => {
  if (errorTimer) {
    clearTimeout(errorTimer);
    errorTimer = null;
  }
  for (const id of activeTimers) {
    clearTimeout(id);
  }
  activeTimers.clear();
  for (const resolve of sleepResolvers) {
    resolve();
  }
  sleepResolvers.clear();
};

const sleepCancellable = (ms: number, runId: number): Promise<boolean> => {
  if (runId !== queueRunId) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      activeTimers.delete(timerId);
      sleepResolvers.delete(onCancel);
      resolve(ok);
    };
    const onCancel = () => {
      clearTimeout(timerId);
      finish(false);
    };
    const timerId = setTimeout(() => finish(runId === queueRunId), ms);
    activeTimers.add(timerId);
    sleepResolvers.add(onCancel);
  });
};

export const useBattleStore = create<BattleStore>((set, get) => {
  const pushFloating = (
    targetId: string,
    text: string,
    kind: FloatingTextItem['kind'],
    runId: number,
  ) => {
    if (runId !== queueRunId) return;
    const id = `ft_${++floatCounter}`;
    set((s) => ({
      floatingTexts: [...s.floatingTexts, { id, targetId, text, kind }],
    }));
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => ({
        floatingTexts: s.floatingTexts.filter((item) => item.id !== id),
      }));
    }, 1000);
  };

  const triggerShake = (targetId: string, runId: number, isCrit = false) => {
    if (runId !== queueRunId) return;
    const key = ++fxKeyCounter;
    set((s) => ({
      shakingUnits: { ...s.shakingUnits, [targetId]: { key, isCrit } },
    }));
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => {
        if (s.shakingUnits[targetId]?.key !== key) return s;
        const next = { ...s.shakingUnits };
        delete next[targetId];
        return { shakingUnits: next };
      });
    }, isCrit ? 520 : 460);
  };

  const triggerScreenShake = (level: 'crit' | 'ult' | 'ko', runId: number) => {
    if (runId !== queueRunId) return;
    const key = ++fxKeyCounter;
    set({ screenShake: { key, level } });
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => (s.screenShake?.key === key ? { screenShake: null } : s));
    }, level === 'ko' || level === 'ult' ? 600 : 400);
  };

  const triggerCritFlash = (runId: number) => {
    if (runId !== queueRunId) return;
    const key = ++fxKeyCounter;
    set({ critFlashKey: key });
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => (s.critFlashKey === key ? { critFlashKey: null } : s));
    }, 310);
  };

  const triggerUltImpact = (faction: FactionId, runId: number) => {
    if (runId !== queueRunId) return;
    const id = `ult_${++fxKeyCounter}`;
    set({ ultImpact: { id, faction } });
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => (s.ultImpact?.id === id ? { ultImpact: null } : s));
    }, 640);
  };

  const pushVfx = (
    payload: {
      targetId: string;
      faction: FactionId;
      kind: CombatVfxItem['kind'];
      statusId?: StatusId;
      fromAlly?: boolean;
    },
    runId: number,
  ) => {
    if (runId !== queueRunId) return;
    const id = `vfx_${++vfxCounter}`;
    const item: CombatVfxItem = {
      id,
      targetId: payload.targetId,
      faction: payload.faction,
      kind: payload.kind,
      statusId: payload.statusId,
      fromAlly: payload.fromAlly,
      variant: vfxCounter % 3,
    };
    set((s) => ({ vfxItems: [...s.vfxItems, item] }));
    const ttl = payload.kind === 'heal' ? 920 : payload.kind === 'shield' ? 760 : 780;
    scheduleTimer(() => {
      if (runId !== queueRunId) return;
      set((s) => ({ vfxItems: s.vfxItems.filter((v) => v.id !== id) }));
    }, ttl);
  };

  const processQueue = async () => {
    if (isProcessingQueue) return;
    const myRunId = queueRunId;
    isProcessingQueue = true;
    set({ isAnimating: true });

    while (batchQueue.length > 0) {
      if (myRunId !== queueRunId) break;
      const batch = batchQueue.shift()!;
      const hasUlt = batch.events.some((e) => e.type === 'ULT_PANEL');
      let ultImpactPending = false;
      let lastCasterId: string | null = null;
      let activeCastKey = 0;

      let stateApplied = false;
      const applyStateNow = () => {
        if (stateApplied || myRunId !== queueRunId) return;
        stateApplied = true;
        set((s) => ({
          state: batch.nextState,
          turnDeadline: batch.nextTurnDeadline,
          selectedAction:
            batch.nextState.activeSide === s.yourSide ? s.selectedAction : null,
        }));
      };

      if (!hasUlt) {
        applyStateNow();
      }

      for (const ev of batch.events) {
        if (myRunId !== queueRunId) break;
        switch (ev.type) {
          case 'ULT_PANEL': {
            const ultCharDef = CHARACTER_BY_ID.get(ev.characterId);
            const ultFaction: FactionId = ultCharDef?.faction ?? 'hunters';
            soundManager.playSfx('ult_cutin');
            lastCasterId = ev.casterId;
            ultImpactPending = true;
            set({
              activeUltPanel: {
                casterId: ev.casterId,
                characterId: ev.characterId,
                quote: ev.quote,
              },
              bannerText: `بیداری: ${ultCharDef?.nameFa ?? ''}`,
            });
            const ok = await sleepCancellable(ULT_PANEL_DURATION_MS, myRunId);
            if (!ok) break;
            set({ activeUltPanel: null });
            // ضربه سینمایی و لرزش صحنه بلافاصله پس از اتمام بنر اولتیمیت (شدت متوسط، ۰.۹ ثانیه)
            triggerUltImpact(ultFaction, myRunId);
            const casterUnit =
              findUnit(batch.nextState, ev.casterId) ?? findUnit(get().state, ev.casterId);
            const casterIsMe = casterUnit ? casterUnit.side === get().yourSide : true;
            const ultVfxId = casterIsMe
              ? get().playerFinisherVfxId
              : get().opponentFinisherVfxId;
            const ultVfxKey = ++fxKeyCounter;
            set({
              activeFinisherVfx: {
                key: ultVfxKey,
                vfxId: ultVfxId,
                intensity: 'ult',
                label: 'اولتیمیت!',
              },
            });
            scheduleTimer(() => {
              if (myRunId !== queueRunId) return;
              set((s) => (s.activeFinisherVfx?.key === ultVfxKey ? { activeFinisherVfx: null } : s));
            }, 900);
            triggerScreenShake('ult', myRunId);
            applyStateNow();
            break;
          }

          case 'SKILL_CAST': {
            lastCasterId = ev.casterId;
            const unit = findUnit(batch.nextState, ev.casterId) ?? findUnit(get().state, ev.casterId);
            const charDef = unit ? CHARACTER_BY_ID.get(unit.characterId) : undefined;
            const skillName = charDef?.skills[ev.skillSlot]?.nameFa ?? '';
            const castFaction: FactionId = unit?.faction ?? charDef?.faction ?? 'hunters';
            const fromAlly = unit ? unit.side === get().yourSide : true;
            const myCastKey = ++activeCastKey;
            set({
              castingUnitId: ev.casterId,
              castingFaction: castFaction,
              castingFromAlly: fromAlly,
              bannerText: charDef ? `${charDef.nameFa}: «${skillName}»` : skillName,
            });
            // زمان کوتاه تا کاراکتر به اوج جهش برسد، سپس VFX ضربه هم‌زمان روی هدف منفجر می‌شود
            const ok = await sleepCancellable(230, myRunId);
            if (!ok) break;
            scheduleTimer(() => {
              if (myRunId !== queueRunId || activeCastKey !== myCastKey) return;
              set({ castingUnitId: null, castingFaction: null });
            }, 240);
            break;
          }

          case 'DAMAGE': {
            const sourceUnit =
              findUnit(batch.nextState, ev.sourceId) ??
              findUnit(get().state, ev.sourceId) ??
              (lastCasterId ? findUnit(batch.nextState, lastCasterId) : undefined);
            const sourceFaction: FactionId = sourceUnit?.faction ?? 'hunters';
            const fromAlly = sourceUnit ? sourceUnit.side === get().yourSide : true;
            const isUltHit = ultImpactPending;
            ultImpactPending = false;

            soundManager.playSfx(ev.isCrit || isUltHit ? 'hit_crit' : 'hit_normal');
            triggerShake(ev.targetId, myRunId, ev.isCrit || isUltHit);
            if (ev.isCrit) {
              triggerCritFlash(myRunId);
              triggerScreenShake('crit', myRunId);
            } else if (isUltHit) {
              triggerScreenShake('ult', myRunId);
            }

            pushVfx(
              {
                targetId: ev.targetId,
                faction: sourceFaction,
                kind: isUltHit ? 'ult_impact' : ev.isCrit ? 'crit' : 'hit',
                fromAlly,
              },
              myRunId,
            );

            const totalText =
              ev.amount > 0
                ? `-${formatFaNumber(ev.amount)}${ev.shieldAbsorbed > 0 ? ` (سپر ${formatFaNumber(ev.shieldAbsorbed)})` : ''}`
                : `سپر -${formatFaNumber(ev.shieldAbsorbed)}`;
            if (ev.isCounter) {
              pushFloating(ev.targetId, `ضدحمله ${totalText}`, 'counter', myRunId);
            } else if (ev.isCrit) {
              pushFloating(ev.targetId, `کریت! ${totalText}`, 'crit', myRunId);
            } else {
              pushFloating(ev.targetId, totalText, 'damage', myRunId);
            }
            await sleepCancellable(ev.isCrit || isUltHit ? 400 : 340, myRunId);
            break;
          }

          case 'HEAL': {
            if (ev.amount > 0) {
              const targetUnit =
                findUnit(batch.nextState, ev.targetId) ?? findUnit(get().state, ev.targetId);
              soundManager.playSfx('heal');
              pushVfx(
                {
                  targetId: ev.targetId,
                  faction: targetUnit?.faction ?? 'cultivation',
                  kind: 'heal',
                },
                myRunId,
              );
              pushFloating(ev.targetId, `+${formatFaNumber(ev.amount)}`, 'heal', myRunId);
              await sleepCancellable(290, myRunId);
            }
            break;
          }

          case 'SHIELD': {
            if (ev.amount > 0) {
              const targetUnit =
                findUnit(batch.nextState, ev.targetId) ?? findUnit(get().state, ev.targetId);
              soundManager.playSfx('shield');
              pushVfx(
                {
                  targetId: ev.targetId,
                  faction: targetUnit?.faction ?? 'tower_magic',
                  kind: 'shield',
                },
                myRunId,
              );
            }
            pushFloating(ev.targetId, `+${formatFaNumber(ev.amount)} سپر`, 'shield', myRunId);
            await sleepCancellable(260, myRunId);
            break;
          }

          case 'STATUS_APPLIED': {
            const visual = STATUS_VISUALS[ev.status];
            const targetUnit =
              findUnit(batch.nextState, ev.targetId) ?? findUnit(get().state, ev.targetId);
            soundManager.playSfx(visual.isBuff ? 'buff' : 'debuff');
            pushVfx(
              {
                targetId: ev.targetId,
                faction: targetUnit?.faction ?? 'tower_magic',
                kind: 'status',
                statusId: ev.status,
              },
              myRunId,
            );
            pushFloating(ev.targetId, `${visual.icon} ${visual.labelFa}`, 'status', myRunId);
            await sleepCancellable(220, myRunId);
            break;
          }

          case 'STATUS_TICK': {
            if (ev.status === 'regen') {
              if (ev.amount > 0) {
                pushVfx(
                  { targetId: ev.targetId, faction: 'cultivation', kind: 'heal' },
                  myRunId,
                );
                pushFloating(ev.targetId, `+${formatFaNumber(ev.amount)} جان`, 'heal', myRunId);
              }
            } else {
              triggerShake(ev.targetId, myRunId, false);
              pushVfx(
                {
                  targetId: ev.targetId,
                  faction: ev.status === 'poison' ? 'cultivation' : 'murim',
                  kind: 'status',
                  statusId: ev.status === 'fatigue' ? undefined : ev.status,
                },
                myRunId,
              );
              const icon =
                ev.status === 'bleed'
                  ? 'خونریزی '
                  : ev.status === 'poison'
                    ? 'سم '
                    : 'خستگی ';
              pushFloating(ev.targetId, `-${formatFaNumber(ev.amount)} ${icon}`, 'damage', myRunId);
            }
            await sleepCancellable(300, myRunId);
            break;
          }

          case 'CHEAT_DEATH': {
            pushFloating(ev.targetId, 'فرار از مرگ!', 'cheat_death', myRunId);
            await sleepCancellable(420, myRunId);
            break;
          }

          case 'UNIT_DIED': {
            soundManager.playSfx('unit_die');
            pushFloating(ev.targetId, 'حذف شد', 'dead', myRunId);
            const attackerUnit = lastCasterId
              ? (findUnit(batch.nextState, lastCasterId) ?? findUnit(get().state, lastCasterId))
              : undefined;
            const victim =
              findUnit(batch.nextState, ev.targetId) ?? findUnit(get().state, ev.targetId);
            const attackerIsMe = attackerUnit
              ? attackerUnit.side === get().yourSide
              : victim
                ? victim.side !== get().yourSide
                : true;
            const vfxId = attackerIsMe
              ? get().playerFinisherVfxId
              : get().opponentFinisherVfxId;
            const vfxKey = ++fxKeyCounter;
            set({
              activeFinisherVfx: {
                key: vfxKey,
                vfxId,
                intensity: 'ko',
                label: 'ضربه نهایی!',
              },
            });
            triggerScreenShake('ko', myRunId);
            scheduleTimer(() => {
              if (myRunId !== queueRunId) return;
              set((s) => (s.activeFinisherVfx?.key === vfxKey ? { activeFinisherVfx: null } : s));
            }, 1300);
            await sleepCancellable(360, myRunId);
            break;
          }

          case 'TURN_START': {
            const isMine = ev.activeSide === get().yourSide;
            if (isMine) {
              soundManager.playSfx('turn_start');
            }
            set({
              bannerText: isMine
                ? `نوبت ${formatFaNumber(ev.turn)} — نوبت شماست!`
                : `نوبت ${formatFaNumber(ev.turn)} — نوبت حریف`,
            });
            await sleepCancellable(220, myRunId);
            break;
          }

          case 'MATCH_END': {
            const won = ev.winner === get().yourSide;
            soundManager.playSfx(won ? 'victory' : 'defeat');
            set({ bannerText: won ? 'پیروزی!' : 'شکست!' });
            await sleepCancellable(250, myRunId);
            break;
          }

          default:
            break;
        }
      }

      if (myRunId !== queueRunId) break;
      applyStateNow();
    }

    if (myRunId === queueRunId) {
      isProcessingQueue = false;
      set({
        isAnimating: false,
        castingUnitId: null,
        castingFaction: null,
      });
    }
  };

  return {
    connected: false,
    matchId: null,
    matchMode: 'practice',
    pveStage: null,
    arenaThemeId: 'theme_default',
    yourSide: 'p1',
    playerName: 'شما',
    playerTrophies: 0,
    playerAvatarHeroId: null,
    playerFrameId: 'frame_default',
    playerCollectorAvatarId: null,
    playerBannerId: 'banner_default',
    playerTitleId: 'title_rookie',
    playerFinisherVfxId: 'vfx_default',
    playerArenaThemeId: 'theme_default',
    opponentName: 'حریف',
    opponentTrophies: 0,
    opponentAvatarHeroId: null,
    opponentFrameId: 'frame_default',
    opponentCollectorAvatarId: null,
    opponentBannerId: 'banner_default',
    opponentTitleId: 'title_rookie',
    opponentFinisherVfxId: 'vfx_default',
    opponentArenaThemeId: 'theme_default',
    activeFinisherVfx: null,
    wasReconnected: false,
    lastReward: null,
    state: null,
    turnDeadline: 0,

    selectedAction: null,

    shakingUnits: {},
    screenShake: null,
    critFlashKey: null,
    ultImpact: null,
    castingUnitId: null,
    castingFaction: null,
    castingFromAlly: true,
    vfxItems: [],
    floatingTexts: [],
    activeUltPanel: null,
    activeEmotes: {},
    emoteCooldownUntil: 0,
    bannerText: null,
    errorToast: null,
    isAnimating: false,

    setConnected: (connected) => set({ connected }),

    setMatchState: ({
      matchId,
      yourSide,
      state,
      turnDeadline,
      matchMode,
      pveStage,
      reconnected,
      arenaThemeId,
      playerName,
      playerTrophies,
      playerAvatarHeroId,
      playerFrameId,
      playerCollectorAvatarId,
      playerBannerId,
      playerTitleId,
      playerFinisherVfxId,
      playerArenaThemeId,
      opponentName,
      opponentTrophies,
      opponentAvatarHeroId,
      opponentFrameId,
      opponentCollectorAvatarId,
      opponentBannerId,
      opponentTitleId,
      opponentFinisherVfxId,
      opponentArenaThemeId,
    }) => {
      const isNewMatch = get().matchId !== matchId;
      queueRunId += 1;
      batchQueue = [];
      isProcessingQueue = false;
      clearAllTimersAndSleeps();
      set({
        matchId,
        matchMode: matchMode ?? 'practice',
        pveStage: matchMode === 'pve' ? (pveStage ?? null) : null,
        arenaThemeId: arenaThemeId ?? playerArenaThemeId ?? 'theme_default',
        yourSide,
        playerName: playerName ?? 'شما',
        playerTrophies: playerTrophies ?? 0,
        playerAvatarHeroId: playerAvatarHeroId ?? null,
        playerFrameId: playerFrameId ?? 'frame_default',
        playerCollectorAvatarId: playerCollectorAvatarId ?? null,
        playerBannerId: playerBannerId ?? 'banner_default',
        playerTitleId: playerTitleId ?? 'title_rookie',
        playerFinisherVfxId: playerFinisherVfxId ?? 'vfx_default',
        playerArenaThemeId: playerArenaThemeId ?? 'theme_default',
        opponentName: opponentName ?? 'حریف',
        opponentTrophies: opponentTrophies ?? 0,
        opponentAvatarHeroId: opponentAvatarHeroId ?? null,
        opponentFrameId: opponentFrameId ?? 'frame_default',
        opponentCollectorAvatarId: opponentCollectorAvatarId ?? null,
        opponentBannerId: opponentBannerId ?? 'banner_default',
        opponentTitleId: opponentTitleId ?? 'title_rookie',
        opponentFinisherVfxId: opponentFinisherVfxId ?? 'vfx_default',
        opponentArenaThemeId: opponentArenaThemeId ?? 'theme_default',
        activeFinisherVfx: null,
        wasReconnected: Boolean(reconnected),
        lastReward: null,
        state,
        turnDeadline,
        selectedAction: null,
        activeUltPanel: null,
        activeEmotes: {},
        emoteCooldownUntil: isNewMatch ? 0 : get().emoteCooldownUntil,
        vfxItems: [],
        floatingTexts: [],
        shakingUnits: {},
        screenShake: null,
        critFlashKey: null,
        ultImpact: null,
        castingUnitId: null,
        castingFaction: null,
        errorToast: null,
        isAnimating: false,
        bannerText: reconnected
          ? `اتصال بازیابی شد! نوبت ${formatFaNumber(state.turn)}`
          : state.activeSide === yourSide
            ? `نوبت ${formatFaNumber(state.turn)} — نوبت شماست!`
            : `نوبت ${formatFaNumber(state.turn)} — نوبت حریف...`,
      });
      if (isNewMatch && !reconnected && state.activeSide === yourSide && !state.winner) {
        soundManager.playSfx('turn_start');
      }
    },

    setMatchReward: (reward) => set({ lastReward: reward }),

    enqueueEventBatch: (batch) => {
      if (!get().matchId) return;
      batchQueue.push(batch);
      void processQueue();
    },

    setSelectedAction: (action) => set({ selectedAction: action }),

    pushEmote: (side, emoteId) => {
      if (side !== get().yourSide && useSettingsStore.getState().muteOpponentStickers) {
        return;
      }
      soundManager.playStickerPop();
      const id = ++emoteCounter;
      const myRunId = queueRunId;
      set((s) => ({
        activeEmotes: {
          ...s.activeEmotes,
          [side]: { side, emoteId, id },
        },
      }));
      scheduleTimer(() => {
        if (myRunId !== queueRunId) return;
        set((s) => {
          if (s.activeEmotes[side]?.id !== id) return s;
          const next = { ...s.activeEmotes };
          delete next[side];
          return { activeEmotes: next };
        });
      }, EMOTE_DISPLAY_MS);
    },

    tryConsumeEmoteCooldown: () => {
      const now = Date.now();
      if (now < get().emoteCooldownUntil) return false;
      set({ emoteCooldownUntil: now + EMOTE_COOLDOWN_MS });
      return true;
    },

    showError: (message) => {
      if (errorTimer) clearTimeout(errorTimer);
      set({ errorToast: message });
      errorTimer = setTimeout(() => {
        errorTimer = null;
        set({ errorToast: null });
      }, 2600);
    },

    leaveMatch: () => {
      get().resetBattle();
    },

    resetBattle: () => {
      queueRunId += 1;
      batchQueue = [];
      isProcessingQueue = false;
      clearAllTimersAndSleeps();
      set({
        matchId: null,
        matchMode: 'practice',
        pveStage: null,
        arenaThemeId: 'theme_default',
        playerAvatarHeroId: null,
        opponentAvatarHeroId: null,
        activeFinisherVfx: null,
        wasReconnected: false,
        state: null,
        turnDeadline: 0,
        lastReward: null,
        selectedAction: null,
        activeUltPanel: null,
        activeEmotes: {},
        emoteCooldownUntil: 0,
        vfxItems: [],
        floatingTexts: [],
        shakingUnits: {},
        screenShake: null,
        critFlashKey: null,
        ultImpact: null,
        castingUnitId: null,
        castingFaction: null,
        bannerText: null,
        errorToast: null,
        isAnimating: false,
      });
    },
  };
});
