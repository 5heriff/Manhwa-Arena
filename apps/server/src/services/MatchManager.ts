import { randomUUID } from 'node:crypto';
import {
  AUTO_END_TURN_DELAY_MS,
  BattleState,
  CHARACTER_BY_ID,
  CHARACTERS,
  CHARACTERS_CATALOG,
  CombatActionInput,
  CombatEvent,
  DEFAULT_ARENA_THEME_ID,
  FRIENDLY_DUEL_TOURNAMENT_LEVEL,
  MatchEndReason,
  MatchMode,
  PlayerSide,
  PveStageDef,
  RECONNECT_GRACE_MS,
  TEAM_SIZE,
  TOURNAMENT_STANDARD_LEVEL,
  TeamMemberSelection,
  TURN_DURATION_MS,
} from '@manhwa-arena/shared';
import { BotAI, type BotDifficulty } from '../engine/BotAI.js';
import { CombatEngine } from '../engine/CombatEngine.js';

export interface MatchParticipantMeta {
  dbUserId?: string;
  userId: string;
  username: string;
  trophies: number;
  avatarHeroId?: string | null;
  frameId?: string;
  collectorAvatarId?: string | null;
  bannerId?: string;
  titleId?: string;
  finisherVfxId?: string;
  arenaThemeId?: string;
}

export interface MatchSideStats {
  ultimatesCast: number;
  damageDealt: number;
}

export function resolveSharedArenaTheme(
  p1Theme?: string | null,
  p2Theme?: string | null,
  rng: () => number = Math.random,
): string {
  const t1 = p1Theme && p1Theme !== DEFAULT_ARENA_THEME_ID ? p1Theme : null;
  const t2 = p2Theme && p2Theme !== DEFAULT_ARENA_THEME_ID ? p2Theme : null;
  if (t1 && t2) {
    return rng() < 0.5 ? t1 : t2;
  }
  return t1 ?? t2 ?? DEFAULT_ARENA_THEME_ID;
}

export const MATCH_INTRO_DELAY_MS = 2400;
export const ROPE_PENALTY_TURN_DURATION_MS = 10_000;
export const ROPE_PENALTY_TIMEOUT_THRESHOLD = 2;
export const AFK_FORFEIT_TIMEOUT_THRESHOLD = 4;

const BOT_FIRST_ACTION_MIN_DELAY_MS = 1300;
const BOT_FIRST_ACTION_MAX_DELAY_MS = 2400;
const BOT_NEXT_ACTION_MIN_DELAY_MS = 1200;
const BOT_NEXT_ACTION_MAX_DELAY_MS = 2200;
const BOT_ULTIMATE_ACTION_MIN_DELAY_MS = 1600;
const BOT_ULTIMATE_ACTION_MAX_DELAY_MS = 2600;
const BOT_END_TURN_MIN_DELAY_MS = 700;
const BOT_END_TURN_MAX_DELAY_MS = 1300;
const BOT_MAX_ACTIONS_PER_TURN = 12;

/**
 * پاک‌سازی کامل BattleState پیش از ارسال به کلاینت:
 * خنثی‌سازی `rngSeed` تا هیچ کاربری نتواند کریتیکال یا استان/انجماد بعدی PRNG را پیش‌بینی کند.
 */
export function sanitizeBattleStateForClient(state: BattleState): BattleState {
  return {
    ...state,
    rngSeed: 0,
  };
}

export interface MatchRecord {
  matchId: string;
  mode: MatchMode;
  pveStage?: number;
  arenaThemeId: string;
  state: BattleState;
  turnDeadline: number;
  isBotMatch: boolean;
  botSide?: PlayerSide;
  /** صرفاً داخلی سرور — هرگز به کلاینت ارسال نشود */
  botDifficulty?: BotDifficulty;
  playerSockets: Partial<Record<PlayerSide, string>>;
  participants: Record<PlayerSide, MatchParticipantMeta>;
  stats: Record<PlayerSide, MatchSideStats>;
  consecutiveTimeouts: Record<PlayerSide, number>;
  actedInCurrentTurn: boolean;
  endedByForfeit?: boolean;
  endReason?: MatchEndReason;
  abandonedSide?: PlayerSide;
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
  countActive(): number;
  getAllActive?(): MatchRecord[];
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

  public countActive(): number {
    let active = 0;
    for (const match of this.matches.values()) {
      if (!match.state.winner) active += 1;
    }
    return active;
  }

  public getAllActive(): MatchRecord[] {
    const list: MatchRecord[] = [];
    for (const match of this.matches.values()) {
      if (!match.state.winner) list.push(match);
    }
    return list;
  }
}

export interface MatchManagerCallbacks {
  onEvents: (matchId: string, events: CombatEvent[], state: BattleState, turnDeadline: number) => void;
  onMatchEnded?: (match: MatchRecord) => void | Promise<void>;
  onMatchCleaned?: (match: MatchRecord) => void;
}

interface MatchRuntime {
  turnTimer?: NodeJS.Timeout;
  autoEndTurnTimer?: NodeJS.Timeout;
  botTimer?: NodeJS.Timeout;
  disconnectTimers: Partial<Record<PlayerSide, NodeJS.Timeout>>;
  botRunId: number;
  botAbort?: AbortController;
}

