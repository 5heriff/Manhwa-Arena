import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import type { IAuthProvider } from '../../adapters/auth/IAuthProvider.js';
import type { BattlePassService } from '../../services/BattlePassService.js';
import type { EconomyService } from '../../services/EconomyService.js';
import { LeaverPenaltyService } from '../../services/LeaverPenaltyService.js';
import type { QuestService } from '../../services/QuestService.js';
import { registerSocketHandlers, type ArenaServer, type ArenaSocket } from '../handlers.js';

type EventHandler = (...args: unknown[]) => unknown;

function createFakeIo() {
  const connectionHandlers: Array<(socket: ArenaSocket) => void> = [];
  const emittedToRooms: Array<{ room: string; event: string; payload: unknown }> = [];
  const sockets = new Map<string, ArenaSocket>();

  const io = {
    sockets: { sockets },
    use: vi.fn(),
    on: vi.fn((event: string, cb: (socket: ArenaSocket) => void) => {
      if (event === 'connection') connectionHandlers.push(cb);
    }),
    to: vi.fn((room: string) => ({
      emit: vi.fn((event: string, payload: unknown) => {
        emittedToRooms.push({ room, event, payload });
      }),
    })),
    emit: vi.fn(),
  } as unknown as ArenaServer;

  function connectSocket(id: string, dbUserId: string, userId: string) {
    const handlers = new Map<string, EventHandler>();
    const emitted: Array<{ event: string; payload: unknown }> = [];
    const socket = {
      id,
      connected: true,
      rooms: new Set<string>([id]),
      handshake: { auth: {}, headers: {}, address: '127.0.0.1' },
      data: { userId, dbUserId, externalId: userId, username: `User_${userId}`, trophies: 100 },
      use: vi.fn(),
      join: vi.fn((room: string) => {
        socket.rooms.add(room);
      }),
      leave: vi.fn((room: string) => {
        socket.rooms.delete(room);
      }),
      emit: vi.fn((event: string, payload: unknown) => {
        emitted.push({ event, payload });
      }),
      on: vi.fn((event: string, cb: EventHandler) => {
        handlers.set(event, cb);
      }),
      disconnect: vi.fn(),
    } as unknown as ArenaSocket & { rooms: Set<string> };

    sockets.set(id, socket);
    for (const cb of connectionHandlers) cb(socket);
    return { socket, handlers, emitted };
  }

  return { io, connectSocket, emittedToRooms };
}

