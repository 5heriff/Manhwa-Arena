import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../AdminService.js';
import { DirectMessageService } from '../DirectMessageService.js';
import { LeaverPenaltyService } from '../LeaverPenaltyService.js';
import { MatchManager } from '../MatchManager.js';
import { SocketRateLimiter } from '../../socket/SocketRateLimiter.js';

function createBaseWalletMock() {
  return {
    credit: vi.fn(),
    debit: vi.fn(),
    getBalance: vi.fn(),
    getTransactions: vi.fn(),
  } as any;
}

describe('Admin Phase 2 LiveOps', () => {
  it('lists DM conversations for admin, filters by userId, retrieves messages, and deletes a message', async () => {
    const messages = [
      {
        id: 'm1',
        pairKey: 'u1:u2',
        senderId: 'u1',
        receiverId: 'u2',
        type: 'TEXT',
        content: 'سلام دوست من',
        stickerId: null,
        readAt: null,
        createdAt: new Date('2026-12-21T10:00:00Z'),
        sender: { username: 'Alice' },
      },
      {
        id: 'm2',
        pairKey: 'u1:u2',
        senderId: 'u2',
        receiverId: 'u1',
        type: 'TEXT',
        content: 'سلام!',
        stickerId: null,
        readAt: null,
        createdAt: new Date('2026-12-21T10:01:00Z'),
        sender: { username: 'Bob' },
      },
    ];

    const prismaMock = {
      user: {
        findMany: vi.fn(async () => [
          { id: 'u1', username: 'Alice', trophies: 100, isBanned: false, chatMutedUntil: null },
          { id: 'u2', username: 'Bob', trophies: 200, isBanned: false, chatMutedUntil: null },
        ]),
      },
      directMessage: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where?.pairKey === 'u1:u2') return [...messages].reverse();
          return [messages[1]];
        }),
        groupBy: vi.fn(async () => [{ pairKey: 'u1:u2', _count: { id: 2 } }]),
        findUnique: vi.fn(async ({ where }: any) => messages.find((m) => m.id === where.id) ?? null),
        delete: vi.fn(async ({ where }: any) => {
          const idx = messages.findIndex((m) => m.id === where.id);
          if (idx >= 0) messages.splice(idx, 1);
          return {};
        }),
      },
    } as any;

    const dmService = new DirectMessageService(prismaMock, {} as any);
    const convs = await dmService.listConversationsForAdmin({ userId: 'u1' });
    expect(convs).toHaveLength(1);
    expect(convs[0]!.userA.username).toBe('Alice');
    expect(convs[0]!.userB.username).toBe('Bob');
    expect(convs[0]!.totalMessages).toBe(2);

    const msgs = await dmService.getMessagesForAdmin('u1:u2', 200);
    expect(msgs).toHaveLength(2);
    expect(msgs[0]!.senderUsername).toBe('Alice');

    const deleted = await dmService.deleteMessageByAdmin('m1');
    expect(deleted).toEqual({
      messageId: 'm1',
      pairKey: 'u1:u2',
      senderId: 'u1',
      receiverId: 'u2',
    });
  });

  it('supports player inspector details, grant character cards/cosmetic/chest, clear bio, and clear leaver lockout', async () => {
    const onProfileSync = vi.fn();
    const onClearLeaverLockout = vi.fn();
    const auditLogs: any[] = [];
    const chests: any[] = [{ id: 'c0', slotIndex: 0, chestType: 'silver', status: 'locked', durationSec: 3600, unlockStartAt: null }];

    const prismaMock = {
      user: {
        findUnique: vi.fn(async () => ({
          id: 'u1',
          externalId: 'ext1',
          playerTag: '#ABC123',
          username: 'Hero1',
          bio: 'bad bio',
          trophies: 300,
          peakTrophies: 350,
          totalMatchesPlayed: 10,
          highestPveStage: 3,
          gold: 500,
          crystals: 50,
          isAdmin: false,
          isBanned: false,
          banReason: null,
          chatMutedUntil: null,
          shadowMutedUntil: null,
          createdAt: new Date(),
          characters: [{ characterId: 'han_yoojin', level: 2, cardsCount: 5 }],
          chests,
          cosmetics: [{ cosmeticId: 'frame_default', category: 'frame', unlockedAt: new Date() }],
          clanMembership: null,
        })),
        update: vi.fn(async () => ({})),
      },
      matchLog: {
        findMany: vi.fn(async () => []),
      },
      userCharacter: {
        findUnique: vi.fn(async () => ({ id: 'uc1', cardsCount: 5 })),
        update: vi.fn(async ({ data }: any) => ({ cardsCount: 5 + data.cardsCount.increment })),
        create: vi.fn(async ({ data }: any) => ({ cardsCount: data.cardsCount })),
      },
      userCosmetic: {
        upsert: vi.fn(async () => ({})),
      },
      userChest: {
        findMany: vi.fn(async () => chests),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: `c${data.slotIndex}`, ...data };
          chests.push(row);
          return row;
        }),
      },
      adminAuditLog: {
        create: vi.fn(async ({ data }: any) => {
          auditLogs.push(data);
          return data;
        }),
      },
    } as any;

    const adminService = new AdminService(prismaMock, createBaseWalletMock(), {
      onProfileSync,
      onClearLeaverLockout,
    });

    const details = await adminService.getUserDetails('u1', () => ({
      strikeCount: 2,
      locked: true,
      remainingSec: 90,
      lockoutUntil: Date.now() + 90_000,
    }));
    expect(details.user.username).toBe('Hero1');
    expect(details.leaverStatus.strikeCount).toBe(2);

    await adminService.grantItemToUser('admin1', 'u1', {
      kind: 'character_cards',
      characterId: 'han_yoojin',
      amount: 10,
      reason: 'compensation',
    });
    await adminService.grantItemToUser('admin1', 'u1', {
      kind: 'cosmetic',
      cosmeticId: 'frame_default',
      reason: 'event prize',
    });
    await adminService.grantItemToUser('admin1', 'u1', {
      kind: 'chest',
      chestType: 'gold',
      reason: 'bonus',
    });
    await adminService.clearUserBio('admin1', 'u1');
    await adminService.clearUserLeaverLockout('admin1', 'u1');

    expect(onProfileSync).toHaveBeenCalled();
    expect(onClearLeaverLockout).toHaveBeenCalledWith('u1');
    expect(auditLogs.length).toBe(5);
  });

  it('prevents duplicate global gift claims under concurrent Promise.all requests and credits via wallet', async () => {
    const claimedSet = new Set<string>();
    let gold = 100;
    let crystals = 10;

    const prismaMock = {
      user: {
        findUnique: vi.fn(async () => ({
          id: 'u1',
          externalId: 'ext_u1',
          gold,
          crystals,
          updatedAt: new Date(),
        })),
      },
      globalGift: {
        findUnique: vi.fn(async () => ({
          id: 'g1',
          title: 'هدیه تست',
          message: 'ممنون از همراهی',
          gold: 500,
          crystals: 20,
          targetScope: 'ALL',
          createdByAdminId: 'admin1',
          expiresAt: new Date(Date.now() + 3600_000),
          createdAt: new Date(),
        })),
      },
      userGiftClaim: {
        create: vi.fn(async ({ data }: any) => {
          const key = `${data.giftId}:${data.userId}`;
          if (claimedSet.has(key)) {
            const err = new Error('Unique constraint failed') as Error & { code: string };
            err.code = 'P2002';
            throw err;
          }
          claimedSet.add(key);
          return { id: 'claim_1', ...data };
        }),
        delete: vi.fn(async () => ({})),
      },
    } as any;

    const walletMock = createBaseWalletMock();
    walletMock.credit = vi.fn(async ({ currency, amount }: any) => {
      if (currency === 'gold') {
        gold += amount;
        return { balanceAfter: gold, transactionId: 'tx_g' };
      }
      crystals += amount;
      return { balanceAfter: crystals, transactionId: 'tx_c' };
    });

    const adminService = new AdminService(prismaMock, walletMock);
    const results = await Promise.allSettled([
      adminService.claimGlobalGift('u1', 'g1'),
      adminService.claimGlobalGift('u1', 'g1'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason.message).toBe('GIFT_ALREADY_CLAIMED');
    expect(walletMock.credit).toHaveBeenCalledTimes(2);
    expect(gold).toBe(600);
    expect(crystals).toBe(30);
  });

  it('rejects claimGlobalGift with GIFT_NOT_ELIGIBLE when user is outside ACTIVE_24H/ACTIVE_7D scope', async () => {
    const staleDate = new Date(Date.now() - 8 * 24 * 3_600_000);
    const prismaMock = {
      user: {
        findUnique: vi.fn(async () => ({
          id: 'u_stale',
          externalId: 'ext_stale',
          gold: 100,
          crystals: 10,
          updatedAt: staleDate,
        })),
      },
      globalGift: {
        findUnique: vi.fn(async () => ({
          id: 'g_24h',
          title: 'هدیه فعالین',
          message: 'فقط برای فعالان ۲۴ ساعت گذشته',
          gold: 200,
          crystals: 5,
          targetScope: 'ACTIVE_24H',
          createdByAdminId: 'admin1',
          expiresAt: new Date(Date.now() + 3600_000),
          createdAt: new Date(),
        })),
      },
      userGiftClaim: {
        create: vi.fn(async () => ({ id: 'claim_x' })),
        delete: vi.fn(async () => ({})),
      },
    } as any;

    const walletMock = createBaseWalletMock();
    const adminService = new AdminService(prismaMock, walletMock);
    await expect(adminService.claimGlobalGift('u_stale', 'g_24h')).rejects.toThrow(
      'GIFT_NOT_ELIGIBLE',
    );
    expect(prismaMock.userGiftClaim.create).not.toHaveBeenCalled();
    expect(walletMock.credit).not.toHaveBeenCalled();
  });

  it('clamps event multipliers, schedules/cancels maintenance countdown, and reports health metrics', async () => {
    const onMaintenanceCountdown = vi.fn();
    let storedConfig: any = {
      id: 'default',
      adsEnabled: true,
      adDailyCap: 3,
      adCooldownSec: 600,
      adGoldReward: 80,
      maintenanceMode: false,
      maintenanceMessage: 'تعمیرات',
      maintenanceScheduledAt: null,
      battlePassXpMultiplier: 1,
      pvpWinGoldMultiplier: 1,
      globalAnnouncement: null,
      customBlockedWords: [],
      customAllowedWords: [],
      updatedAt: new Date(),
    };

    const prismaMock = {
      systemConfig: {
        findUnique: vi.fn(async () => storedConfig),
        upsert: vi.fn(async ({ update, create }: any) => {
          storedConfig = { ...storedConfig, ...(update ?? create), updatedAt: new Date() };
          return storedConfig;
        }),
        update: vi.fn(async ({ data }: any) => {
          storedConfig = { ...storedConfig, ...data, updatedAt: new Date() };
          return storedConfig;
        }),
      },
      adminAuditLog: { create: vi.fn(async () => ({})) },
      $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
      user: { count: vi.fn(async () => 42) },
      matchLog: { count: vi.fn(async () => 15) },
      directMessage: { count: vi.fn(async () => 120) },
    } as any;

    const adminService = new AdminService(prismaMock, createBaseWalletMock(), {
      onMaintenanceCountdown,
    });

    const updated = await adminService.updateSystemConfig('admin1', {
      battlePassXpMultiplier: 99,
      pvpWinGoldMultiplier: 2,
    });
    expect(updated.battlePassXpMultiplier).toBe(5);
    expect(updated.pvpWinGoldMultiplier).toBe(2);

    const scheduled = await adminService.scheduleMaintenance('admin1', 10, 'آپدیت سرور');
    expect(scheduled.scheduledAt).toBeTruthy();
    expect(onMaintenanceCountdown).toHaveBeenCalledTimes(1);

    const cancelled = await adminService.scheduleMaintenance('admin1', null);
    expect(cancelled.scheduledAt).toBeNull();
    adminService.disposeTimers();

    const health = await adminService.getHealthSnapshot({
      socketConnections: 7,
      activeMatches: 3,
      redisStatus: 'connected',
    });
    expect(health.socketConnections).toBe(7);
    expect(health.activeMatches).toBe(3);
    expect(health.redisStatus).toBe('connected');
    expect(health.growth.totalDmMessages).toBe(120);
  });

  it('tracks live matches, force-ends match, snapshots leaver offenders, and buffers rate-limit violations', () => {
    const mm = new MatchManager({ onEvents: vi.fn() });
    const created = mm.createBotMatch('sock1', 'u1');
    const live = mm.getLiveMatchesSnapshot();
    expect(live).toHaveLength(1);
    expect(live[0]!.matchId).toBe(created.match.matchId);

    const ended = mm.forceEndMatchByAdmin(created.match.matchId);
    expect(ended?.matchId).toBe(created.match.matchId);
    expect(mm.getLiveMatchesSnapshot()).toHaveLength(0);

    const leaver = new LeaverPenaltyService({ cleanupIntervalMs: 0 });
    leaver.recordAbandonment('u_bad', 1000);
    leaver.recordAbandonment('u_bad', 2000);
    expect(leaver.getActiveOffendersSnapshot(3000)).toHaveLength(1);
    expect(leaver.getActiveOffendersSnapshot(3000)[0]!.locked).toBe(true);
    leaver.clearUserPenalties('u_bad');
    expect(leaver.getActiveOffendersSnapshot(3000)).toHaveLength(0);
    leaver.dispose();

    const limiter = new SocketRateLimiter({ cleanupIntervalMs: 0 });
    limiter.recordViolation({
      socketId: 's1',
      userId: 'u1',
      username: 'Spammer',
      eventName: 'dm:send',
      errorCode: 'RATE_LIMITED',
    });
    const logs = limiter.getRecentViolations(10);
    expect(logs).toHaveLength(1);
    expect(logs[0]!.username).toBe('Spammer');
    limiter.dispose();
  });

  it('supports clan moderation: update, transfer leader, and disband', async () => {
    const onClanPinnedUpdated = vi.fn();
    const onClanMemberUpdated = vi.fn();
    const onClanDisbanded = vi.fn();
    const members = [
      { id: 'cm1', clanId: 'cl1', userId: 'u1', role: 'LEADER', donationsThisWeek: 5, user: { id: 'u1', username: 'Leader', trophies: 500 } },
      { id: 'cm2', clanId: 'cl1', userId: 'u2', role: 'MEMBER', donationsThisWeek: 1, user: { id: 'u2', username: 'NextLeader', trophies: 400 } },
    ];
    let clan = {
      id: 'cl1',
      name: 'Shadows',
      tag: 'SHDW',
      description: 'desc',
      badgeId: 'badge_shadow',
      pinnedMessage: null as string | null,
      pinnedByUsername: null as string | null,
      maxMembers: 30,
      totalTrophies: 900,
      members,
    };

    const prismaMock = {
      clan: {
        findUnique: vi.fn(async () => clan),
        update: vi.fn(async ({ data }: any) => {
          clan = { ...clan, ...data };
          return clan;
        }),
        delete: vi.fn(async () => clan),
      },
      clanMember: {
        findMany: vi.fn(async () => members),
        update: vi.fn(async ({ where, data }: any) => {
          const target = members.find((m) => m.id === where.id);
          if (target) target.role = data.role;
          return target;
        }),
      },
      $transaction: vi.fn(async (cb: any) =>
        cb({
          clanMember: {
            update: vi.fn(async ({ where, data }: any) => {
              const target = members.find((m) => m.id === where.id);
              if (target) target.role = data.role;
              return target;
            }),
          },
        }),
      ),
      adminAuditLog: { create: vi.fn(async () => ({})) },
    } as any;

    const adminService = new AdminService(prismaMock, createBaseWalletMock(), {
      onClanPinnedUpdated,
      onClanMemberUpdated,
      onClanDisbanded,
    });

    await adminService.updateClanByAdmin('admin1', 'cl1', { pinnedMessage: 'اطلاعیه جدید' });
    expect(onClanPinnedUpdated).toHaveBeenCalledWith('cl1', 'اطلاعیه جدید', 'مدیریت');

    const transferred = await adminService.transferClanLeaderByAdmin('admin1', 'cl1', 'u2', 'رهبر غیرفعال');
    expect(transferred.leaderUsername).toBe('NextLeader');

    const disbanded = await adminService.disbandClanByAdmin('admin1', 'cl1', 'تخلف');
    expect(disbanded.disbanded).toBe(true);
    expect(onClanDisbanded).toHaveBeenCalledWith('cl1', ['u1', 'u2']);
  });
});
