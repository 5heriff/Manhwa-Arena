import { randomUUID } from 'node:crypto';
import {
  BattleState,
  CHARACTER_BY_ID,
  CHARACTERS,
  CHARACTERS_CATALOG,
  CombatActionInput,
  CombatEvent,
  MatchMode,
  PlayerSide,
  TEAM_SIZE,
  TeamMemberSelection,
  TURN_DURATION_MS,
} from '@manhwa-arena/shared';
import { BotAI } from '../engine/BotAI.js';
import { CombatEngine } from '../engine/CombatEngine.js';

export interface MatchParticipantMeta {
  dbUserId?: string;
  userId: string;
  username: string;
  trophies: number;
}

export interface MatchRecord {
  matchId: string;
  mode: MatchMode;
  state: BattleState;
  turnDeadline: number;
  isBotMatch: boolean;
  botSide?: PlayerSide;
  playerSockets: Partial<Record<PlayerSide, string>>;
  participants: Record<PlayerSide, MatchParticipantMeta>;
  rewardProcessed: boolean;
  createdAt: number;
}

/**
 * لایه ذخیره‌سازی اتاق‌های مبارزه.
 */
export interface IMatchStore {
  get(matchId: string): MatchRecord | undefined;
  set(match: MatchRecord): void;
  delete(matchId: string): void;
  findBySocketId(socketId: string): MatchRecord | undefined;
}

export class InMemoryMatchStore implements IMatchStore {
  private readonly matches = new Map<string, MatchRecord>();

  public get(matchId: string): MatchRecord | undefined {
    return this.matches.get(matchId);
  }

  public set(match: MatchRecord): void {
    this.matches.set(match.matchId, match);
  }

  public delete(matchId: string): void {
    this.matches.delete(matchId);
  }

  public findBySocketId(socketId: string): MatchRecord | undefined {
    for (const match of this.matches.values()) {
      if (match.playerSockets.p1 === socketId || match.playerSockets.p2 === socketId) {
        return match;
      }
    }
    return undefined;
  }
}

export interface MatchManagerCallbacks {
  onEvents: (matchId: string, events: CombatEvent[], state: BattleState, turnDeadline: number) => void;
  onMatchEnded?: (match: MatchRecord) => void | Promise<void>;
}

interface MatchRuntime {
  turnTimer?: NodeJS.Timeout;
  botRunId: number;
}

export class MatchManager {
  private readonly engine: CombatEngine;
  private readonly botAI: BotAI;
  private readonly store: IMatchStore;
  private readonly runtimes = new Map<string, MatchRuntime>();
  private readonly callbacks: MatchManagerCallbacks;

  constructor(callbacks: MatchManagerCallbacks, store: IMatchStore = new InMemoryMatchStore()) {
    this.engine = new CombatEngine([...CHARACTERS]);
    this.botAI = new BotAI(CHARACTER_BY_ID);
    this.store = store;
    this.callbacks = callbacks;
  }