describe('Anti-Leaver socket handler guards', () => {
  it('rejects match:find with ALREADY_IN_MATCH and re-emits active match state', async () => {
    const { io, connectSocket } = createFakeIo();
    const leaverPenaltyService = new LeaverPenaltyService({ cleanupIntervalMs: 0 });
    const economyService = {
      recordMatchResult: vi.fn(async () => ({})),
      getUserProfile: vi.fn(async (id: string) => ({
        id,
        username: 'Player1',
        trophies: 100,
        totalMatchesPlayed: 5,
        pveMaxStageUnlocked: 1,
        deck: ['han_yoojin', 'jin_taekyung', 'ryu_hanbin'],
        characters: [
          { characterId: 'han_yoojin', level: 2 },
          { characterId: 'jin_taekyung', level: 2 },
          { characterId: 'ryu_hanbin', level: 2 },
        ],
      })),
    } as unknown as EconomyService;

    const prisma = {
      matchLog: { findMany: vi.fn(async () => []) },
      user: { findUnique: vi.fn(async () => null) },
    } as unknown as PrismaClient;

    const { matchManager } = registerSocketHandlers(io, {
      prisma,
      authProvider: { verifyToken: vi.fn(async () => null) } as unknown as IAuthProvider,
      economyService,
      leaverPenaltyService,
    });

    const p1 = connectSocket('s1', 'db_u1', 'ext_u1');
    const { match } = matchManager.createPvpMatch(
      {
        socketId: 's1',
        meta: { dbUserId: 'db_u1', userId: 'ext_u1', username: 'P1', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 's2',
        meta: { dbUserId: 'db_u2', userId: 'ext_u2', username: 'P2', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    const ack = vi.fn();
    await p1.handlers.get('match:find')?.({}, ack);

    expect(ack).toHaveBeenCalledWith({ ok: false, error: 'ALREADY_IN_MATCH' });
    expect(p1.emitted.some((e) => e.event === 'match:error' && (e.payload as { code: string }).code === 'ALREADY_IN_MATCH')).toBe(true);
    expect(
      p1.emitted.some(
        (e) =>
          e.event === 'match:state' &&
          (e.payload as { matchId: string; reconnected?: boolean }).matchId === match.matchId &&
          (e.payload as { reconnected?: boolean }).reconnected === true,
      ),
    ).toBe(true);

    matchManager.cleanupMatch(match.matchId);
    leaverPenaltyService.dispose();
  });

  it('rejects match:find with LEAVER_COOLDOWN_ACTIVE when locked out', async () => {
    const { io, connectSocket } = createFakeIo();
    const leaverPenaltyService = new LeaverPenaltyService({ cleanupIntervalMs: 0 });
    const now = Date.now();
    leaverPenaltyService.recordAbandonment('db_u1', now - 10_000);
    leaverPenaltyService.recordAbandonment('db_u1', now - 1_000); // Strike 2 => 120s lockout

    const economyService = {
      recordMatchResult: vi.fn(async () => ({})),
    } as unknown as EconomyService;
    const prisma = {
      matchLog: { findMany: vi.fn(async () => []) },
      user: { findUnique: vi.fn(async () => null) },
    } as unknown as PrismaClient;

    registerSocketHandlers(io, {
      prisma,
      authProvider: { verifyToken: vi.fn(async () => null) } as unknown as IAuthProvider,
      economyService,
      leaverPenaltyService,
    });

    const p1 = connectSocket('s1', 'db_u1', 'ext_u1');
    const ack = vi.fn();
    await p1.handlers.get('match:find')?.({}, ack);

    expect(ack).toHaveBeenCalledWith({ ok: false, error: 'LEAVER_COOLDOWN_ACTIVE' });
    const errEvent = p1.emitted.find(
      (e) =>
        e.event === 'match:error' &&
        (e.payload as { code: string }).code === 'LEAVER_COOLDOWN_ACTIVE',
    );
    expect(errEvent).toBeDefined();
    expect((errEvent?.payload as { retryAfterSec?: number }).retryAfterSec).toBeGreaterThan(0);
    expect((errEvent?.payload as { lockoutUntil?: number }).lockoutUntil).toBeGreaterThan(Date.now());

    leaverPenaltyService.dispose();
  });

  it('does not record strike for forfeit at turn >= 5, records strike for turn < 5, and skips quest/BP for abandoned side', async () => {
    const { io, connectSocket } = createFakeIo();
    const leaverPenaltyService = new LeaverPenaltyService({ cleanupIntervalMs: 0 });
    const questService = { recordMatchStats: vi.fn(async () => undefined) } as unknown as QuestService;
    const battlePassService = { addXp: vi.fn(async () => undefined) } as unknown as BattlePassService;
    const economyService = {
      recordMatchResult: vi.fn(async () => ({
        p1Reward: {
          matchId: 'm',
          mode: 'pvp',
          won: false,
          trophyDelta: -15,
          newTrophies: 85,
          goldEarned: 0,
          newGold: 100,
          chestAwarded: null,
          chestSlotsFull: false,
          totalMatchesPlayed: 6,
          chestCycleIndex: 0,
          abandonedPenalty: true,
        },
        p2Reward: {
          matchId: 'm',
          mode: 'pvp',
          won: true,
          trophyDelta: 30,
          newTrophies: 130,
          goldEarned: 25,
          newGold: 125,
          chestAwarded: null,
          chestSlotsFull: false,
          totalMatchesPlayed: 6,
          chestCycleIndex: 0,
        },
      })),
    } as unknown as EconomyService;
    const prisma = {
      matchLog: { findMany: vi.fn(async () => []) },
      user: { findUnique: vi.fn(async () => null) },
    } as unknown as PrismaClient;

    const { matchManager } = registerSocketHandlers(io, {
      prisma,
      authProvider: { verifyToken: vi.fn(async () => null) } as unknown as IAuthProvider,
      economyService,
      questService,
      battlePassService,
      leaverPenaltyService,
    });

    connectSocket('s1', 'db_u1', 'ext_u1');
    connectSocket('s2', 'db_u2', 'ext_u2');

    // Forfeit at turn 5 => NO strike recorded, but quest/BP skipped for p1
    const { match: m1 } = matchManager.createPvpMatch(
      {
        socketId: 's1',
        meta: { dbUserId: 'db_u1', userId: 'ext_u1', username: 'P1', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 's2',
        meta: { dbUserId: 'db_u2', userId: 'ext_u2', username: 'P2', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );
    m1.state.turn = 5;
    matchManager.handlePlayerLeave('s1', m1.matchId);
    await new Promise((r) => setTimeout(r, 20));

    expect(leaverPenaltyService.getLockoutStatus('db_u1').strikeCount).toBe(0);
    expect(questService.recordMatchStats).toHaveBeenCalledTimes(1);
    expect(questService.recordMatchStats).toHaveBeenCalledWith('db_u2', expect.anything());
    expect(battlePassService.addXp).toHaveBeenCalledTimes(1);
    expect(battlePassService.addXp).toHaveBeenCalledWith('db_u2', expect.any(Number));

    // Forfeit at turn 2 => Strike 1 recorded
    const { match: m2 } = matchManager.createPvpMatch(
      {
        socketId: 's1',
        meta: { dbUserId: 'db_u1', userId: 'ext_u1', username: 'P1', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 's2',
        meta: { dbUserId: 'db_u2', userId: 'ext_u2', username: 'P2', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );
    m2.state.turn = 2;
    matchManager.handlePlayerLeave('s1', m2.matchId);
    await new Promise((r) => setTimeout(r, 20));

    expect(leaverPenaltyService.getLockoutStatus('db_u1').strikeCount).toBe(1);

    matchManager.cleanupMatch(m1.matchId);
    matchManager.cleanupMatch(m2.matchId);
    leaverPenaltyService.dispose();
  });
});
