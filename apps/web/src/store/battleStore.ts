import { create } from 'zustand';
import {
  BattleState,
  CHARACTER_BY_ID,
  CombatEvent,
  EmoteId,
  MatchMode,
  MatchRewardDTO,
  PlayerSide,
  SkillSlot,
} from '@manhwa-arena/shared';
import { STATUS_VISUALS } from '../components/arena/constants';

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
  yourSide: PlayerSide;
  playerName: string;
  playerTrophies: number;
  opponentName: string;
  opponentTrophies: number;
  lastReward: MatchRewardDTO | null;
  state: BattleState | null;
  turnDeadline: number;

  selectedAction: SelectedSkillAction | null;

  shakingUnits: Record<string, number>;
  castingUnitId: string | null;
  floatingTexts: FloatingTextItem[];
  activeUltPanel: ActiveUltPanel | null;
  activeEmotes: Partial<Record<PlayerSide, ActiveEmoteBubble>>;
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
    playerName?: string;
    playerTrophies?: number;
    opponentName?: string;
    opponentTrophies?: number;
  }) => void;
  setMatchReward: (reward: MatchRewardDTO) => void;
  enqueueEventBatch: (batch: PendingBatch) => void;
  setSelectedAction: (action: SelectedSkillAction | null) => void;
  pushEmote: (side: PlayerSide, emoteId: EmoteId) => void;
  showError: (message: string) => void;
  leaveMatch: () => void;
}

