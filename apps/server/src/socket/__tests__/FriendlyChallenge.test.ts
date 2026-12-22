import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { CHARACTERS, FRIENDLY_DUEL_TOURNAMENT_LEVEL } from '@manhwa-arena/shared';
import type { IAuthProvider } from '../../adapters/auth/IAuthProvider.js';
import type { EconomyService } from '../../services/EconomyService.js';
import type { FriendService } from '../../services/FriendService.js';
import { registerSocketHandlers, type ArenaServer } from '../handlers.js';

type EventHandler = (...args: unknown[]) => unknown;

function createMockSocket(id: string, dbUserId: string, username: string) {
  const listeners = new Map<string, EventHandler[]>();
  const rooms = new Set<string>([id]);
  const emitted: Array<{ event: string; payload: unknown }> = [];

  const socket = {
    id,
    connected: true,
    handshake: { auth: {} },
    rooms,
    data: {
      userId: `ext_${dbUserId}`,
      dbUserId,
      externalId: `ext_${dbUserId}`,
      username,
      trophies: 1200,
    } as Record<string, unknown>,
    on: vi.fn((event: string, fn: EventHandler) => {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return socket;
    }),
    use: vi.fn(),
    join: vi.fn((room: string) => {
      rooms.add(room);
    }),
    leave: vi.fn((room: string) => {
      rooms.delete(room);
    }),
    emit: vi.fn((event: string, payload: unknown) => {
      emitted.push({ event, payload });
      return true;
    }),
    trigger: async (event: string, ...args: unknown[]) => {
      for (const fn of listeners.get(event) ?? []) {
        await fn(...args);
      }
    },
    emitted,
  };

  return socket;
}

