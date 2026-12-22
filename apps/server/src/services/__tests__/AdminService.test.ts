import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import {
  AdminService,
  DEFAULT_SYSTEM_CONFIG,
  isUserAdmin,
} from '../AdminService.js';

interface TestUser {
  id: string;
  externalId: string;
  username: string;
  trophies: number;
  gold: number;
  crystals: number;
  isAdmin: boolean;
  isBanned: boolean;
  banReason: string | null;
  createdAt: Date;
  clanMembership: null;
}

function createHarness() {
  const users = new Map<string, TestUser>([
    [
      'admin_1',
      {
        id: 'admin_1',
        externalId: 'ext_admin',
        username: 'Sharif',
        trophies: 1200,
        gold: 1000,
        crystals: 500,
        isAdmin: true,
        isBanned: false,
        banReason: null,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        clanMembership: null,
      },
    ],
    [
      'user_1',
      {
        id: 'user_1',
        externalId: 'ext_u1',
        username: 'JinWoo',
        trophies: 600,
        gold: 500,
        crystals: 100,
        isAdmin: false,
        isBanned: false,
        banReason: null,
        createdAt: new Date('2026-12-05T00:00:00.000Z'),
        clanMembership: null,
      },
    ],
  ]);

  let configRow = {
    ...DEFAULT_SYSTEM_CONFIG,
    updatedAt: new Date('2026-12-20T00:00:00.000Z'),
  };
  let hasConfig = false;

  const auditLogs: Array<{
    id: string;
    adminUserId: string;
    action: string;
    targetId: string | null;
    details: Record<string, unknown>;
    createdAt: Date;
  }> = [];

  const tournaments: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    status: string;
    startsAt: Date;
    endsAt: Date;
    maxWins: number;
    maxLosses: number;
    reentryCrystalCost: number;
  }> = [
    {
      id: 't_old',
      code: 'WEEK-2026-W51',
      title: 'تورنمنت قبلی',
      description: 'desc',
      status: 'ACTIVE',
      startsAt: new Date('2026-12-14T00:00:00.000Z'),
      endsAt: new Date('2026-12-21T00:00:00.000Z'),
      maxWins: 6,
      maxLosses: 3,
      reentryCrystalCost: 20,
    },
  ];

  const wallet: IWalletProvider = {
    providerName: 'mock_admin_test',
    getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => {
      const u = Array.from(users.values()).find((x) => x.externalId === externalUserId);
      return {
        externalUserId,
        gold: u?.gold ?? 0,
        crystals: u?.crystals ?? 0,
        tomanMock: 0,
      };
    }),
    credit: vi.fn(async (req): Promise<WalletOperationResult> => {
      const u = Array.from(users.values()).find((x) => x.externalId === req.externalUserId);
      if (!u) throw new Error('USER_NOT_FOUND');
      if (req.currency === 'gold') u.gold += req.amount;
      if (req.currency === 'crystals') u.crystals += req.amount;
      return {
        transactionId: `tx_credit_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'gold' ? u.gold : u.crystals,
        replayed: false,
      };
    }),
    debit: vi.fn(async (req): Promise<WalletOperationResult> => {
      const u = Array.from(users.values()).find((x) => x.externalId === req.externalUserId);
      if (!u) throw new Error('USER_NOT_FOUND');
      if (req.currency === 'gold') {
        if (u.gold < req.amount) throw new Error('INSUFFICIENT_GOLD');
        u.gold -= req.amount;
      }
      if (req.currency === 'crystals') {
        if (u.crystals < req.amount) throw new Error('INSUFFICIENT_CRYSTALS');
        u.crystals -= req.amount;
      }
      return {
        transactionId: `tx_debit_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'gold' ? u.gold : u.crystals,
        replayed: false,
      };
    }),
  };

  const prisma = {
    systemConfig: {
      findUnique: vi.fn(async () => (hasConfig ? { ...configRow } : null)),
      upsert: vi.fn(async ({ create, update }: { create: typeof configRow; update: Partial<typeof configRow> }) => {
        configRow = hasConfig
          ? { ...configRow, ...update, updatedAt: new Date('2026-12-21T01:00:00.000Z') }
          : { ...DEFAULT_SYSTEM_CONFIG, ...create, updatedAt: new Date('2026-12-21T01:00:00.000Z') };
        hasConfig = true;
        return { ...configRow };
      }),
    },
    adminAuditLog: {
      create: vi.fn(async ({ data }: { data: { adminUserId: string; action: string; targetId?: string | null; details?: Record<string, unknown> } }) => {
        const entry = {
          id: `log_${auditLogs.length + 1}`,
          adminUserId: data.adminUserId,
          action: data.action,
          targetId: data.targetId ?? null,
          details: data.details ?? {},
          createdAt: new Date('2026-12-21T01:00:00.000Z'),
        };
        auditLogs.unshift(entry);
        return entry;
      }),
      findMany: vi.fn(async ({ take }: { take: number }) =>
        auditLogs.slice(0, take).map((l) => ({
          ...l,
          adminUser: { username: users.get(l.adminUserId)?.username ?? 'admin' },
        })),
      ),
    },
    user: {
      count: vi.fn(async () => users.size),
      aggregate: vi.fn(async () => {
        let gold = 0;
        let crystals = 0;
        for (const u of users.values()) {
          gold += u.gold;
          crystals += u.crystals;
        }
        return { _sum: { gold, crystals } };
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null),
      findMany: vi.fn(async () => Array.from(users.values())),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<TestUser> }) => {
        const target = users.get(where.id);
        if (!target) throw new Error('USER_NOT_FOUND');
        Object.assign(target, data);
        return { ...target };
      }),
    },
    clan: {
      count: vi.fn(async () => 4),
    },
    tournament: {
      findFirst: vi.fn(async () => tournaments.find((t) => t.status === 'ACTIVE') ?? null),
      updateMany: vi.fn(async ({ data }: { data: { status: string } }) => {
        for (const t of tournaments) {
          if (t.status === 'ACTIVE') t.status = data.status;
        }
        return { count: 1 };
      }),
      create: vi.fn(async ({ data }: { data: Omit<(typeof tournaments)[number], 'id'> }) => {
        const row = { id: `t_${tournaments.length + 1}`, ...data };
        tournaments.push(row);
        return row;
      }),
    },
    tournamentEntry: {
      count: vi.fn(async () => 7),
    },
  } as unknown as PrismaClient;

  const onAnnouncementChanged = vi.fn();
  const onUserBanned = vi.fn();

  const service = new AdminService(prisma, wallet, {
    getOnlineUserCount: () => 2,
    getActiveMatchCount: () => 1,
    onAnnouncementChanged,
    onUserBanned,
  });

  return {
    service,
    wallet,
    users,
    auditLogs,
    tournaments,
    onAnnouncementChanged,
    onUserBanned,
  };
}