export interface MatchManagerOptions {
  reconnectGraceMs?: number;
  /** تأخیر نمایش صفحه VS در ابتدای نبرد (میلی‌ثانیه) */
  introDelayMs?: number;
  /** ضریب مقیاس مکث‌های ربات (۱ در پروداکشن، ۰ برای تست‌های سریع و قطعی) */
  botDelayScale?: number;
}

const BOT_USER_ID = 'bot_arena_ai';

export class MatchManager {
  private readonly engine: CombatEngine;
  private readonly botAI: BotAI;
  private readonly store: IMatchStore;
  private readonly runtimes = new Map<string, MatchRuntime>();
  private readonly userMatchMap = new Map<string, string>();
  private readonly callbacks: MatchManagerCallbacks;
  private readonly reconnectGraceMs: number;
  private readonly introDelayMs: number;
  private readonly botDelayScale: number;

  constructor(
    callbacks: MatchManagerCallbacks,
    store: IMatchStore = new InMemoryMatchStore(),
    options?: MatchManagerOptions,
  ) {
    this.engine = new CombatEngine([...CHARACTERS]);
    this.botAI = new BotAI(CHARACTER_BY_ID);
    this.store = store;
    this.callbacks = callbacks;
    this.reconnectGraceMs = options?.reconnectGraceMs ?? RECONNECT_GRACE_MS;
    this.introDelayMs = Math.max(0, options?.introDelayMs ?? MATCH_INTRO_DELAY_MS);
    this.botDelayScale = Math.max(0, options?.botDelayScale ?? 1);
  }

  /** ساخت مسابقه PvE (برج چالش) بر اساس فایل کانفیگ pve_stages.json */
  public createPveMatch(
    socketId: string,
    userId: string,
    playerTeamInput: TeamMemberSelection[] | undefined,
    stageDef: PveStageDef,
    playerMeta?: Partial<MatchParticipantMeta>,
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    return this.createBotMatch(socketId, userId, playerTeamInput, stageDef.enemies, {
      mode: 'pve',
      pveStage: stageDef.stage,
      playerMeta,
      botName: stageDef.enemyNameFa || stageDef.titleFa,
      botTrophies: 0,
      botDifficulty: stageDef.botDifficulty,
    });
  }