describe('Friendly challenge 2-socket flow', () => {
  it('delivers challenge via user room, re-emits on reconnect, and starts a level-5 friendly match for both players', async () => {
    const socketsMap = new Map<string, ReturnType<typeof createMockSocket>>();
    let onConnection: ((socket: ReturnType<typeof createMockSocket>) => void) | undefined;

    const io = {
      sockets: { sockets: socketsMap },
      use: vi.fn(),
      on: vi.fn((event: string, fn: (socket: ReturnType<typeof createMockSocket>) => void) => {
        if (event === 'connection') onConnection = fn;
      }),
      to: vi.fn((room: string) => ({
        emit: vi.fn((event: string, payload: unknown) => {
          for (const s of socketsMap.values()) {
            if (s.rooms.has(room)) {
              s.emit(event, payload);
            }
          }
        }),
      })),
      emit: vi.fn(),
    } as unknown as ArenaServer;

    const deckHeroIds = CHARACTERS.slice(0, 3).map((c) => c.id);
    const makeProfile = (id: string, username: string) => ({
      id,
      username,
      trophies: 1200,
      totalMatchesPlayed: 5,
      pveMaxStageUnlocked: 1,
      equippedFrameId: 'frame_default',
      collectorAvatarId: null,
      bannerId: 'banner_default',
      titleId: 'title_rookie',
      finisherVfxId: 'finisher_default',
      arenaThemeId: 'arena_default',
      avatarHeroId: deckHeroIds[0] ?? null,
      deck: deckHeroIds.map((characterId, slotIndex) => ({
        slotIndex,
        characterId,
      })),
      cards: deckHeroIds.map((characterId) => ({
        characterId,
        level: 2,
      })),
    });

    const profiles = new Map([
      ['u1', makeProfile('u1', 'آرش')],
      ['u2', makeProfile('u2', 'کیان')],
    ]);

    const prisma = {
      user: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => profiles.get(where.id) ?? null),
      },
      matchLog: {
        findMany: vi.fn(async () => []),
      },
    } as unknown as PrismaClient;

    const makeFriendDto = (id: string, username: string) => ({
      userId: id,
      username,
      trophies: 1200,
      league: { id: 'bronze', nameFa: 'برنز', minTrophies: 0, maxTrophies: 1499, badgeColor: '#cd7f32' },
      avatarFrameId: 'frame_default',
      collectorAvatarId: null,
      avatarHeroId: deckHeroIds[0] ?? null,
      fallbackHeroId: deckHeroIds[0] ?? null,
      clanTag: null,
      isOnline: true,
      presenceStatus: 'online' as const,
    });

    const friendService = {
      areFriends: vi.fn(async () => true),
      getAcceptedFriendIds: vi.fn(async (uid: string) => (uid === 'u1' ? ['u2'] : ['u1'])),
      getFriendDTO: vi.fn(async (uid: string) =>
        uid === 'u1' ? makeFriendDto('u1', 'آرش') : makeFriendDto('u2', 'کیان'),
      ),
    } as unknown as FriendService;

    const economyService = {
      getUserProfile: vi.fn(async (uid: string) => {
        const p = profiles.get(uid)!;
        return {
          ...p,
          deck: deckHeroIds,
          characters: deckHeroIds.map((characterId) => ({
            characterId,
            level: 2,
          })),
        };
      }),
    } as unknown as EconomyService;

    registerSocketHandlers(io, {
      prisma,
      authProvider: {} as IAuthProvider,
      economyService,
      friendService,
    });

    const s1 = createMockSocket('sock_1', 'u1', 'آرش');
    const s2 = createMockSocket('sock_2', 'u2', 'کیان');
    const s2Tab2 = createMockSocket('sock_2_tab2', 'u2', 'کیان');
    socketsMap.set(s1.id, s1);
    socketsMap.set(s2.id, s2);
    socketsMap.set(s2Tab2.id, s2Tab2);

    onConnection?.(s1);
    onConnection?.(s2);
    onConnection?.(s2Tab2);

    await Promise.resolve();
    await Promise.resolve();

    expect(s1.rooms.has('user:u1')).toBe(true);
    expect(s2.rooms.has('user:u2')).toBe(true);
    expect(s2Tab2.rooms.has('user:u2')).toBe(true);

    // 1. User 1 sends friendly challenge -> both tabs of User 2 receive friend:challenge_received
    let sendAck: { ok: boolean; data?: { challengeId: string } } | undefined;
    await s1.trigger('friend:challenge_send', { targetUserId: 'u2' }, (res: unknown) => {
      sendAck = res as { ok: boolean; data?: { challengeId: string } };
    });

    expect(sendAck?.ok).toBe(true);
    const challengeId = sendAck?.data?.challengeId;
    expect(challengeId).toBeTruthy();

    const recvS2 = s2.emitted.find((e) => e.event === 'friend:challenge_received')?.payload as
      | { challengeId?: string; remainingMs?: number }
      | undefined;
    const recvS2Tab2 = s2Tab2.emitted.find((e) => e.event === 'friend:challenge_received')?.payload as
      | { challengeId?: string; remainingMs?: number }
      | undefined;
    const sentS1 = s1.emitted.find((e) => e.event === 'friend:challenge_sent')?.payload as
      | { challengeId?: string; remainingMs?: number }
      | undefined;

    expect(recvS2?.challengeId).toBe(challengeId);
    expect(typeof recvS2?.remainingMs).toBe('number');
    expect((recvS2?.remainingMs ?? 0) > 0).toBe(true);
    expect(recvS2Tab2?.challengeId).toBe(challengeId);
    expect((recvS2Tab2?.remainingMs ?? 0) > 0).toBe(true);
    expect(sentS1?.challengeId).toBe(challengeId);
    expect(typeof sentS1?.remainingMs).toBe('number');
    expect((sentS1?.remainingMs ?? 0) > 0).toBe(true);

    // 2. If User 2 reconnects with a fresh socket while challenge is pending, invite is re-emitted with remainingMs
    const s2Reconnected = createMockSocket('sock_2_reconn', 'u2', 'کیان');
    socketsMap.set(s2Reconnected.id, s2Reconnected);
    onConnection?.(s2Reconnected);
    const recvReconn = s2Reconnected.emitted.find((e) => e.event === 'friend:challenge_received')?.payload as
      | { challengeId?: string; remainingMs?: number }
      | undefined;
    expect(recvReconn?.challengeId).toBe(challengeId);
    expect((recvReconn?.remainingMs ?? 0) > 0).toBe(true);

    // 3. User 2 accepts the challenge -> both players enter a friendly level-5 match
    let acceptAck: { ok: boolean; data?: { matchId: string } } | undefined;
    await s2.trigger('friend:challenge_accept', { challengeId }, (res: unknown) => {
      acceptAck = res as { ok: boolean; data?: { matchId: string } };
    });

    expect(acceptAck?.ok).toBe(true);
    const matchId = acceptAck?.data?.matchId;
    expect(matchId).toBeTruthy();

    const p1MatchState = s1.emitted.find((e) => e.event === 'match:state')?.payload as
      | { matchId: string; matchMode: string; state: { players: { p1: { units: Array<{ level: number }> } } } }
      | undefined;
    const p2MatchState = s2.emitted.find((e) => e.event === 'match:state')?.payload as
      | { matchId: string; matchMode: string; state: { players: { p2: { units: Array<{ level: number }> } } } }
      | undefined;

    expect(p1MatchState?.matchId).toBe(matchId);
    expect(p2MatchState?.matchId).toBe(matchId);
    expect(p1MatchState?.matchMode).toBe('friendly');
    expect(p2MatchState?.matchMode).toBe('friendly');
    expect(s1.rooms.has(matchId!)).toBe(true);
    expect(s2.rooms.has(matchId!)).toBe(true);
    expect(p1MatchState?.state.players.p1.units.every((u) => u.level === FRIENDLY_DUEL_TOURNAMENT_LEVEL)).toBe(true);
    expect(p2MatchState?.state.players.p2.units.every((u) => u.level === FRIENDLY_DUEL_TOURNAMENT_LEVEL)).toBe(true);

    // Both players also received challenge_resolved: accepted
    expect(
      s1.emitted.some(
        (e) =>
          e.event === 'friend:challenge_resolved' &&
          (e.payload as { status?: string })?.status === 'accepted',
      ),
    ).toBe(true);
    expect(
      s2.emitted.some(
        (e) =>
          e.event === 'friend:challenge_resolved' &&
          (e.payload as { status?: string })?.status === 'accepted',
      ),
    ).toBe(true);
  });
});