describe('AdminService', () => {
  const originalEnv = process.env.ADMIN_USERNAMES;

  afterEach(() => {
    process.env.ADMIN_USERNAMES = originalEnv;
  });

  it('recognizes admins by isAdmin flag or ADMIN_USERNAMES env var', () => {
    process.env.ADMIN_USERNAMES = 'شریف, admin, boss';
    expect(isUserAdmin({ isAdmin: true, username: 'normal' })).toBe(true);
    expect(isUserAdmin({ isAdmin: false, username: 'شریف' })).toBe(true);
    expect(isUserAdmin({ isAdmin: false, username: 'ADMIN' })).toBe(true);
    expect(isUserAdmin({ isAdmin: false, username: 'player' })).toBe(false);
  });

  it('returns live overview stats and economy totals', async () => {
    const { service } = createHarness();
    const overview = await service.getOverview();
    expect(overview.totalUsers).toBe(2);
    expect(overview.onlineUsers).toBe(2);
    expect(overview.activeMatches).toBe(1);
    expect(overview.totalClans).toBe(4);
    expect(overview.activeTournamentParticipants).toBe(7);
    expect(overview.totalGoldInCirculation).toBe(1500);
    expect(overview.totalCrystalsInCirculation).toBe(600);
  });

  it('updates SystemConfig, triggers live announcement broadcast, and writes audit log', async () => {
    const { service, onAnnouncementChanged, auditLogs } = createHarness();
    const updated = await service.updateSystemConfig('admin_1', {
      adsEnabled: false,
      adDailyCap: 5,
      adCooldownSec: 300,
      adGoldReward: 120,
      maintenanceMode: true,
      globalAnnouncement: 'رویداد ویژه امشب فعال شد!',
    });

    expect(updated.adsEnabled).toBe(false);
    expect(updated.adDailyCap).toBe(5);
    expect(updated.adCooldownSec).toBe(300);
    expect(updated.adGoldReward).toBe(120);
    expect(updated.maintenanceMode).toBe(true);
    expect(updated.globalAnnouncement).toBe('رویداد ویژه امشب فعال شد!');
    expect(onAnnouncementChanged).toHaveBeenCalledWith(
      'رویداد ویژه امشب فعال شد!',
      updated.updatedAt,
    );
    expect(auditLogs[0]?.action).toBe('CONFIG_UPDATE');
  });

  it('grants and deducts currency via IWalletProvider with mandatory reason', async () => {
    const { service, wallet, users, auditLogs } = createHarness();

    await expect(
      service.grantOrDeductCurrency('admin_1', 'user_1', {
        currency: 'gold',
        amount: 200,
        reason: ' ',
      }),
    ).rejects.toThrow('ADMIN_REASON_REQUIRED');

    const grant = await service.grantOrDeductCurrency('admin_1', 'user_1', {
      currency: 'gold',
      amount: 250,
      reason: 'جبران قطعی سرور',
    });
    expect(grant.balanceAfter).toBe(750);
    expect(wallet.credit).toHaveBeenCalledTimes(1);
    expect(auditLogs[0]?.action).toBe('CURRENCY_GRANT');

    const deduct = await service.grantOrDeductCurrency('admin_1', 'user_1', {
      currency: 'crystals',
      amount: -40,
      reason: 'اصلاح تراکنش تکراری',
    });
    expect(deduct.balanceAfter).toBe(60);
    expect(users.get('user_1')?.crystals).toBe(60);
    expect(wallet.debit).toHaveBeenCalledTimes(1);
    expect(auditLogs[0]?.action).toBe('CURRENCY_DEDUCT');
  });

  it('bans and unbans users, fires onUserBanned hook, and prevents self-ban', async () => {
    const { service, onUserBanned, auditLogs } = createHarness();

    await expect(
      service.setUserBan('admin_1', 'admin_1', { isBanned: true }),
    ).rejects.toThrow('ADMIN_CANNOT_BAN_SELF');

    const banned = await service.setUserBan('admin_1', 'user_1', {
      isBanned: true,
      banReason: 'استفاده از ربات',
    });
    expect(banned.isBanned).toBe(true);
    expect(banned.banReason).toBe('استفاده از ربات');
    expect(onUserBanned).toHaveBeenCalledWith('user_1', 'استفاده از ربات');
    expect(auditLogs[0]?.action).toBe('USER_BAN');

    const unbanned = await service.setUserBan('admin_1', 'user_1', {
      isBanned: false,
    });
    expect(unbanned.isBanned).toBe(false);
    expect(unbanned.banReason).toBeNull();
    expect(auditLogs[0]?.action).toBe('USER_UNBAN');
  });

  it('ends active tournament and creates a custom tournament with audit log', async () => {
    const { service, tournaments, auditLogs } = createHarness();
    const created = await service.createCustomTournament('admin_1', {
      title: 'جام ویژه یلدا',
      durationDays: 5,
      maxWins: 8,
      reentryCrystalCost: 30,
    });

    expect(tournaments[0]?.status).toBe('ENDED');
    expect(created.title).toBe('جام ویژه یلدا');
    expect(created.maxWins).toBe(8);
    expect(created.reentryCrystalCost).toBe(30);
    expect(created.status).toBe('ACTIVE');
    expect(auditLogs[0]?.action).toBe('TOURNAMENT_CREATE_CUSTOM');
  });
});