  /** ساخت مسابقه مقابل ربات (تمرینی، PvE یا برآمده از مچ‌میکینگ) */
  public createBotMatch(
    socketId: string,
    userId: string,
    playerTeamInput?: TeamMemberSelection[],
    botTeamInput?: TeamMemberSelection[],
    options?: {
      mode?: 'bot' | 'practice' | 'pve' | 'tournament';
      pveStage?: number;
      playerMeta?: Partial<MatchParticipantMeta>;
      botName?: string;
      botTrophies?: number;
      botDifficulty?: BotDifficulty;
      botAvatarHeroId?: string | null;
      botFrameId?: string;
      botBannerId?: string;
    },
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    const existingBySocket = this.store.findBySocketId(socketId);
    if (existingBySocket) {
      this.cleanupMatch(existingBySocket.matchId);
    }
    const existingByUser = this.userMatchMap.get(userId);
    if (existingByUser) {
      this.cleanupMatch(existingByUser);
    }

    const mode: MatchMode = options?.mode ?? 'practice';
    const rawPlayerTeam = this.normalizeTeam(playerTeamInput, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);
    const playerTeam =
      mode === 'tournament'
        ? rawPlayerTeam.map((m) => ({ characterId: m.characterId, level: TOURNAMENT_STANDARD_LEVEL }))
        : rawPlayerTeam;
    const botClampMode =
      mode === 'bot' || mode === 'practice' || mode === 'pve' ? 'matched_bot' : 'player';
    const rawBotTeam =
      mode === 'practice' && !botTeamInput
        ? this.buildPracticeBotTeam(playerTeam)
        : this.normalizeTeam(
            botTeamInput,
            ['jin_muwon', 'arthur_leywin', 'jin_taekyung'],
            botClampMode,
          );
    const botTeam =
      mode === 'tournament'
        ? rawBotTeam.map((m) => ({ characterId: m.characterId, level: TOURNAMENT_STANDARD_LEVEL }))
        : rawBotTeam;

    const matchIdPrefix =
      mode === 'pve' ? 'pve' : mode === 'tournament' ? 'tourn' : 'match';
    const matchId = `${matchIdPrefix}_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId, team: playerTeam },
      { userId: BOT_USER_ID, team: botTeam },
    );

    const firstTurnDurationMs = TURN_DURATION_MS + this.introDelayMs;
    const turnDeadline = Date.now() + firstTurnDurationMs;
    const botDifficulty: BotDifficulty =
      options?.botDifficulty ??
      (mode === 'practice' ? 'intermediate' : mode === 'tournament' ? 'skilled' : 'skilled');

    const match: MatchRecord = {
      matchId,
      mode,
      pveStage: mode === 'pve' ? options?.pveStage : undefined,
      arenaThemeId: resolveSharedArenaTheme(options?.playerMeta?.arenaThemeId, null),
      state,
      turnDeadline,
      isBotMatch: true,
      botSide: 'p2',
      botDifficulty,
      playerSockets: { p1: socketId },
      participants: {
        p1: {
          dbUserId: options?.playerMeta?.dbUserId,
          userId,
          username: options?.playerMeta?.username ?? 'قهرمان آرنا',
          trophies: options?.playerMeta?.trophies ?? 0,
          avatarHeroId: options?.playerMeta?.avatarHeroId ?? null,
          frameId: options?.playerMeta?.frameId,
          collectorAvatarId: options?.playerMeta?.collectorAvatarId ?? null,
          bannerId: options?.playerMeta?.bannerId,
          titleId: options?.playerMeta?.titleId,
          finisherVfxId: options?.playerMeta?.finisherVfxId,
          arenaThemeId: options?.playerMeta?.arenaThemeId,
        },
        p2: {
          userId: BOT_USER_ID,
          username: options?.botName ?? 'ربات تمرینی آرنا',
          trophies: options?.botTrophies ?? 0,
          avatarHeroId: options?.botAvatarHeroId ?? botTeam[0]?.characterId ?? null,
          frameId: options?.botFrameId,
          bannerId: options?.botBannerId,
        },
      },
      stats: {
        p1: { ultimatesCast: 0, damageDealt: 0 },
        p2: { ultimatesCast: 0, damageDealt: 0 },
      },
      consecutiveTimeouts: { p1: 0, p2: 0 },
      actedInCurrentTurn: false,
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { disconnectTimers: {}, botRunId: 0 });
    this.registerUserMappings(match);
    this.scheduleTurnTimer(matchId, firstTurnDurationMs);

    if (match.isBotMatch && match.state.activeSide === match.botSide) {
      this.triggerBotTurn(matchId, this.introDelayMs);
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
    for (const uid of [p1.meta.userId, p2.meta.userId]) {
      const existingId = this.userMatchMap.get(uid);
      if (existingId) this.cleanupMatch(existingId);
    }

    const p1Team = this.normalizeTeam(p1.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);
    const p2Team = this.normalizeTeam(p2.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']);

    const matchId = `pvp_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId: p1.meta.userId, team: p1Team },
      { userId: p2.meta.userId, team: p2Team },
    );

    const firstTurnDurationMs = TURN_DURATION_MS + this.introDelayMs;
    const turnDeadline = Date.now() + firstTurnDurationMs;
    const match: MatchRecord = {
      matchId,
      mode: 'pvp',
      arenaThemeId: resolveSharedArenaTheme(p1.meta.arenaThemeId, p2.meta.arenaThemeId),
      state,
      turnDeadline,
      isBotMatch: false,
      playerSockets: { p1: p1.socketId, p2: p2.socketId },
      participants: { p1: p1.meta, p2: p2.meta },
      stats: {
        p1: { ultimatesCast: 0, damageDealt: 0 },
        p2: { ultimatesCast: 0, damageDealt: 0 },
      },
      consecutiveTimeouts: { p1: 0, p2: 0 },
      actedInCurrentTurn: false,
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { disconnectTimers: {}, botRunId: 0 });
    this.registerUserMappings(match);
    this.scheduleTurnTimer(matchId, firstTurnDurationMs);

    return { match, initialEvents: events };
  }

  /** ساخت نبرد دوستانه با لول برابر (Tournament Standard — لول ۵) و بدون کاپ/پاداش */
  public createFriendlyMatch(
    p1: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
    p2: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    for (const sid of [p1.socketId, p2.socketId]) {
      const existing = this.store.findBySocketId(sid);
      if (existing) this.cleanupMatch(existing.matchId);
    }
    for (const uid of [p1.meta.userId, p2.meta.userId]) {
      const existingId = this.userMatchMap.get(uid);
      if (existingId) this.cleanupMatch(existingId);
    }

    const p1Team = this.normalizeTeam(p1.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']).map(
      (member) => ({
        characterId: member.characterId,
        level: FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      }),
    );
    const p2Team = this.normalizeTeam(p2.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']).map(
      (member) => ({
        characterId: member.characterId,
        level: FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      }),
    );

    const matchId = `friendly_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId: p1.meta.userId, team: p1Team },
      { userId: p2.meta.userId, team: p2Team },
    );

    const firstTurnDurationMs = TURN_DURATION_MS + this.introDelayMs;
    const turnDeadline = Date.now() + firstTurnDurationMs;
    const match: MatchRecord = {
      matchId,
      mode: 'friendly',
      arenaThemeId: resolveSharedArenaTheme(p1.meta.arenaThemeId, p2.meta.arenaThemeId),
      state,
      turnDeadline,
      isBotMatch: false,
      playerSockets: { p1: p1.socketId, p2: p2.socketId },
      participants: { p1: p1.meta, p2: p2.meta },
      stats: {
        p1: { ultimatesCast: 0, damageDealt: 0 },
        p2: { ultimatesCast: 0, damageDealt: 0 },
      },
      consecutiveTimeouts: { p1: 0, p2: 0 },
      actedInCurrentTurn: false,
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { disconnectTimers: {}, botRunId: 0 });
    this.registerUserMappings(match);
    this.scheduleTurnTimer(matchId, firstTurnDurationMs);

    return { match, initialEvents: events };
  }

  /** ساخت نبرد تورنمنت هفتگی بین دو بازیکن با لول برابر ۵ */
  public createTournamentMatch(
    p1: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
    p2: { socketId: string; meta: MatchParticipantMeta; team: TeamMemberSelection[] },
  ): { match: MatchRecord; initialEvents: CombatEvent[] } {
    for (const sid of [p1.socketId, p2.socketId]) {
      const existing = this.store.findBySocketId(sid);
      if (existing) this.cleanupMatch(existing.matchId);
    }
    for (const uid of [p1.meta.userId, p2.meta.userId]) {
      const existingId = this.userMatchMap.get(uid);
      if (existingId) this.cleanupMatch(existingId);
    }

    const p1Team = this.normalizeTeam(p1.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']).map(
      (member) => ({
        characterId: member.characterId,
        level: TOURNAMENT_STANDARD_LEVEL,
      }),
    );
    const p2Team = this.normalizeTeam(p2.team, ['han_yoojin', 'jin_taekyung', 'ryu_hanbin']).map(
      (member) => ({
        characterId: member.characterId,
        level: TOURNAMENT_STANDARD_LEVEL,
      }),
    );

    const matchId = `tourn_${randomUUID().slice(0, 8)}`;
    const { state, events } = this.engine.createMatch(
      matchId,
      { userId: p1.meta.userId, team: p1Team },
      { userId: p2.meta.userId, team: p2Team },
    );

    const firstTurnDurationMs = TURN_DURATION_MS + this.introDelayMs;
    const turnDeadline = Date.now() + firstTurnDurationMs;
    const match: MatchRecord = {
      matchId,
      mode: 'tournament',
      arenaThemeId: resolveSharedArenaTheme(p1.meta.arenaThemeId, p2.meta.arenaThemeId),
      state,
      turnDeadline,
      isBotMatch: false,
      playerSockets: { p1: p1.socketId, p2: p2.socketId },
      participants: { p1: p1.meta, p2: p2.meta },
      stats: {
        p1: { ultimatesCast: 0, damageDealt: 0 },
        p2: { ultimatesCast: 0, damageDealt: 0 },
      },
      consecutiveTimeouts: { p1: 0, p2: 0 },
      actedInCurrentTurn: false,
      rewardProcessed: false,
      createdAt: Date.now(),
    };

    this.store.set(match);
    this.runtimes.set(matchId, { disconnectTimers: {}, botRunId: 0 });
    this.registerUserMappings(match);
    this.scheduleTurnTimer(matchId, firstTurnDurationMs);

    return { match, initialEvents: events };
  }

  public getMatch(matchId: string): MatchRecord | undefined {
    return this.store.get(matchId);
  }

  /** تعداد نبردهای فعال در حال اجرا */
  public getActiveMatchCount(): number {
    return this.store.countActive();
  }

  /** دریافت مسابقه فعال کاربر بر اساس userId (برای بازیابی اتصال) */
  public getActiveMatchByUserId(
    userId: string,
  ): { match: MatchRecord; side: PlayerSide } | undefined {
    const matchId = this.userMatchMap.get(userId);
    if (!matchId) return undefined;

    const match = this.store.get(matchId);
    if (!match || match.state.winner) {
      this.userMatchMap.delete(userId);
      return undefined;
    }

    const side: PlayerSide | undefined =
      match.participants.p1.userId === userId
        ? 'p1'
        : match.participants.p2.userId === userId
          ? 'p2'
          : undefined;

    if (!side) {
      this.userMatchMap.delete(userId);
      return undefined;
    }

    return { match, side };
  }

  /** اتصال مجدد بازیکن پس از قطع اینترنت یا رفرش صفحه */
  public reconnectPlayer(
    userId: string,
    newSocketId: string,
  ): { match: MatchRecord; side: PlayerSide } | undefined {
    const active = this.getActiveMatchByUserId(userId);
    if (!active) return undefined;

    const { match, side } = active;
    const runtime = this.runtimes.get(match.matchId);
    if (runtime?.disconnectTimers[side]) {
      clearTimeout(runtime.disconnectTimers[side]);
      delete runtime.disconnectTimers[side];
    }

    match.playerSockets[side] = newSocketId;
    this.store.set(match);
    return { match, side };
  }

  /** بررسی اینکه آیا بازیکن در نوبت هنوز حرکت قانونی دارد یا خیر (منبع واحد سمت سرور) */
  public hasAnyExecutableAction(matchState: BattleState, playerSide: PlayerSide): boolean {
    return this.engine.hasAnyExecutableAction(matchState, playerSide);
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

    // ریست شمارنده تایم‌اوت هنگام اکشن دستی بازیکن
    match.consecutiveTimeouts[side] = 0;
    match.actedInCurrentTurn = true;

    this.accumulateMatchStats(match, result.events);
    this.callbacks.onEvents(matchId, result.events, match.state, match.turnDeadline);

    if (match.state.winner) {
      match.endReason = 'normal';
      match.abandonedSide = undefined;
      this.finalizeMatch(match);
    } else if (!match.isBotMatch || side !== match.botSide) {
      if (this.hasAnyExecutableAction(match.state, side)) {
        this.clearAutoEndTurnTimer(matchId);
      } else {
        this.scheduleAutoEndTurn(matchId, side);
      }
    }

    return result;
  }

  public handleEndTurn(
    matchId: string,
    requestingSide?: PlayerSide,
    options?: { isTimeout?: boolean },
  ): { ok: boolean; error?: string; events: CombatEvent[] } {
    const match = this.store.get(matchId);
    if (!match) return { ok: false, error: 'MATCH_NOT_FOUND', events: [] };
    if (match.state.winner) return { ok: false, error: 'MATCH_ALREADY_ENDED', events: [] };
    if (requestingSide && match.state.activeSide !== requestingSide) {
      return { ok: false, error: 'NOT_YOUR_TURN', events: [] };
    }

    this.stopTimers(matchId);

    const endingSide = match.state.activeSide;
    const isBotTurn = Boolean(match.isBotMatch && endingSide === match.botSide);
    if (options?.isTimeout) {
      if (!isBotTurn && !match.actedInCurrentTurn) {
        match.consecutiveTimeouts[endingSide] =
          (match.consecutiveTimeouts[endingSide] ?? 0) + 1;
        if (match.consecutiveTimeouts[endingSide] >= AFK_FORFEIT_TIMEOUT_THRESHOLD) {
          const winnerSide: PlayerSide = endingSide === 'p1' ? 'p2' : 'p1';
          match.state.winner = winnerSide;
          match.endedByForfeit = true;
          match.endReason = 'afk_timeout';
          match.abandonedSide = endingSide;
          this.store.set(match);
          const endEvents: CombatEvent[] = [{ type: 'MATCH_END', winner: winnerSide }];
          this.callbacks.onEvents(matchId, endEvents, match.state, match.turnDeadline);
          this.finalizeMatch(match);
          return { ok: true, events: endEvents };
        }
      }
    } else if (!isBotTurn) {
      match.consecutiveTimeouts[endingSide] = 0;
    }

    const events = this.engine.endTurn(match.state);
    match.actedInCurrentTurn = false;
    this.accumulateMatchStats(match, events);

    const nextSide = match.state.activeSide;
    const nextIsBot = Boolean(match.isBotMatch && nextSide === match.botSide);
    const nextTurnDurationMs =
      !nextIsBot && (match.consecutiveTimeouts[nextSide] ?? 0) >= ROPE_PENALTY_TIMEOUT_THRESHOLD
        ? ROPE_PENALTY_TURN_DURATION_MS
        : TURN_DURATION_MS;

    match.turnDeadline = Date.now() + nextTurnDurationMs;
    this.store.set(match);

    this.callbacks.onEvents(matchId, events, match.state, match.turnDeadline);

    if (match.state.winner) {
      match.endReason = 'normal';
      match.abandonedSide = undefined;
      this.finalizeMatch(match);
    } else {
      this.scheduleTurnTimer(matchId, nextTurnDurationMs);
      if (match.isBotMatch && match.state.activeSide === match.botSide) {
        this.triggerBotTurn(matchId);
      } else if (!nextIsBot && !this.hasAnyExecutableAction(match.state, nextSide)) {
        // اگر بازیکن جدید هیچ حرکت قانونی ندارد (مثلاً همه استن/منجمد)، نوبت بدون استرایک تایم‌اوت بسته شود
        this.scheduleAutoEndTurn(matchId, nextSide);
      }
    }

    return { ok: true, events };
  }

  public handlePlayerLeave(
    socketId: string,
    matchId?: string,
    options?: { side?: PlayerSide; userId?: string },
  ): { left: boolean; match?: MatchRecord } {
    const match = matchId
      ? this.store.get(matchId)
      : this.store.findBySocketId(socketId);

    if (!match) return { left: false };

    let leavingSide: PlayerSide | undefined;
    if (match.playerSockets.p1 === socketId) {
      leavingSide = 'p1';
    } else if (match.playerSockets.p2 === socketId) {
      leavingSide = 'p2';
    } else if (options?.userId) {
      if (match.participants.p1.userId === options.userId) {
        leavingSide = 'p1';
      } else if (match.participants.p2.userId === options.userId) {
        leavingSide = 'p2';
      }
    }

    if (!leavingSide) {
      return { left: false };
    }
    if (options?.side && options.side !== leavingSide) {
      return { left: false };
    }

    if (match.isBotMatch && (match.mode === 'practice' || match.mode === 'pve')) {
      this.cleanupMatch(match.matchId);
      this.callbacks.onMatchCleaned?.(match);
      return { left: true, match };
    }

    // خروج عمدی (کلیک روی دکمه خروج) باعث واگذاری فوری مسابقه می‌شود
    if (!match.state.winner) {
      const winnerSide: PlayerSide = leavingSide === 'p1' ? 'p2' : 'p1';
      match.state.winner = winnerSide;
      match.endedByForfeit = true;
      match.endReason = 'forfeit';
      match.abandonedSide = leavingSide;
      this.callbacks.onEvents(
        match.matchId,
        [{ type: 'MATCH_END', winner: winnerSide }],
        match.state,
        match.turnDeadline,
      );
      this.finalizeMatch(match);
    }
    return { left: true, match };
  }

  /**
   * مدیریت قطع اتصال Socket (مثلاً قطع اینترنت موبایل یا رفرش صفحه):
   * مسابقه بلافاصله کنسل نمی‌شود و نگاشت userId -> matchId تا پایان مهلت بازیابی حفظ می‌گردد.
   */
  public handleDisconnect(socketId: string): void {
    const match = this.store.findBySocketId(socketId);
    if (!match) return;

    const side: PlayerSide | undefined =
      match.playerSockets.p1 === socketId
        ? 'p1'
        : match.playerSockets.p2 === socketId
          ? 'p2'
          : undefined;
    if (!side) return;

    delete match.playerSockets[side];
    this.store.set(match);

    if (match.state.winner) {
      this.clearUserMappings(match);
      return;
    }

    const runtime = this.runtimes.get(match.matchId);
    if (!runtime) return;

    if (runtime.disconnectTimers[side]) {
      clearTimeout(runtime.disconnectTimers[side]);
    }

    runtime.disconnectTimers[side] = setTimeout(() => {
      const current = this.store.get(match.matchId);
      if (!current || current.state.winner) return;
      // اگر بازیکن در مهلت مقرر دوباره متصل نشده باشد
      if (current.playerSockets[side]) return;

      if (current.isBotMatch && (current.mode === 'practice' || current.mode === 'pve')) {
        this.cleanupMatch(current.matchId);
        this.callbacks.onMatchCleaned?.(current);
        return;
      }

      const winnerSide: PlayerSide = side === 'p1' ? 'p2' : 'p1';
      current.state.winner = winnerSide;
      current.endedByForfeit = true;
      current.endReason = 'disconnect_timeout';
      current.abandonedSide = side;
      this.callbacks.onEvents(
        current.matchId,
        [{ type: 'MATCH_END', winner: winnerSide }],
        current.state,
        current.turnDeadline,
      );
      this.finalizeMatch(current);
    }, this.reconnectGraceMs);
  }

  public getLiveMatchesSnapshot(): Array<{
    matchId: string;
    mode: string;
    turn: number;
    startedAt: string;
    elapsedSec: number;
    p1: { dbUserId?: string; username: string; trophies: number };
    p2: { dbUserId?: string; username: string; trophies: number; isBot: boolean };
  }> {
    const now = Date.now();
    const list = this.store.getAllActive?.() ?? [];
    return list
      .map((m) => ({
        matchId: m.matchId,
        mode: m.mode,
        turn: m.state.turn,
        startedAt: new Date(m.createdAt).toISOString(),
        elapsedSec: Math.max(0, Math.floor((now - m.createdAt) / 1000)),
        p1: {
          dbUserId: m.participants.p1.dbUserId,
          username: m.participants.p1.username,
          trophies: m.participants.p1.trophies,
        },
        p2: {
          dbUserId: m.participants.p2.dbUserId,
          username: m.participants.p2.username,
          trophies: m.participants.p2.trophies,
          isBot: m.isBotMatch,
        },
      }))
      .sort((a, b) => b.elapsedSec - a.elapsedSec);
  }

  public forceEndMatchByAdmin(matchId: string): {
    matchId: string;
    p1DbUserId?: string;
    p2DbUserId?: string;
    p1SocketId?: string;
    p2SocketId?: string;
  } | null {
    const match = this.store.get(matchId);
    if (!match) return null;
    const info = {
      matchId: match.matchId,
      p1DbUserId: match.participants.p1.dbUserId,
      p2DbUserId: match.participants.p2.dbUserId,
      p1SocketId: match.playerSockets.p1,
      p2SocketId: match.playerSockets.p2,
    };
    this.cleanupMatch(matchId);
    return info;
  }

  public cleanupMatch(matchId: string): void {
    const match = this.store.get(matchId);
    if (match) {
      this.clearUserMappings(match);
    }
    this.stopTimers(matchId);
    this.stopDisconnectTimers(matchId);
    this.runtimes.delete(matchId);
    this.store.delete(matchId);
  }

  private accumulateMatchStats(match: MatchRecord, events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'SKILL_CAST' && ev.skillSlot === 'ultimate') {
        const side: PlayerSide | null = ev.casterId.startsWith('p1_')
          ? 'p1'
          : ev.casterId.startsWith('p2_')
            ? 'p2'
            : null;
        if (side) {
          match.stats[side].ultimatesCast += 1;
        }
      } else if (ev.type === 'DAMAGE' && ev.amount > 0) {
        const side: PlayerSide | null = ev.sourceId.startsWith('p1_')
          ? 'p1'
          : ev.sourceId.startsWith('p2_')
            ? 'p2'
            : null;
        if (side) {
          match.stats[side].damageDealt += Math.round(ev.amount);
        }
      }
    }
  }

  private finalizeMatch(match: MatchRecord): void {
    this.stopTimers(match.matchId);
    this.stopDisconnectTimers(match.matchId);
    this.clearUserMappings(match);
    if (match.rewardProcessed || !match.state.winner) return;
    match.rewardProcessed = true;
    void this.callbacks.onMatchEnded?.(match);
  }

  private registerUserMappings(match: MatchRecord): void {
    for (const side of ['p1', 'p2'] as const) {
      const uid = match.participants[side].userId;
      if (uid && uid !== BOT_USER_ID) {
        this.userMatchMap.set(uid, match.matchId);
      }
    }
  }

  private clearUserMappings(match: MatchRecord): void {
    for (const side of ['p1', 'p2'] as const) {
      const uid = match.participants[side].userId;
      if (uid && this.userMatchMap.get(uid) === match.matchId) {
        this.userMatchMap.delete(uid);
      }
    }
  }

  private scheduleTurnTimer(matchId: string, durationMs = TURN_DURATION_MS): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;

    if (runtime.turnTimer) {
      clearTimeout(runtime.turnTimer);
    }

    runtime.turnTimer = setTimeout(() => {
      const match = this.store.get(matchId);
      if (!match || match.state.winner) return;
      this.handleEndTurn(matchId, undefined, { isTimeout: true });
    }, durationMs);
  }

  private randomScaledDelay(minMs: number, maxMs: number): number {
    if (this.botDelayScale <= 0) return 0;
    const raw = maxMs <= minMs ? minMs : Math.floor(minMs + Math.random() * (maxMs - minMs));
    return Math.max(0, Math.round(raw * this.botDelayScale));
  }

  private clearBotTimer(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime?.botTimer) return;
    clearTimeout(runtime.botTimer);
    runtime.botTimer = undefined;
  }

  private scheduleBotTimer(
    matchId: string,
    runId: number,
    delayMs: number,
    callback: () => void,
  ): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime || runtime.botRunId !== runId) return;
    this.clearBotTimer(matchId);
    runtime.botTimer = setTimeout(() => {
      const currentRuntime = this.runtimes.get(matchId);
      if (!currentRuntime || currentRuntime.botRunId !== runId) return;
      currentRuntime.botTimer = undefined;
      if (currentRuntime.botAbort?.signal.aborted) return;
      callback();
    }, Math.max(0, delayMs));
  }

  private triggerBotTurn(matchId: string, initialDelayMs = 0): void {
    const match = this.store.get(matchId);
    const runtime = this.runtimes.get(matchId);
    if (!match || !runtime || !match.botSide) return;

    const botSide = match.botSide;
    runtime.botRunId += 1;
    const currentRunId = runtime.botRunId;
    this.clearBotTimer(matchId);
    if (runtime.botAbort) {
      runtime.botAbort.abort();
    }
    const botAbort = new AbortController();
    runtime.botAbort = botAbort;

    let actionsTaken = 0;

    const isActiveBotTurn = (): MatchRecord | null => {
      const current = this.store.get(matchId);
      const rt = this.runtimes.get(matchId);
      if (
        !current ||
        !rt ||
        rt.botRunId !== currentRunId ||
        botAbort.signal.aborted ||
        current.state.winner ||
        current.state.activeSide !== botSide
      ) {
        return null;
      }
      return current;
    };

    const scheduleEndTurn = (extraDelayMs = 0) => {
      const endDelay = this.randomScaledDelay(
        BOT_END_TURN_MIN_DELAY_MS,
        BOT_END_TURN_MAX_DELAY_MS,
      );
      this.scheduleBotTimer(matchId, currentRunId, extraDelayMs + endDelay, () => {
        if (!isActiveBotTurn()) return;
        this.handleEndTurn(matchId, botSide);
      });
    };

    const planNextStep = (extraDelayMs = 0) => {
      const current = isActiveBotTurn();
      if (!current) return;

      if (actionsTaken >= BOT_MAX_ACTIONS_PER_TURN) {
        scheduleEndTurn(extraDelayMs);
        return;
      }

      const plannedAction = this.botAI.decideNextAction(
        current.state,
        botSide,
        current.botDifficulty ?? 'skilled',
        Math.random,
        { actionsTakenThisTurn: actionsTaken },
      );
      if (!plannedAction) {
        scheduleEndTurn(extraDelayMs);
        return;
      }

      let thinkDelayMs: number;
      if (actionsTaken === 0) {
        thinkDelayMs = this.randomScaledDelay(
          BOT_FIRST_ACTION_MIN_DELAY_MS,
          BOT_FIRST_ACTION_MAX_DELAY_MS,
        );
      } else if (plannedAction.skillSlot === 'ultimate') {
        thinkDelayMs = this.randomScaledDelay(
          BOT_ULTIMATE_ACTION_MIN_DELAY_MS,
          BOT_ULTIMATE_ACTION_MAX_DELAY_MS,
        );
      } else {
        thinkDelayMs = this.randomScaledDelay(
          BOT_NEXT_ACTION_MIN_DELAY_MS,
          BOT_NEXT_ACTION_MAX_DELAY_MS,
        );
      }

      this.scheduleBotTimer(matchId, currentRunId, extraDelayMs + thinkDelayMs, () => {
        const liveMatch = isActiveBotTurn();
        if (!liveMatch) return;

        const res = this.handlePlayerAction(matchId, botSide, {
          casterId: plannedAction.casterId,
          skillSlot: plannedAction.skillSlot,
          targetId: plannedAction.targetId,
        });
        if (!res.ok) {
          scheduleEndTurn(0);
          return;
        }

        actionsTaken += 1;
        if (!isActiveBotTurn()) return;
        const postActionDelayMs =
          plannedAction.skillSlot === 'ultimate' ? this.randomScaledDelay(1800, 2200) : 0;
        planNextStep(postActionDelayMs);
      });
    };

    planNextStep(initialDelayMs);
  }

  private scheduleAutoEndTurn(matchId: string, side: PlayerSide): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;

    this.clearAutoEndTurnTimer(matchId);
    runtime.autoEndTurnTimer = setTimeout(() => {
      const rt = this.runtimes.get(matchId);
      if (rt) rt.autoEndTurnTimer = undefined;

      const current = this.store.get(matchId);
      if (!current || current.state.winner || current.state.activeSide !== side) return;
      if (this.hasAnyExecutableAction(current.state, side)) return;

      this.handleEndTurn(matchId, side);
    }, AUTO_END_TURN_DELAY_MS);
  }

  private clearAutoEndTurnTimer(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime?.autoEndTurnTimer) return;
    clearTimeout(runtime.autoEndTurnTimer);
    runtime.autoEndTurnTimer = undefined;
  }

  private stopTimers(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;
    if (runtime.turnTimer) {
      clearTimeout(runtime.turnTimer);
      runtime.turnTimer = undefined;
    }
    this.clearAutoEndTurnTimer(matchId);
    this.clearBotTimer(matchId);
    if (runtime.botAbort) {
      runtime.botAbort.abort();
      runtime.botAbort = undefined;
    }
    runtime.botRunId += 1;
  }

  private stopDisconnectTimers(matchId: string): void {
    const runtime = this.runtimes.get(matchId);
    if (!runtime) return;
    for (const side of ['p1', 'p2'] as const) {
      if (runtime.disconnectTimers[side]) {
        clearTimeout(runtime.disconnectTimers[side]);
        delete runtime.disconnectTimers[side];
      }
    }
  }

  /**
   * ساخت تیم ربات تمرینی کاملاً هم‌سطح با میانگین لول تیم بازیکن.
   * اگر تیم بازیکن لول ۱ باشد، همه ۳ کاراکتر ربات هم دقیقاً لول ۱ خواهند بود.
   * برای لول‌های بالاتر، اختلاف حداکثر ±۱ نسبت به میانگین (محدود به [1, maxLevel]).
   */
  private buildPracticeBotTeam(
    playerTeam: TeamMemberSelection[],
  ): TeamMemberSelection[] {
    const avgPlayerLevel =
      playerTeam.length > 0
        ? Math.max(
            1,
            Math.round(playerTeam.reduce((sum, m) => sum + m.level, 0) / playerTeam.length),
          )
        : 1;

    const eligible = CHARACTERS.filter(
      (c) => CHARACTERS_CATALOG.rarities[c.rarity].startLevel <= avgPlayerLevel,
    );
    const pool =
      eligible.length >= TEAM_SIZE
        ? eligible
        : CHARACTERS.filter((c) => c.rarity === 'common');

    // شافل Fisher-Yates
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }

    const isDamage = (role: string) => role === 'dps' || role === 'bruiser';
    const isSustain = (role: string) => role === 'healer' || role === 'support';
    const picked: (typeof CHARACTERS)[number][] = [];
    let sustainCount = 0;

    // حداقل ۱ قهرمان دمیج‌زن (dps/bruiser)
    const firstDamage = shuffled.find((c) => isDamage(c.role));
    if (firstDamage) {
      picked.push(firstDamage);
    }

    // حداکثر ۱ قهرمان هیلر/ساپورت
    for (const candidate of shuffled) {
      if (picked.length >= TEAM_SIZE) break;
      if (picked.some((p) => p.id === candidate.id)) continue;
      if (isSustain(candidate.role) && sustainCount >= 1) continue;
      picked.push(candidate);
      if (isSustain(candidate.role)) sustainCount += 1;
    }

    // تکمیل تا TEAM_SIZE در صورت کوچک بودن استخر
    if (picked.length < TEAM_SIZE) {
      for (const candidate of shuffled) {
        if (picked.length >= TEAM_SIZE) break;
        if (picked.some((p) => p.id === candidate.id)) continue;
        picked.push(candidate);
      }
    }

    return picked.map((def) => {
      const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
      const jitter = avgPlayerLevel <= 1 ? 0 : Math.floor(Math.random() * 3) - 1;
      const level = Math.max(1, Math.min(rarity.maxLevel, avgPlayerLevel + jitter));
      return {
        characterId: def.id,
        level,
      };
    });
  }

  private normalizeTeam(
    team: TeamMemberSelection[] | undefined,
    fallbackIds: string[],
    clampMode: 'player' | 'matched_bot' = 'player',
  ): TeamMemberSelection[] {
    if (team && team.length === TEAM_SIZE) {
      const valid = team.every((m) => CHARACTER_BY_ID.has(m.characterId));
      if (valid) {
        return team.map((m) => {
          const def = CHARACTER_BY_ID.get(m.characterId)!;
          const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
          const minLevel = clampMode === 'matched_bot' ? 1 : rarity.startLevel;
          const clampedLevel = Math.max(
            minLevel,
            Math.min(rarity.maxLevel, Math.round(m.level || minLevel)),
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
        level: clampMode === 'matched_bot' ? 1 : rarity.startLevel,
      };
    });
  }
}
