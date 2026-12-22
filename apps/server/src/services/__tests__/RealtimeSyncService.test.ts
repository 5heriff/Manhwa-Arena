import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { FriendService } from '../FriendService.js';
import {
  RealtimeSyncService,
  getUserRoomName,
  type RealtimeEmitter,
} from '../RealtimeSyncService.js';

interface EmittedEvent {
  room: string;
  event: string;
  payload: unknown;
}

function createFakeEmitter() {
  const emitted: EmittedEvent[] = [];
  const io: RealtimeEmitter = {
    to: (room: string) =>
      ({
        emit: (event: string, payload: unknown) => {
          emitted.push({ room, event, payload });
          return true;
        },
      }) as ReturnType<RealtimeEmitter['to']>,
  };
  return { io, emitted };
}

function createTestEnv(friendMap: Record<string, string[]>) {
  const { io, emitted } = createFakeEmitter();
  const friendService = {
    getAcceptedFriendIds: vi.fn(async (userId: string) => friendMap[userId] ?? []),
  };
  const sync = new RealtimeSyncService({ io, friendService });
  return { sync, emitted, friendService };
}

describe('RealtimeSyncService', () => {
  it('keeps user online across multiple tabs and emits offline only after last socket disconnects', async () => {
    const { sync, emitted } = createTestEnv({
      u1: ['u2', 'u3'],
      u2: ['u1'],
      u3: ['u1'],
    });

    // u2 online, u3 offline
    await sync.registerSocket('u2', 'sock_u2_1');
    emitted.length = 0;

    // u1 opens tab 1 -> friends notified online
    await sync.registerSocket('u1', 'sock_u1_tab1');
    expect(sync.isOnline('u1')).toBe(true);
    expect(sync.getPresenceStatus('u1')).toBe('online');
    expect(emitted).toEqual([
      {
        room: getUserRoomName('u2'),
        event: 'friend:presence',
        payload: { userId: 'u1', status: 'online' },
      },
    ]);

    // u1 opens tab 2 -> no duplicate online broadcast
    emitted.length = 0;
    await sync.registerSocket('u1', 'sock_u1_tab2');
    expect(sync.isOnline('u1')).toBe(true);
    expect(emitted).toHaveLength(0);

    // u1 closes tab 1 -> still online, no offline event
    await sync.unregisterSocket('u1', 'sock_u1_tab1');
    expect(sync.isOnline('u1')).toBe(true);
    expect(sync.getPresenceStatus('u1')).toBe('online');
    expect(emitted).toHaveLength(0);

    // u1 closes tab 2 (last socket) -> offline event sent to online friend u2 only
    await sync.unregisterSocket('u1', 'sock_u1_tab2');
    expect(sync.isOnline('u1')).toBe(false);
    expect(sync.getPresenceStatus('u1')).toBe('offline');
    expect(emitted).toEqual([
      {
        room: getUserRoomName('u2'),
        event: 'friend:presence',
        payload: { userId: 'u1', status: 'offline' },
      },
    ]);
  });

  it('transitions presence to in_match and back to online and notifies online friends', async () => {
    const { sync, emitted } = createTestEnv({
      u1: ['u2', 'u3'],
      u2: ['u1'],
      u3: ['u1'],
    });

    await sync.registerSocket('u2', 'sock_u2');
    await sync.registerSocket('u1', 'sock_u1');
    emitted.length = 0;

    await sync.setUserInMatch('u1', true);
    expect(sync.getPresenceStatus('u1')).toBe('in_match');
    expect(sync.getPresenceMap().get('u1')).toBe('in_match');
    expect(emitted).toEqual([
      {
        room: getUserRoomName('u2'),
        event: 'friend:presence',
        payload: { userId: 'u1', status: 'in_match' },
      },
    ]);

    emitted.length = 0;
    await sync.setUserInMatch('u1', false);
    expect(sync.getPresenceStatus('u1')).toBe('online');
    expect(emitted).toEqual([
      {
        room: getUserRoomName('u2'),
        event: 'friend:presence',
        payload: { userId: 'u1', status: 'online' },
      },
    ]);
  });

  it('does not emit online when ending match for an offline user', async () => {
    const { sync, emitted } = createTestEnv({ u1: ['u2'] });
    await sync.registerSocket('u2', 'sock_u2');
    await sync.registerSocket('u1', 'sock_u1');
    await sync.setUserInMatch('u1', true);
    await sync.unregisterSocket('u1', 'sock_u1');
    emitted.length = 0;

    await sync.setUserInMatch('u1', false);
    expect(sync.getPresenceStatus('u1')).toBe('offline');
    expect(emitted).toHaveLength(0);
  });

  it('sends friends:sync to both users on friend request send and accept', () => {
    const { sync, emitted } = createTestEnv({});

    sync.notifyFriendsSync(['u1', 'u2', 'u1'], 'request_received', 'Alice');
    expect(emitted).toEqual([
      {
        room: 'user:u1',
        event: 'friends:sync',
        payload: { reason: 'request_received', actorUsername: 'Alice' },
      },
      {
        room: 'user:u2',
        event: 'friends:sync',
        payload: { reason: 'request_received', actorUsername: 'Alice' },
      },
    ]);

    emitted.length = 0;
    sync.notifyFriendsSync(['u1', 'u2'], 'request_accepted', 'Bob');
    expect(emitted).toEqual([
      {
        room: 'user:u1',
        event: 'friends:sync',
        payload: { reason: 'request_accepted', actorUsername: 'Bob' },
      },
      {
        room: 'user:u2',
        event: 'friends:sync',
        payload: { reason: 'request_accepted', actorUsername: 'Bob' },
      },
    ]);
  });

  it('sends profile:sync, clan:sync, and quests:sync to target user room', () => {
    const { sync, emitted } = createTestEnv({});

    sync.notifyProfileSync('u1', 'match_ended');
    sync.notifyClanSync('u1', 'donation_received');
    sync.notifyQuestsSync('u1', 'card_upgraded');

    expect(emitted).toEqual([
      { room: 'user:u1', event: 'profile:sync', payload: { reason: 'match_ended' } },
      { room: 'user:u1', event: 'clan:sync', payload: { reason: 'donation_received' } },
      { room: 'user:u1', event: 'quests:sync', payload: { reason: 'card_upgraded' } },
    ]);
  });

  it('returns accurate 3-state presenceStatus and sorts online -> in_match -> offline in FriendService', async () => {
    const mkUser = (id: string, trophies: number) => ({
      id,
      username: id,
      trophies,
      equippedFrameId: 'frame_default',
      clanMembership: null,
    });

    const prisma = {
      friendship: {
        findMany: vi.fn(async () => [
          {
            id: 'f1',
            requesterId: 'me',
            addresseeId: 'u_off',
            status: 'ACCEPTED',
            createdAt: new Date(),
            updatedAt: new Date(),
            requester: mkUser('me', 100),
            addressee: mkUser('u_off', 900),
          },
          {
            id: 'f2',
            requesterId: 'me',
            addresseeId: 'u_match',
            status: 'ACCEPTED',
            createdAt: new Date(),
            updatedAt: new Date(),
            requester: mkUser('me', 100),
            addressee: mkUser('u_match', 800),
          },
          {
            id: 'f3',
            requesterId: 'me',
            addresseeId: 'u_on',
            status: 'ACCEPTED',
            createdAt: new Date(),
            updatedAt: new Date(),
            requester: mkUser('me', 100),
            addressee: mkUser('u_on', 200),
          },
        ]),
      },
    } as unknown as PrismaClient;

    const friendService = new FriendService(prisma);
    const presenceMap = new Map([
      ['u_on', 'online' as const],
      ['u_match', 'in_match' as const],
    ]);
    const list = await friendService.getFriendsList('me', new Set(['u_on', 'u_match']), presenceMap);

    expect(list.friends.map((f) => ({ id: f.userId, isOnline: f.isOnline, status: f.presenceStatus }))).toEqual([
      { id: 'u_on', isOnline: true, status: 'online' },
      { id: 'u_match', isOnline: true, status: 'in_match' },
      { id: 'u_off', isOnline: false, status: 'offline' },
    ]);
  });
});
