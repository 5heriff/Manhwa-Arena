import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  GLOBAL_CHAT_ADMIN_HISTORY_LIMIT,
  GLOBAL_CHAT_HISTORY_LIMIT,
} from '@manhwa-arena/shared';
import { ProfanityFilter } from '../../utils/ProfanityFilter.js';
import { GlobalChatService } from '../GlobalChatService.js';
import { AdminService } from '../AdminService.js';
import { ClanService } from '../ClanService.js';

function makeUser(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'u1',
    externalId: 'ext_u1',
    username: 'Player1',
    playerTag: 'A1B2',
    trophies: 1000,
    gold: 500,
    crystals: 100,
    equippedFrameId: 'frame_default',
    avatarHeroId: null,
    collectorAvatarId: null,
    titleId: 'title_rookie',
    chatStyleId: 'chat_default',
    isAdmin: false,
    isBanned: false,
    banReason: null,
    chatMutedUntil: null,
    shadowMutedUntil: null,
    createdAt: new Date(),
    deck: [],
    cosmetics: [],
    clanMembership: null,
    ...overrides,
  };
}

describe('Admin Chat Moderation & ProfanityFilter Overrides', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('supports live custom blacklist and whitelist via setCustomOverrides', () => {
    const filter = new ProfanityFilter();
    expect(filter.isProfane('تستکلمهممنوع')).toBe(false);

    filter.setCustomOverrides(['تستکلمهممنوع'], []);
    expect(filter.isProfane('این یک تستکلمهممنوع است')).toBe(true);

    filter.setCustomOverrides(['تستکلمهممنوع'], ['تستکلمهممنوع']);
    expect(filter.isProfane('این یک تستکلمهممنوع است')).toBe(false);
  });

  it('stores 200 global messages for admin while returning 60 to normal players', async () => {
    let nowMs = 1_700_000_000_000;
    const u1 = makeUser({ id: 'u1', username: 'Alice' });
    const prisma = {
      user: {
        findUnique: vi.fn(async () => u1),
        update: vi.fn(async () => u1),
      },
    };
    const svc = new GlobalChatService(prisma as never, { now: () => nowMs });
    svc.joinRoom('u1');

    for (let i = 0; i < GLOBAL_CHAT_ADMIN_HISTORY_LIMIT + 10; i += 1) {
      nowMs += 4000;
      await svc.sendMessage('u1', { content: `پیام شماره ${i}` });
    }

    expect(svc.getRoomMessagesForAdmin('global:1')).toHaveLength(GLOBAL_CHAT_ADMIN_HISTORY_LIMIT);
    expect(svc.getRoomMessages('global:1')).toHaveLength(GLOBAL_CHAT_HISTORY_LIMIT);
  });

  it('supports room freeze, slow mode, staff messages, and live message deletion', async () => {
    let nowMs = 1_700_000_000_000;
    const normalUser = makeUser({ id: 'u1', username: 'Player' });
    const adminUser = makeUser({ id: 'admin1', username: 'Admin', isAdmin: true });
    const prisma = {
      user: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
          where.id === 'admin1' ? adminUser : normalUser,
        ),
        update: vi.fn(async () => normalUser),
      },
    };
    const svc = new GlobalChatService(prisma as never, { now: () => nowMs });
    svc.joinRoom('u1');

    // Freeze room
    const frozen = svc.freezeRoom('global:1', true);
    expect(frozen.frozen).toBe(true);
    await expect(svc.sendMessage('u1', { content: 'سلام' })).rejects.toMatchObject({
      code: 'ROOM_FROZEN',
    });

    // Staff message still works
    const staffMsg = await svc.sendStaffMessage('admin1', 'global:1', 'اطلاعیه مهم مدیریت');
    expect(staffMsg.type).toBe('STAFF');
    expect(staffMsg.isStaff).toBe(true);

    // Unfreeze & set slow mode 30s
    svc.freezeRoom('global:1', false);
    svc.setRoomSlowMode('global:1', 30);
    await svc.sendMessage('u1', { content: 'اولین پیام' });
    nowMs += 5000;
    await expect(svc.sendMessage('u1', { content: 'دومین پیام' })).rejects.toMatchObject({
      code: 'CHAT_RATE_LIMITED',
    });

    // Delete message
    const del = svc.deleteMessage('global:1', staffMsg.id);
    expect(del.deleted).toBe(true);
    expect(svc.getRoomMessagesForAdmin('global:1').some((m) => m.id === staffMsg.id)).toBe(false);
  });

  it('marks shadow-muted messages and hides them from normal room history', async () => {
    const nowMs = 1_700_000_000_000;
    const mutedUser = makeUser({
      id: 'u_shadow',
      username: 'ShadowUser',
      shadowMutedUntil: new Date(nowMs + 60 * 60_000),
    });
    const prisma = {
      user: {
        findUnique: vi.fn(async () => mutedUser),
        update: vi.fn(async () => mutedUser),
      },
    };
    const svc = new GlobalChatService(prisma as never, { now: () => nowMs });
    svc.joinRoom('u_shadow');

    const msg = await svc.sendMessage('u_shadow', { content: 'آیا کسی می‌بیند؟' });
    expect(msg.shadowMuted).toBe(true);

    // Normal player history does NOT include shadow-muted message
    expect(svc.getRoomMessages('global:1')).toHaveLength(0);
    // Admin history DOES include it with shadowMuted flag
    const adminMsgs = svc.getRoomMessagesForAdmin('global:1');
    expect(adminMsgs).toHaveLength(1);
    expect(adminMsgs[0]?.shadowMuted).toBe(true);
  });

  it('records Auto-Mod ring buffer capped at 200 entries', () => {
    const prisma = { user: { findUnique: vi.fn(), update: vi.fn() } };
    const svc = new GlobalChatService(prisma as never);
    for (let i = 0; i < 215; i += 1) {
      svc.recordAutoModLog({
        userId: 'u1',
        username: 'Spammer',
        channel: 'GLOBAL',
        roomId: 'global:1',
        rawContent: `blocked ${i}`,
        reason: 'test',
      });
    }
    const logs = svc.getAutoModLogs();
    expect(logs).toHaveLength(200);
    expect(logs[0]?.rawContent).toBe('blocked 214');
  });

  it('enforces ProfanityFilter in ClanService.sendMessage and pinMessage', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => makeUser({ id: 'u1' })),
      },
      clanMember: {
        findUnique: vi.fn(async () => ({
          clanId: 'c1',
          role: 'LEADER',
          user: { username: 'Leader' },
        })),
      },
      clanMessage: {
        create: vi.fn(),
        findMany: vi.fn(async () => []),
      },
      clan: {
        update: vi.fn(),
      },
    };
    const wallet = {} as never;
    const clanSvc = new ClanService(prisma as never, wallet);

    await expect(clanSvc.sendMessage('u1', 'سلام کصکش')).rejects.toThrow('CLAN_MESSAGE_PROFANITY');
    await expect(clanSvc.pinMessage('u1', 'توضیح کصکش')).rejects.toThrow(
      'CLAN_PINNED_MESSAGE_PROFANITY',
    );
  });

  it('persists and resolves ChatReport in AdminService', async () => {
    const reports: Array<Record<string, unknown>> = [];
    const prisma = {
      chatReport: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `rep_${reports.length + 1}`,
            ...data,
            resolvedByAdminId: null,
            resolutionAction: null,
            resolvedAt: null,
            createdAt: new Date(),
          };
          reports.push(row);
          return row;
        }),
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
          reports.find((r) => r.id === where.id) ?? null,
        ),
        update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = reports.find((r) => r.id === where.id)!;
          Object.assign(row, data);
          return row;
        }),
      },
      user: {
        findMany: vi.fn(async () => [
          { id: 'u1', username: 'Reporter' },
          { id: 'u2', username: 'Reported' },
        ]),
      },
      adminAuditLog: {
        create: vi.fn(async () => ({})),
      },
    };
    const adminSvc = new AdminService(prisma as never, {} as never);
    const created = await adminSvc.createChatReport({
      channel: 'GLOBAL',
      roomId: 'global:1',
      messageId: 'gc_1',
      messageContent: 'تخلف',
      contextMessages: [],
      reporterUserId: 'u1',
      reportedUserId: 'u2',
      reason: 'توهین',
    });
    expect(created.status).toBe('PENDING');

    const resolved = await adminSvc.resolveChatReport('admin1', created.id, { action: 'dismiss' });
    expect(resolved.status).toBe('DISMISSED');

    const dmReport = await adminSvc.createChatReport({
      channel: 'DM',
      roomId: 'u1:u2',
      messageId: 'dm_99',
      messageContent: 'پیام تخلف خصوصی',
      contextMessages: [],
      reporterUserId: 'u1',
      reportedUserId: 'u2',
      reason: 'آزار',
    });
    const deleteDmMessage = vi.fn(async () => {});
    const resolvedDm = await adminSvc.resolveChatReport(
      'admin1',
      dmReport.id,
      { action: 'delete_message' },
      { deleteDmMessage },
    );
    expect(deleteDmMessage).toHaveBeenCalledWith('dm_99');
    expect(resolvedDm.status).toBe('RESOLVED');
    expect(resolvedDm.resolutionAction).toBe('delete_message');
  });
});