  /** ساخت مسابقه مقابل ربات (تمرینی یا برآمده از مچ‌میکینگ) */
  public createBotMatch(
    socketId: string,
    userId: string,
    playerTeamInput?: TeamMemberSelection[],
    botTeamInput?: TeamMemberSelection[],
    options?: {
      mode?: 'bot' | 'practice';
      playerMeta?: Partial<MatchParticipantMeta>;
      botName?: string;
      botTrophies?: number;
    },
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    const existing = this.store.findBySocketId(socketId);
    if (existing) {
      this.cleanupMatch(existing.matchId);
    }

    const playerTeam = this.normalizeTeam(playerTeamInput, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);
    const botTeam = this.normalizeTeam(botTeamInput, ['chung_myung', 'arthur_leywin', 'bai_xiaochun']);

    const matchId = `match_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId, team: playerTeam },
      { userId: 'bot_arena_ai', team: botTeam },
    );

    const mode: MatchMode = options?.mode ?? 'practice';
    const turnDeadline = Date.now() + TURN_DURATION_MS;
    const match: MatchRecord = {
      matchId,
      mode,
      state,
      turnDeadline,
      isBotMatch: true,
      botSide: 'p2',
      playerSockets: { p1: socketId },
      participants: {
        p1: {
          dbUserId: options?.playerMeta?.dbUserId,
          userId,
          username: options?.playerMeta?.username ?? 'قهرمان آرنا',
          trophies: options?.playerMeta?.trophies ?? 0,
        },
        p2: {
          userId: 'bot_arena_ai',
          username: options?.botName ?? 'ربات تمرینی آرنا',
          trophies: options?.botTrophies ?? 0,
        },
      },
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { botRunId: 0 });
    this.scheduleTurnTimer(matchId);

    if (match.isBotMatch && match.state.activeSide === match.botSide) {
      this.triggerBotTurn(matchId);
    }

    return { match, initialEvents: events };
  }

  /** ساخت مسابقه PvP بین دو بازیکن واقعی */
  public createPvpMatch(
    p1: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
    p2: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    for (const sid of [p1.socketId, p2.socketId]) {
      const existing = this.store.findBySocketId(sid);
      if (existing) this.cleanupMatch(existing.matchId);
    }

    const p1Team = this.normalizeTeam(p1.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);
    const p2Team = this.normalizeTeam(p2.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);

    const matchId = `pvp_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId: p1.meta.userId, team: p1Team },
      { userId: p2.meta.userId, team: p2Team },
    );

    const turnDeadline = Date.now() + TURN_DURATION_MS;
    const match: MatchRecord = {
      matchId,
      mode: 'pvp',
      state,
      turnDeadline,
      isBotMatch: false,
      playerSockets: { p1: p1.socketId, p2: p2.socketId },
      participants: { p1: p1.meta, p2: p2.meta },
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { botRunId: 0 });
    this.scheduleTurnTimer(matchId);

    return { match, initialEvents: events };
  }

  public getMatch(matchId: string): MatchRecord | undefined {
    return this.store.get(matchId);
  }

  public handlePlayerAction(
    matchId: string,
    side: PlayerSide,
    action: Omit<CombatActionInput, 'side'>,
  ): { ok: boolean; error?: string; events: CombatEvent[] } {
    const match = this.store.get(matchId);
    if (!match) return { ok: false, error: 'MATCH_NOT_FOUND', events: [] };

    const result = this.engine.executeAction(match.state, { ...action, side });
    if (!result.ok) return result;

    this.callbacks.onEvents(matchId, result.events, match.state, match.turnDeadline);

    if (match.state.winner) {
      this.finalizeMatch(match);
    }

    return result;
  }

  public handleEndTurn(
    matchId: string,
    requestingSide?: PlayerSide,
  ): { ok: boolean; error?: string; events: CombatEvent[] } {
    const match = this.store.get(matchId);
    if (!match) return { ok: false, error: 'MATCH_NOT_FOUND', events: [] };
    if (match.state.winner) return { ok: false, error: 'MATCH_ALREADY_ENDED', events: [] };
    if (requestingSide && match.state.activeSide !== requestingSide) {
      return { ok: false, error: 'NOT_YOUR_TURN', events: [] };
    }

    this.stopTimers(matchId);

    const events = this.engine.endTurn(match.state);
    match.turnDeadline = Date.now() + TURN_DURATION_MS;
    this.store.set(match);

    this.callbacks.onEvents(matchId, events, match.state, match.turnDeadline);

    if (match.state.winner) {
      this.finalizeMatch(match);
    } else {
      this.scheduleTurnTimer(matchId);
      if (match.isBotMatch && match.state.activeSide === match.botSide) {
        this.triggerBotTurn(matchId);
      }
    }

    return { ok: true, events };
  }

  public handleDisconnect(socketId: string): void {
    const match = this.store.findBySocketId(socketId);
    if (!match) return;

    if (match.isBotMatch) {
      this.cleanupMatch(match.matchId);
      return;
    }

    // در PvP اگر یکی قطع شد و مسابقه هنوز تمام نشده، طرف مقابل برنده است
    if (!match.state.winner) {
      const winnerSide: PlayerSide = match.playerSockets.p1 === socketId ? 'p2' : 'p1';
      match.state.winner = winnerSide;
      this.callbacks.onEvents(
        match.matchId,
        [{ type: 'MATCH_END', winner: winnerSide }],
        match.state,
        match.turnDeadline,
      );
      this.finalizeMatch(match);
    }
  }

  public cleanupMatch(matchId: string): void {
    this.stopTimers(matchId);
    this.runtimes.delete(matchId);
    this.store.delete(matchId);
  }

  private finalizeMatch(match: MatchRecord): void {
    this.stopTimers(match.matchId);
    if (match.rewardProcessed || !match.state.winner) return;
    match.rewardProcessed = true;
    void this.callbacks.onMatchEnded?.(match);
  }

  private scheduleTurnTimer(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;

    if (runtime.turnTimer) {
      clearTimeout(runtime.turnTimer);
    }

    runtime.turnTimer = setTimeout(() => {
      const match = this.store.get(matchId);
      if (!match || match.state.winner) return;
      this.handleEndTurn(matchId);
    }, TURN_DURATION_MS);
  }

  private triggerBotTurn(matchId: string): void {
    const match = this.store.get(matchId);
    const runtime = this.runtimes.get(matchId);
    if (!match || !runtime || !match.botSide) return;

    const botSide = match.botSide;
    runtime.botRunId += 1;
    const currentRunId = runtime.botRunId;

    void this.botAI.runTurn({
      botSide,
      getState: () => this.store.get(matchId)?.state,
      isCancelled: () => {
        const rt = this.runtimes.get(matchId);
        return !rt || rt.botRunId !== currentRunId;
      },
      executeAction: (action) => {
        const res = this.handlePlayerAction(matchId, botSide, {
          casterId: action.casterId,
          skillSlot: action.skillSlot,
          targetId: action.targetId,
        });
        return res.ok;
      },
      endTurn: () => {
        this.handleEndTurn(matchId, botSide);
      },
    });
  }

  private stopTimers(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;
    if (runtime.turnTimer) {
      clearTimeout(runtime.turnTimer);
      runtime.turnTimer = undefined;
    }
    runtime.botRunId += 1;
  }

  private normalizeTeam(
    team: TeamMemberSelection[] | undefined,
    fallbackIds: string[],
  ): TeamMemberSelection[] {
    if (team && team.length === TEAM_SIZE) {
      const valid = team.every((m) => CHARACTER_BY_ID.has(m.characterId));
      if (valid) {
        return team.map((m) => {
          const def = CHARACTER_BY_ID.get(m.characterId)!;
          const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
          const clampedLevel = Math.max(
            rarity.startLevel,
            Math.min(rarity.maxLevel, Math.round(m.level || rarity.startLevel)),
          );
          return { characterId: m.characterId, level: clampedLevel };
        });
      }
    }

    return fallbackIds.map((id) => {
      const def = CHARACTER_BY_ID.get(id) ?? CHARACTERS[0];
      if (!def) throw new Error('Character catalog is empty');
      const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
      return {
        characterId: def.id,
        level: rarity.startLevel,
      };
    });
  }
}