let floatCounter = 0;
let emoteCounter = 0;
let batchQueue: PendingBatch[] = [];
let isProcessingQueue = false;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useBattleStore = create<BattleStore>((set, get) => {
  const pushFloating = (
    targetId: string,
    text: string,
    kind: FloatingTextItem['kind'],
  ) => {
    const id = `ft_${++floatCounter}`;
    set((s) => ({
      floatingTexts: [...s.floatingTexts, { id, targetId, text, kind }],
    }));
    setTimeout(() => {
      set((s) => ({
        floatingTexts: s.floatingTexts.filter((item) => item.id !== id),
      }));
    }, 1000);
  };

  const triggerShake = (targetId: string) => {
    set((s) => ({
      shakingUnits: { ...s.shakingUnits, [targetId]: Date.now() + Math.random() },
    }));
    setTimeout(() => {
      set((s) => {
        const next = { ...s.shakingUnits };
        delete next[targetId];
        return { shakingUnits: next };
      });
    }, 450);
  };

  const processQueue = async () => {
    if (isProcessingQueue) return;
    isProcessingQueue = true;
    set({ isAnimating: true });

    while (batchQueue.length > 0) {
      const batch = batchQueue.shift()!;
      const hasUlt = batch.events.some((e) => e.type === 'ULT_PANEL');

      let stateApplied = false;
      const applyStateNow = () => {
        if (stateApplied) return;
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
        switch (ev.type) {
          case 'ULT_PANEL': {
            set({
              activeUltPanel: {
                casterId: ev.casterId,
                characterId: ev.characterId,
                quote: ev.quote,
              },
              bannerText: `بیداری: ${CHARACTER_BY_ID.get(ev.characterId)?.nameFa ?? ''}`,
            });
            await sleep(2000);
            set({ activeUltPanel: null });
            applyStateNow();
            break;
          }

          case 'SKILL_CAST': {
            const unit =
              batch.nextState.players.p1.units.find((u) => u.instanceId === ev.casterId) ??
              batch.nextState.players.p2.units.find((u) => u.instanceId === ev.casterId);
            const charDef = unit ? CHARACTER_BY_ID.get(unit.characterId) : undefined;
            const skillName = charDef?.skills[ev.skillSlot]?.nameFa ?? '';
            set({
              castingUnitId: ev.casterId,
              bannerText: charDef ? `${charDef.nameFa}: «${skillName}»` : skillName,
            });
            await sleep(360);
            set({ castingUnitId: null });
            break;
          }

          case 'DAMAGE': {
            triggerShake(ev.targetId);
            const totalText =
              ev.amount > 0
                ? `-${ev.amount}${ev.shieldAbsorbed > 0 ? ` (🛡️${ev.shieldAbsorbed})` : ''}`
                : `🛡️ -${ev.shieldAbsorbed}`;
            if (ev.isCounter) {
              pushFloating(ev.targetId, `ضدحمله ${totalText}`, 'counter');
            } else if (ev.isCrit) {
              pushFloating(ev.targetId, `کریت! ${totalText}`, 'crit');
            } else {
              pushFloating(ev.targetId, totalText, 'damage');
            }
            await sleep(340);
            break;
          }

          case 'HEAL': {
            if (ev.amount > 0) {
              pushFloating(ev.targetId, `+${ev.amount}`, 'heal');
              await sleep(260);
            }
            break;
          }

          case 'SHIELD': {
            pushFloating(ev.targetId, `+${ev.amount} 🛡️`, 'shield');
            await sleep(240);
            break;
          }

          case 'STATUS_APPLIED': {
            const visual = STATUS_VISUALS[ev.status];
            pushFloating(ev.targetId, `${visual.icon} ${visual.labelFa}`, 'status');
            await sleep(200);
            break;
          }

          case 'STATUS_TICK': {
            if (ev.status === 'regen') {
              if (ev.amount > 0) pushFloating(ev.targetId, `+${ev.amount} 💚`, 'heal');
            } else {
              triggerShake(ev.targetId);
              const icon = ev.status === 'bleed' ? '🩸' : '☠️';
              pushFloating(ev.targetId, `-${ev.amount} ${icon}`, 'damage');
            }
            await sleep(300);
            break;
          }

          case 'CHEAT_DEATH': {
            pushFloating(ev.targetId, '🪽 فرار از مرگ!', 'cheat_death');
            await sleep(420);
            break;
          }

          case 'UNIT_DIED': {
            pushFloating(ev.targetId, '💀 حذف شد', 'dead');
            await sleep(320);
            break;
          }

          case 'TURN_START': {
            const isMine = ev.activeSide === get().yourSide;
            set({
              bannerText: isMine
                ? `نوبت ${ev.turn} — نوبت شماست!`
                : `نوبت ${ev.turn} — نوبت حریف`,
            });
            await sleep(220);
            break;
          }

          case 'MATCH_END': {
            const won = ev.winner === get().yourSide;
            set({ bannerText: won ? '🏆 پیروزی!' : '💀 شکست!' });
            await sleep(250);
            break;
          }

          default:
            break;
        }
      }

      applyStateNow();
    }

    isProcessingQueue = false;
    set({ isAnimating: false });
  };

  return {
    connected: false,
    matchId: null,
    matchMode: 'practice',
    yourSide: 'p1',
    playerName: 'شما',
    playerTrophies: 0,
    opponentName: 'ربات آرنا',
    opponentTrophies: 0,
    lastReward: null,
    state: null,
    turnDeadline: 0,

    selectedAction: null,

    shakingUnits: {},
    castingUnitId: null,
    floatingTexts: [],
    activeUltPanel: null,
    activeEmotes: {},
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
      playerName,
      playerTrophies,
      opponentName,
      opponentTrophies,
    }) => {
      batchQueue = [];
      set({
        matchId,
        matchMode: matchMode ?? 'practice',
        yourSide,
        playerName: playerName ?? 'شما',
        playerTrophies: playerTrophies ?? 0,
        opponentName: opponentName ?? 'ربات آرنا',
        opponentTrophies: opponentTrophies ?? 0,
        lastReward: null,
        state,
        turnDeadline,
        selectedAction: null,
        activeUltPanel: null,
        activeEmotes: {},
        floatingTexts: [],
        shakingUnits: {},
        castingUnitId: null,
        bannerText:
          state.activeSide === yourSide
            ? 'نوبت ۱ — نوبت شماست!'
            : 'نوبت ۱ — نوبت حریف...',
      });
    },

    setMatchReward: (reward) => set({ lastReward: reward }),

    enqueueEventBatch: (batch) => {
      batchQueue.push(batch);
      void processQueue();
    },

    setSelectedAction: (action) => set({ selectedAction: action }),

    pushEmote: (side, emoteId) => {
      const id = ++emoteCounter;
      set((s) => ({
        activeEmotes: {
          ...s.activeEmotes,
          [side]: { side, emoteId, id },
        },
      }));
      setTimeout(() => {
        set((s) => {
          if (s.activeEmotes[side]?.id !== id) return s;
          const next = { ...s.activeEmotes };
          delete next[side];
          return { activeEmotes: next };
        });
      }, 2600);
    },

    showError: (message) => {
      if (errorTimer) clearTimeout(errorTimer);
      set({ errorToast: message });
      errorTimer = setTimeout(() => {
        set({ errorToast: null });
      }, 2600);
    },

    leaveMatch: () => {
      batchQueue = [];
      set({
        matchId: null,
        state: null,
        lastReward: null,
        selectedAction: null,
        activeUltPanel: null,
        activeEmotes: {},
        floatingTexts: [],
        bannerText: null,
      });
    },
  };
});
