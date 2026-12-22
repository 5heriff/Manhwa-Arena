import { randomUUID } from 'node:crypto';
import {
  ARENA_THEME_BY_ID,
  AVATAR_FRAME_BY_ID,
  BANNER_BY_ID,
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CHAT_STYLE_BY_ID,
  CHEST_DURATIONS_SEC,
  CLAN_NAME_MAX_LEN,
  CLAN_NAME_MIN_LEN,
  PLAYER_TAG_LOOKUP_REGEX,
  isValidClanTag,
  COLLECTOR_AVATAR_BY_ID,
  FINISHER_VFX_BY_ID,
  MAX_CHEST_SLOTS,
  PROFILE_BADGE_BY_ID,
  PROFILE_SKIN_BY_ID,
  SHOWCASE_AURA_BY_ID,
  STICKER_BY_ID,
  TITLE_BY_ID,
  TOURNAMENT_MAX_LOSSES,
  TOURNAMENT_STANDARD_LEVEL,
  type AdminAuditLogDTO,
  type AdminBanUserPayload,
  type AdminClanDetailsDTO,
  type AdminClanSummaryDTO,
  type AdminCreateCustomTournamentPayload,
  type AdminFilterWordsDTO,
  type AdminGrantCurrencyPayload,
  type AdminGrantItemPayload,
  type AdminHealthDTO,
  type AdminMuteUserPayload,
  type AdminOverviewDTO,
  type AdminPlayerDetailsDTO,
  type AdminResolveReportPayload,
  type AdminUserSummaryDTO,
  type ChatReportChannel,
  type ChatReportContextMessageDTO,
  type ChatReportDTO,
  type ChatReportStatus,
  type CreateGlobalGiftPayload,
  type GlobalGiftDTO,
  type GlobalGiftTargetScope,
  type SystemConfigDTO,
  type SystemStatusDTO,
  type TournamentDTO,
  type TournamentStatus,
  type UpdateSystemConfigPayload,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import { defaultProfanityFilter } from '../utils/ProfanityFilter.js';
import { sanitizeDisplayText } from '../utils/textSanitizer.js';

export const SYSTEM_CONFIG_ID = 'default';
export const DEFAULT_MAINTENANCE_MESSAGE =
  'سرور در حال به‌روزرسانی است. لطفاً دقایقی دیگر تلاش کنید.';

export const DEFAULT_SYSTEM_CONFIG = {
  id: SYSTEM_CONFIG_ID,
  adsEnabled: true,
  adDailyCap: 3,
  adCooldownSec: 600,
  adGoldReward: 80,
  maintenanceMode: false,
  maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  maintenanceScheduledAt: null as Date | null,
  battlePassXpMultiplier: 1,
  pvpWinGoldMultiplier: 1,
  globalAnnouncement: null as string | null,
  customBlockedWords: [] as string[],
  customAllowedWords: [] as string[],
};

function resolveCosmeticCategory(cosmeticId: string): string | null {
  if (AVATAR_FRAME_BY_ID.has(cosmeticId)) return 'frame';
  if (STICKER_BY_ID.has(cosmeticId)) return 'sticker';
  if (BANNER_BY_ID.has(cosmeticId)) return 'banner';
  if (TITLE_BY_ID.has(cosmeticId)) return 'title';
  if (CHAT_STYLE_BY_ID.has(cosmeticId)) return 'chat_style';
  if (FINISHER_VFX_BY_ID.has(cosmeticId)) return 'finisher_vfx';
  if (ARENA_THEME_BY_ID.has(cosmeticId)) return 'arena_theme';
  if (COLLECTOR_AVATAR_BY_ID.has(cosmeticId)) return 'collector_avatar';
  if (SHOWCASE_AURA_BY_ID.has(cosmeticId)) return 'showcase_aura';
  if (PROFILE_BADGE_BY_ID.has(cosmeticId)) return 'profile_badge';
  if (PROFILE_SKIN_BY_ID.has(cosmeticId)) return 'profile_skin';
  return null;
}

function clampMultiplier(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(1, Math.min(5, Math.round(raw * 100) / 100));
}

function toStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((item) => String(item ?? '').trim()).filter(Boolean))];
}

/**
 * تشخیص ادمین بودن کاربر:
 * یا `user.isAdmin === true` باشد یا نام کاربری در متغیر محیطی `ADMIN_USERNAMES` قرار داشته باشد.
 */
export function isUserAdmin(user: { isAdmin?: boolean | null; username?: string | null }): boolean {
  if (user.isAdmin === true) return true;
  const raw = process.env.ADMIN_USERNAMES;
  if (!raw || !user.username) return false;
  const normalizedTarget = user.username.trim().toLowerCase();
  if (!normalizedTarget) return false;
  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalizedTarget);
}

function toSystemConfigDTO(row: {
  id: string;
  adsEnabled: boolean;
  adDailyCap: number;
  adCooldownSec: number;
  adGoldReward: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceScheduledAt?: Date | null;
  battlePassXpMultiplier?: number;
  pvpWinGoldMultiplier?: number;
  globalAnnouncement: string | null;
  customBlockedWords?: unknown;
  customAllowedWords?: unknown;
  updatedAt: Date;
}): SystemConfigDTO {
  return {
    id: row.id,
    adsEnabled: row.adsEnabled,
    adDailyCap: row.adDailyCap,
    adCooldownSec: row.adCooldownSec,
    adGoldReward: row.adGoldReward,
    maintenanceMode: row.maintenanceMode,
    maintenanceMessage: row.maintenanceMessage,
    maintenanceScheduledAt: row.maintenanceScheduledAt
      ? row.maintenanceScheduledAt.toISOString()
      : null,
    battlePassXpMultiplier: row.battlePassXpMultiplier ?? 1,
    pvpWinGoldMultiplier: row.pvpWinGoldMultiplier ?? 1,
    globalAnnouncement: row.globalAnnouncement ?? null,
    customBlockedWords: toStringArray(row.customBlockedWords),
    customAllowedWords: toStringArray(row.customAllowedWords),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface AdminServiceOptions {
  getOnlineUserCount?: () => number;
  getActiveMatchCount?: () => number;
  onAnnouncementChanged?: (message: string | null, updatedAt: string) => void;
  onUserBanned?: (userId: string, banReason: string | null) => void;
  onMaintenanceCountdown?: (scheduledAt: string | null, messageFa: string) => void;
  onGiftAvailable?: (gift: { giftId: string; title: string; gold: number; crystals: number }) => void;
  onUserWarning?: (userId: string, payload: { messageFa: string; adminUsername: string; createdAt: string }) => void;
  onProfileSync?: (userId: string, reason: string) => void;
  onClearLeaverLockout?: (userId: string) => void;
  onClanPinnedUpdated?: (clanId: string, pinnedMessage: string | null, pinnedByUsername: string | null) => void;
  onClanMemberUpdated?: (clanId: string, reason: 'role' | 'kick', userId?: string) => void;
  onClanDisbanded?: (clanId: string, memberUserIds: string[]) => void;
  configCacheTtlMs?: number;
}

export class AdminService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private options: AdminServiceOptions;
  private maintenanceTimer: NodeJS.Timeout | null = null;
  private configCache: { dto: SystemConfigDTO; expiresAt: number } | null = null;

  constructor(
    prisma: PrismaClient,
    wallet: IWalletProvider,
    options: AdminServiceOptions = {},
  ) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.options = options;
  }

  public setHooks(options: AdminServiceOptions): void {
    this.options = { ...this.options, ...options };
  }

  public invalidateConfigCache(): void {
    this.configCache = null;
  }

  private getConfigCacheTtlMs(): number {
    if (
      typeof this.options.configCacheTtlMs === 'number' &&
      Number.isFinite(this.options.configCacheTtlMs)
    ) {
      return Math.max(0, this.options.configCacheTtlMs);
    }
    return process.env.NODE_ENV === 'test' ? 0 : 5000;
  }

  public async getSystemConfig(): Promise<SystemConfigDTO> {
    const ttlMs = this.getConfigCacheTtlMs();
    const now = Date.now();
    if (ttlMs > 0 && this.configCache && this.configCache.expiresAt > now) {
      return this.configCache.dto;
    }

    const existing = await this.prisma.systemConfig.findUnique({
      where: { id: SYSTEM_CONFIG_ID },
    });
    const dto = existing
      ? toSystemConfigDTO(existing)
      : toSystemConfigDTO(
          await this.prisma.systemConfig.upsert({
            where: { id: SYSTEM_CONFIG_ID },
            update: {},
            create: { ...DEFAULT_SYSTEM_CONFIG },
          }),
        );

    if (ttlMs > 0) {
      this.configCache = { dto, expiresAt: now + ttlMs };
    }
    return dto;
  }

  public async getPublicStatus(): Promise<SystemStatusDTO> {
    const config = await this.getSystemConfig();
    return {
      adsEnabled: config.adsEnabled,
      maintenanceMode: config.maintenanceMode,
      maintenanceMessage: config.maintenanceMessage,
      maintenanceScheduledAt: config.maintenanceScheduledAt ?? null,
      battlePassXpMultiplier: config.battlePassXpMultiplier ?? 1,
      pvpWinGoldMultiplier: config.pvpWinGoldMultiplier ?? 1,
      globalAnnouncement: config.globalAnnouncement,
    };
  }

  public async recordAuditLog(params: {
    adminUserId: string;
    action: string;
    targetId?: string | null;
    details?: Record<string, unknown>;
  }): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: {
        adminUserId: params.adminUserId,
        action: params.action,
        targetId: params.targetId ?? null,
        details: (params.details ?? {}) as object,
      },
    });
  }

  public async updateSystemConfig(
    adminUserId: string,
    patch: UpdateSystemConfigPayload,
  ): Promise<SystemConfigDTO> {
    const current = await this.getSystemConfig();

    const nextAdsEnabled =
      typeof patch.adsEnabled === 'boolean' ? patch.adsEnabled : current.adsEnabled;

    const nextAdDailyCap =
      typeof patch.adDailyCap === 'number' && Number.isFinite(patch.adDailyCap) && patch.adDailyCap >= 0
        ? Math.floor(patch.adDailyCap)
        : current.adDailyCap;

    const nextAdCooldownSec =
      typeof patch.adCooldownSec === 'number' &&
      Number.isFinite(patch.adCooldownSec) &&
      patch.adCooldownSec >= 0
        ? Math.floor(patch.adCooldownSec)
        : current.adCooldownSec;

    const nextAdGoldReward =
      typeof patch.adGoldReward === 'number' &&
      Number.isFinite(patch.adGoldReward) &&
      patch.adGoldReward > 0
        ? Math.floor(patch.adGoldReward)
        : current.adGoldReward;

    const nextMaintenanceMode =
      typeof patch.maintenanceMode === 'boolean'
        ? patch.maintenanceMode
        : current.maintenanceMode;

    const nextMaintenanceMessage =
      typeof patch.maintenanceMessage === 'string' && patch.maintenanceMessage.trim().length > 0
        ? patch.maintenanceMessage.trim().slice(0, 300)
        : current.maintenanceMessage;

    const nextBattlePassXpMultiplier =
      patch.battlePassXpMultiplier !== undefined
        ? clampMultiplier(patch.battlePassXpMultiplier, current.battlePassXpMultiplier ?? 1)
        : (current.battlePassXpMultiplier ?? 1);

    const nextPvpWinGoldMultiplier =
      patch.pvpWinGoldMultiplier !== undefined
        ? clampMultiplier(patch.pvpWinGoldMultiplier, current.pvpWinGoldMultiplier ?? 1)
        : (current.pvpWinGoldMultiplier ?? 1);

    let nextAnnouncement = current.globalAnnouncement;
    let announcementProvided = false;
    if (patch.globalAnnouncement !== undefined) {
      announcementProvided = true;
      const trimmed =
        typeof patch.globalAnnouncement === 'string' ? patch.globalAnnouncement.trim() : '';
      nextAnnouncement = trimmed.length > 0 ? trimmed.slice(0, 300) : null;
    }

    const shouldClearMaintenanceSchedule = patch.maintenanceMode !== undefined;
    if (shouldClearMaintenanceSchedule && this.maintenanceTimer) {
      clearTimeout(this.maintenanceTimer);
      this.maintenanceTimer = null;
    }

    const updated = await this.prisma.systemConfig.upsert({
      where: { id: SYSTEM_CONFIG_ID },
      update: {
        adsEnabled: nextAdsEnabled,
        adDailyCap: nextAdDailyCap,
        adCooldownSec: nextAdCooldownSec,
        adGoldReward: nextAdGoldReward,
        maintenanceMode: nextMaintenanceMode,
        maintenanceMessage: nextMaintenanceMessage,
        ...(shouldClearMaintenanceSchedule ? { maintenanceScheduledAt: null } : {}),
        battlePassXpMultiplier: nextBattlePassXpMultiplier,
        pvpWinGoldMultiplier: nextPvpWinGoldMultiplier,
        globalAnnouncement: nextAnnouncement,
      },
      create: {
        id: SYSTEM_CONFIG_ID,
        adsEnabled: nextAdsEnabled,
        adDailyCap: nextAdDailyCap,
        adCooldownSec: nextAdCooldownSec,
        adGoldReward: nextAdGoldReward,
        maintenanceMode: nextMaintenanceMode,
        maintenanceMessage: nextMaintenanceMessage,
        maintenanceScheduledAt: null,
        battlePassXpMultiplier: nextBattlePassXpMultiplier,
        pvpWinGoldMultiplier: nextPvpWinGoldMultiplier,
        globalAnnouncement: nextAnnouncement,
      },
    });

    const dto = toSystemConfigDTO(updated);
    this.invalidateConfigCache();

    await this.recordAuditLog({
      adminUserId,
      action: 'CONFIG_UPDATE',
      targetId: SYSTEM_CONFIG_ID,
      details: {
        before: {
          adsEnabled: current.adsEnabled,
          adDailyCap: current.adDailyCap,
          adCooldownSec: current.adCooldownSec,
          adGoldReward: current.adGoldReward,
          maintenanceMode: current.maintenanceMode,
          maintenanceMessage: current.maintenanceMessage,
          battlePassXpMultiplier: current.battlePassXpMultiplier ?? 1,
          pvpWinGoldMultiplier: current.pvpWinGoldMultiplier ?? 1,
          globalAnnouncement: current.globalAnnouncement,
        },
        after: {
          adsEnabled: dto.adsEnabled,
          adDailyCap: dto.adDailyCap,
          adCooldownSec: dto.adCooldownSec,
          adGoldReward: dto.adGoldReward,
          maintenanceMode: dto.maintenanceMode,
          maintenanceMessage: dto.maintenanceMessage,
          battlePassXpMultiplier: dto.battlePassXpMultiplier ?? 1,
          pvpWinGoldMultiplier: dto.pvpWinGoldMultiplier ?? 1,
          globalAnnouncement: dto.globalAnnouncement,
        },
      },
    });

    if (shouldClearMaintenanceSchedule) {
      this.options.onMaintenanceCountdown?.(null, dto.maintenanceMessage);
    }

    if (announcementProvided && current.globalAnnouncement !== dto.globalAnnouncement) {
      this.options.onAnnouncementChanged?.(dto.globalAnnouncement, dto.updatedAt);
    }

    return dto;
  }

  public async getOverview(): Promise<AdminOverviewDTO> {
    const [totalUsers, totalClans, currencyAgg, activeTournament] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.clan.count(),
      this.prisma.user.aggregate({
        _sum: {
          gold: true,
          crystals: true,
        },
      }),
      this.prisma.tournament.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { startsAt: 'desc' },
      }),
    ]);

    const activeTournamentParticipants = activeTournament
      ? await this.prisma.tournamentEntry.count({
          where: {
            tournamentId: activeTournament.id,
            attempts: { gt: 0 },
          },
        })
      : 0;

    const tournamentDto: TournamentDTO | null = activeTournament
      ? {
          id: activeTournament.id,
          code: activeTournament.code,
          title: activeTournament.title,
          description: activeTournament.description,
          status: activeTournament.status as TournamentStatus,
          startsAt: activeTournament.startsAt.toISOString(),
          endsAt: activeTournament.endsAt.toISOString(),
          maxWins: activeTournament.maxWins,
          maxLosses: activeTournament.maxLosses,
          reentryCrystalCost: activeTournament.reentryCrystalCost,
          standardLevel: TOURNAMENT_STANDARD_LEVEL,
        }
      : null;

    return {
      totalUsers,
      onlineUsers: this.options.getOnlineUserCount?.() ?? 0,
      activeMatches: this.options.getActiveMatchCount?.() ?? 0,
      totalClans,
      activeTournamentParticipants,
      totalGoldInCirculation: currencyAgg._sum.gold ?? 0,
      totalCrystalsInCirculation: currencyAgg._sum.crystals ?? 0,
      activeTournament: tournamentDto,
    };
  }

  public async searchUsers(query?: string, limit = 20): Promise<AdminUserSummaryDTO[]> {
    const q = (query ?? '').trim();
    const take = Math.max(1, Math.min(20, Math.floor(limit)));
    const tagCandidate = q.replace(/^#+/, '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase();
    const shouldMatchTag =
      (q.startsWith('#') && tagCandidate.length >= 2) || PLAYER_TAG_LOOKUP_REGEX.test(tagCandidate);

    const rows = await this.prisma.user.findMany({
      where: q
        ? {
            OR: [
              { username: { contains: q, mode: 'insensitive' } },
              { externalId: { contains: q, mode: 'insensitive' } },
              { id: q },
              ...(shouldMatchTag ? [{ playerTag: { equals: tagCandidate } }] : []),
            ],
          }
        : undefined,
      include: {
        clanMembership: {
          include: {
            clan: {
              select: { id: true, name: true, tag: true },
            },
          },
        },
      },
      orderBy: [{ trophies: 'desc' }, { createdAt: 'desc' }],
      take,
    });

    return rows.map((u) => ({
      id: u.id,
      externalId: u.externalId,
      username: u.username,
      trophies: u.trophies,
      gold: u.gold,
      crystals: u.crystals,
      clanId: u.clanMembership?.clan?.id ?? null,
      clanName: u.clanMembership?.clan?.name ?? null,
      clanTag: u.clanMembership?.clan?.tag ?? null,
      isAdmin: isUserAdmin(u),
      isBanned: u.isBanned,
      banReason: u.banReason ?? null,
      chatMutedUntil: u.chatMutedUntil ? u.chatMutedUntil.toISOString() : null,
      shadowMutedUntil: u.shadowMutedUntil ? u.shadowMutedUntil.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    }));
  }

  public async grantOrDeductCurrency(
    adminUserId: string,
    targetUserId: string,
    payload: AdminGrantCurrencyPayload,
  ): Promise<{
    userId: string;
    currency: 'gold' | 'crystals';
    amount: number;
    balanceAfter: number;
    transactionId: string;
  }> {
    const reason = (payload.reason ?? '').trim();
    if (reason.length < 2) {
      throw new Error('ADMIN_REASON_REQUIRED');
    }

    if (payload.currency !== 'gold' && payload.currency !== 'crystals') {
      throw new Error('INVALID_CURRENCY');
    }

    if (!Number.isFinite(payload.amount) || Math.trunc(payload.amount) === 0) {
      throw new Error('INVALID_AMOUNT');
    }

    const delta = Math.trunc(payload.amount);
    const absAmount = Math.abs(delta);

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, externalId: true, username: true, gold: true, crystals: true },
    });
    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }

    const idempotencyKey = `admin_${adminUserId}_${target.id}_${randomUUID().slice(0, 10)}`;
    const walletReason = `admin_${delta > 0 ? 'grant' : 'deduct'}: ${reason}`;

    const opResult =
      delta > 0
        ? await this.wallet.credit({
            externalUserId: target.externalId,
            currency: payload.currency,
            amount: absAmount,
            idempotencyKey,
            reason: walletReason,
            metadata: { adminUserId, reason },
          })
        : await this.wallet.debit({
            externalUserId: target.externalId,
            currency: payload.currency,
            amount: absAmount,
            idempotencyKey,
            reason: walletReason,
            metadata: { adminUserId, reason },
          });

    await this.recordAuditLog({
      adminUserId,
      action: delta > 0 ? 'CURRENCY_GRANT' : 'CURRENCY_DEDUCT',
      targetId: target.id,
      details: {
        username: target.username,
        currency: payload.currency,
        amount: delta,
        balanceAfter: opResult.balanceAfter,
        reason,
        transactionId: opResult.transactionId,
      },
    });

    this.options.onProfileSync?.(target.id, 'admin_currency');

    return {
      userId: target.id,
      currency: payload.currency,
      amount: delta,
      balanceAfter: opResult.balanceAfter,
      transactionId: opResult.transactionId,
    };
  }

  public async setUserBan(
    adminUserId: string,
    targetUserId: string,
    payload: AdminBanUserPayload,
  ): Promise<AdminUserSummaryDTO> {
    if (adminUserId === targetUserId && payload.isBanned) {
      throw new Error('ADMIN_CANNOT_BAN_SELF');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }

    const cleanReason = payload.isBanned
      ? (payload.banReason ?? '').trim().slice(0, 300) || 'تخلف از قوانین بازی'
      : null;

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        isBanned: Boolean(payload.isBanned),
        banReason: cleanReason,
      },
      include: {
        clanMembership: {
          include: {
            clan: {
              select: { id: true, name: true, tag: true },
            },
          },
        },
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: updated.isBanned ? 'USER_BAN' : 'USER_UNBAN',
      targetId: updated.id,
      details: {
        username: updated.username,
        isBanned: updated.isBanned,
        banReason: updated.banReason,
      },
    });

    if (updated.isBanned) {
      this.options.onUserBanned?.(updated.id, updated.banReason ?? null);
    }

    return {
      id: updated.id,
      externalId: updated.externalId,
      username: updated.username,
      trophies: updated.trophies,
      gold: updated.gold,
      crystals: updated.crystals,
      clanId: updated.clanMembership?.clan?.id ?? null,
      clanName: updated.clanMembership?.clan?.name ?? null,
      clanTag: updated.clanMembership?.clan?.tag ?? null,
      isAdmin: isUserAdmin(updated),
      isBanned: updated.isBanned,
      banReason: updated.banReason ?? null,
      chatMutedUntil: updated.chatMutedUntil ? updated.chatMutedUntil.toISOString() : null,
      shadowMutedUntil: updated.shadowMutedUntil ? updated.shadowMutedUntil.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  public async setUserChatMute(
    adminUserId: string,
    targetUserId: string,
    payload: AdminMuteUserPayload,
    now: Date = new Date(),
  ): Promise<AdminUserSummaryDTO> {
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }

    const durationMinutes = payload.durationMinutes;
    const muteUntil =
      typeof durationMinutes === 'number' && Number.isFinite(durationMinutes) && durationMinutes > 0
        ? new Date(now.getTime() + Math.min(60 * 24 * 30, Math.floor(durationMinutes)) * 60_000)
        : null;

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { chatMutedUntil: muteUntil },
      include: {
        clanMembership: {
          include: {
            clan: {
              select: { id: true, name: true, tag: true },
            },
          },
        },
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: muteUntil ? 'USER_CHAT_MUTE' : 'USER_CHAT_UNMUTE',
      targetId: updated.id,
      details: {
        username: updated.username,
        durationMinutes: muteUntil ? Math.floor(durationMinutes!) : 0,
        chatMutedUntil: muteUntil ? muteUntil.toISOString() : null,
      },
    });

    return {
      id: updated.id,
      externalId: updated.externalId,
      username: updated.username,
      trophies: updated.trophies,
      gold: updated.gold,
      crystals: updated.crystals,
      clanId: updated.clanMembership?.clan?.id ?? null,
      clanName: updated.clanMembership?.clan?.name ?? null,
      clanTag: updated.clanMembership?.clan?.tag ?? null,
      isAdmin: isUserAdmin(updated),
      isBanned: updated.isBanned,
      banReason: updated.banReason ?? null,
      chatMutedUntil: updated.chatMutedUntil ? updated.chatMutedUntil.toISOString() : null,
      shadowMutedUntil: updated.shadowMutedUntil ? updated.shadowMutedUntil.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  public async createCustomTournament(
    adminUserId: string,
    payload: AdminCreateCustomTournamentPayload,
    now: Date = new Date(),
  ): Promise<TournamentDTO> {
    const title = (payload.title ?? '').trim();
    if (title.length < 3 || title.length > 80) {
      throw new Error('INVALID_TOURNAMENT_TITLE');
    }

    const durationDays = Number(payload.durationDays);
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 60) {
      throw new Error('INVALID_TOURNAMENT_DURATION');
    }

    const maxWins = Number(payload.maxWins);
    if (!Number.isFinite(maxWins) || maxWins < 1 || maxWins > 20) {
      throw new Error('INVALID_TOURNAMENT_MAX_WINS');
    }

    const maxLossesRaw = payload.maxLosses ?? TOURNAMENT_MAX_LOSSES;
    const maxLosses = Number.isFinite(maxLossesRaw) && maxLossesRaw >= 1 && maxLossesRaw <= 10
      ? Math.floor(maxLossesRaw)
      : TOURNAMENT_MAX_LOSSES;

    const reentryCrystalCost = Number(payload.reentryCrystalCost);
    if (!Number.isFinite(reentryCrystalCost) || reentryCrystalCost < 0 || reentryCrystalCost > 5000) {
      throw new Error('INVALID_TOURNAMENT_REENTRY_COST');
    }

    const endsAt = new Date(now.getTime() + Math.floor(durationDays) * 86_400_000);
    const code = `CUSTOM-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const description =
      (payload.description ?? '').trim().slice(0, 300) ||
      `تورنمنت ویژه با لول برابر ${TOURNAMENT_STANDARD_LEVEL} — ${Math.floor(maxWins)} برد برای قهرمانی و حداکثر ${maxLosses} باخت.`;

    await this.prisma.tournament.updateMany({
      where: { status: 'ACTIVE' },
      data: { status: 'ENDED' },
    });

    const created = await this.prisma.tournament.create({
      data: {
        code,
        title,
        description,
        status: 'ACTIVE',
        startsAt: now,
        endsAt,
        maxWins: Math.floor(maxWins),
        maxLosses,
        reentryCrystalCost: Math.floor(reentryCrystalCost),
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: 'TOURNAMENT_CREATE_CUSTOM',
      targetId: created.id,
      details: {
        code: created.code,
        title: created.title,
        durationDays: Math.floor(durationDays),
        maxWins: created.maxWins,
        maxLosses: created.maxLosses,
        reentryCrystalCost: created.reentryCrystalCost,
      },
    });

    return {
      id: created.id,
      code: created.code,
      title: created.title,
      description: created.description,
      status: created.status as TournamentStatus,
      startsAt: created.startsAt.toISOString(),
      endsAt: created.endsAt.toISOString(),
      maxWins: created.maxWins,
      maxLosses: created.maxLosses,
      reentryCrystalCost: created.reentryCrystalCost,
      standardLevel: TOURNAMENT_STANDARD_LEVEL,
    };
  }

  public async getAuditLogs(
    options: number | { limit?: number; action?: string; query?: string } = 50,
  ): Promise<AdminAuditLogDTO[]> {
    const opts = typeof options === 'number' ? { limit: options } : options;
    const take = Math.max(1, Math.min(200, Math.floor(opts.limit ?? 50)));
    const actionFilter = opts.action?.trim() || undefined;
    const query = opts.query?.trim().toLowerCase() || undefined;

    const rows = await this.prisma.adminAuditLog.findMany({
      where: actionFilter ? { action: actionFilter } : undefined,
      include: {
        adminUser: {
          select: { username: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: query ? Math.min(200, take * 3) : take,
    });

    const mapped = rows.map((row) => ({
      id: row.id,
      adminUserId: row.adminUserId,
      adminUsername: row.adminUser?.username ?? 'ادمین',
      action: row.action,
      targetId: row.targetId ?? null,
      details: (row.details && typeof row.details === 'object' ? row.details : {}) as Record<
        string,
        unknown
      >,
      createdAt: row.createdAt.toISOString(),
    }));

    if (!query) return mapped.slice(0, take);

    return mapped
      .filter((entry) => {
        if (entry.adminUsername.toLowerCase().includes(query)) return true;
        if (entry.action.toLowerCase().includes(query)) return true;
        if (entry.targetId?.toLowerCase().includes(query)) return true;
        return JSON.stringify(entry.details).toLowerCase().includes(query);
      })
      .slice(0, take);
  }

  public async shadowMuteUser(
    adminUserId: string,
    targetUserId: string,
    durationMinutes: number | null,
    now: Date = new Date(),
  ): Promise<AdminUserSummaryDTO> {
    const existing = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) throw new Error('USER_NOT_FOUND');

    let shadowMutedUntil: Date | null = null;
    if (durationMinutes !== null && durationMinutes !== undefined && durationMinutes > 0) {
      const clamped = Math.min(Math.floor(durationMinutes), 60 * 24 * 30);
      shadowMutedUntil = new Date(now.getTime() + clamped * 60_000);
    }

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { shadowMutedUntil },
      include: {
        clanMembership: {
          include: {
            clan: { select: { id: true, name: true, tag: true } },
          },
        },
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: shadowMutedUntil ? 'USER_SHADOW_MUTE' : 'USER_SHADOW_UNMUTE',
      targetId: updated.id,
      details: {
        username: updated.username,
        durationMinutes: shadowMutedUntil ? Math.floor(durationMinutes!) : 0,
        shadowMutedUntil: shadowMutedUntil ? shadowMutedUntil.toISOString() : null,
      },
    });

    return {
      id: updated.id,
      externalId: updated.externalId,
      username: updated.username,
      trophies: updated.trophies,
      gold: updated.gold,
      crystals: updated.crystals,
      clanId: updated.clanMembership?.clan?.id ?? null,
      clanName: updated.clanMembership?.clan?.name ?? null,
      clanTag: updated.clanMembership?.clan?.tag ?? null,
      isAdmin: isUserAdmin(updated),
      isBanned: updated.isBanned,
      banReason: updated.banReason ?? null,
      chatMutedUntil: updated.chatMutedUntil ? updated.chatMutedUntil.toISOString() : null,
      shadowMutedUntil: updated.shadowMutedUntil ? updated.shadowMutedUntil.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  public async getFilterWords(): Promise<AdminFilterWordsDTO> {
    const config = await this.getSystemConfig();
    return {
      customBlockedWords: config.customBlockedWords ?? [],
      customAllowedWords: config.customAllowedWords ?? [],
    };
  }

  public async updateFilterWords(
    adminUserId: string,
    payload: { customBlockedWords?: string[]; customAllowedWords?: string[] },
  ): Promise<AdminFilterWordsDTO> {
    const current = await this.getSystemConfig();
    const nextBlocked =
      payload.customBlockedWords !== undefined
        ? toStringArray(payload.customBlockedWords).slice(0, 500)
        : current.customBlockedWords ?? [];
    const nextAllowed =
      payload.customAllowedWords !== undefined
        ? toStringArray(payload.customAllowedWords).slice(0, 500)
        : current.customAllowedWords ?? [];

    await this.prisma.systemConfig.upsert({
      where: { id: SYSTEM_CONFIG_ID },
      update: {
        customBlockedWords: nextBlocked,
        customAllowedWords: nextAllowed,
      },
      create: {
        ...DEFAULT_SYSTEM_CONFIG,
        customBlockedWords: nextBlocked,
        customAllowedWords: nextAllowed,
      },
    });

    defaultProfanityFilter.setCustomOverrides(nextBlocked, nextAllowed);
    this.invalidateConfigCache();

    await this.recordAuditLog({
      adminUserId,
      action: 'FILTER_WORDS_UPDATE',
      targetId: SYSTEM_CONFIG_ID,
      details: {
        blockedCount: nextBlocked.length,
        allowedCount: nextAllowed.length,
      },
    });

    return {
      customBlockedWords: nextBlocked,
      customAllowedWords: nextAllowed,
    };
  }

  public async createChatReport(params: {
    channel: ChatReportChannel;
    roomId: string | null;
    messageId: string;
    messageContent: string;
    contextMessages: ChatReportContextMessageDTO[];
    reporterUserId: string;
    reportedUserId: string;
    reason: string;
  }): Promise<ChatReportDTO> {
    const row = await this.prisma.chatReport.create({
      data: {
        channel: params.channel,
        roomId: params.roomId,
        messageId: params.messageId,
        messageContent: sanitizeDisplayText(params.messageContent, 400),
        contextMessages: params.contextMessages as unknown as object,
        reporterUserId: params.reporterUserId,
        reportedUserId: params.reportedUserId,
        reason: sanitizeDisplayText(params.reason, 200) || 'گزارش پیام نامناسب',
        status: 'PENDING',
      },
    });

    const users = await this.prisma.user.findMany({
      where: { id: { in: [params.reporterUserId, params.reportedUserId] } },
      select: { id: true, username: true },
    });
    const nameById = new Map(users.map((u) => [u.id, u.username]));

    return {
      id: row.id,
      channel: row.channel as ChatReportChannel,
      roomId: row.roomId,
      messageId: row.messageId,
      messageContent: row.messageContent,
      contextMessages: Array.isArray(row.contextMessages)
        ? (row.contextMessages as unknown as ChatReportContextMessageDTO[])
        : [],
      reporterUserId: row.reporterUserId,
      reporterUsername: nameById.get(row.reporterUserId) ?? 'بازیکن',
      reportedUserId: row.reportedUserId,
      reportedUsername: nameById.get(row.reportedUserId) ?? 'بازیکن',
      reason: row.reason,
      status: row.status as ChatReportStatus,
      resolvedByAdminId: row.resolvedByAdminId,
      resolutionAction: row.resolutionAction,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  public async listChatReports(
    statusFilter: 'PENDING' | 'ALL' = 'PENDING',
    limit = 100,
  ): Promise<ChatReportDTO[]> {
    const take = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = await this.prisma.chatReport.findMany({
      where: statusFilter === 'PENDING' ? { status: 'PENDING' } : undefined,
      orderBy: [{ createdAt: 'desc' }],
      take,
    });

    const userIds = new Set<string>();
    for (const r of rows) {
      userIds.add(r.reporterUserId);
      userIds.add(r.reportedUserId);
    }

    const users =
      userIds.size > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: [...userIds] } },
            select: { id: true, username: true },
          })
        : [];
    const nameById = new Map(users.map((u) => [u.id, u.username]));

    return rows.map((row) => ({
      id: row.id,
      channel: row.channel as ChatReportChannel,
      roomId: row.roomId,
      messageId: row.messageId,
      messageContent: row.messageContent,
      contextMessages: Array.isArray(row.contextMessages)
        ? (row.contextMessages as unknown as ChatReportContextMessageDTO[])
        : [],
      reporterUserId: row.reporterUserId,
      reporterUsername: nameById.get(row.reporterUserId) ?? 'بازیکن',
      reportedUserId: row.reportedUserId,
      reportedUsername: nameById.get(row.reportedUserId) ?? 'بازیکن',
      reason: row.reason,
      status: row.status as ChatReportStatus,
      resolvedByAdminId: row.resolvedByAdminId,
      resolutionAction: row.resolutionAction,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  public async resolveChatReport(
    adminUserId: string,
    reportId: string,
    payload: AdminResolveReportPayload,
    helpers?: {
      deleteGlobalMessage?: (roomId: string, messageId: string) => void;
      deleteClanMessage?: (messageId: string, clanId?: string) => Promise<void>;
      deleteDmMessage?: (messageId: string) => Promise<void>;
    },
  ): Promise<ChatReportDTO> {
    const report = await this.prisma.chatReport.findUnique({ where: { id: reportId } });
    if (!report) throw new Error('REPORT_NOT_FOUND');

    const now = new Date();
    const action = payload.action;

    if (action === 'delete_message') {
      if (report.channel === 'GLOBAL' && report.roomId) {
        helpers?.deleteGlobalMessage?.(report.roomId, report.messageId);
      } else if (report.channel === 'CLAN') {
        await helpers?.deleteClanMessage?.(report.messageId, report.roomId ?? undefined);
      } else if (report.channel === 'DM') {
        await helpers?.deleteDmMessage?.(report.messageId);
      }
    } else if (action === 'mute') {
      await this.setUserChatMute(adminUserId, report.reportedUserId, {
        durationMinutes: payload.durationMinutes ?? 60,
      });
    } else if (action === 'shadow_mute') {
      await this.shadowMuteUser(adminUserId, report.reportedUserId, payload.durationMinutes ?? 120);
    } else if (action === 'ban') {
      await this.setUserBan(adminUserId, report.reportedUserId, {
        isBanned: true,
        banReason: payload.reason ?? report.reason,
      });
    }

    const nextStatus: ChatReportStatus = action === 'dismiss' ? 'DISMISSED' : 'RESOLVED';
    const updated = await this.prisma.chatReport.update({
      where: { id: reportId },
      data: {
        status: nextStatus,
        resolvedByAdminId: adminUserId,
        resolutionAction: action,
        resolvedAt: now,
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: `CHAT_REPORT_${action.toUpperCase()}`,
      targetId: report.id,
      details: {
        channel: report.channel,
        reportedUserId: report.reportedUserId,
        messageId: report.messageId,
      },
    });

    const users = await this.prisma.user.findMany({
      where: { id: { in: [updated.reporterUserId, updated.reportedUserId] } },
      select: { id: true, username: true },
    });
    const nameById = new Map(users.map((u) => [u.id, u.username]));

    return {
      id: updated.id,
      channel: updated.channel as ChatReportChannel,
      roomId: updated.roomId,
      messageId: updated.messageId,
      messageContent: updated.messageContent,
      contextMessages: Array.isArray(updated.contextMessages)
        ? (updated.contextMessages as unknown as ChatReportContextMessageDTO[])
        : [],
      reporterUserId: updated.reporterUserId,
      reporterUsername: nameById.get(updated.reporterUserId) ?? 'بازیکن',
      reportedUserId: updated.reportedUserId,
      reportedUsername: nameById.get(updated.reportedUserId) ?? 'بازیکن',
      reason: updated.reason,
      status: updated.status as ChatReportStatus,
      resolvedByAdminId: updated.resolvedByAdminId,
      resolutionAction: updated.resolutionAction,
      resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  public async searchClansForAdmin(query?: string, limit = 50): Promise<AdminClanSummaryDTO[]> {
    const q = (query ?? '').trim();
    const take = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = await this.prisma.clan.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { tag: { contains: q, mode: 'insensitive' } },
              { id: q },
            ],
          }
        : undefined,
      include: {
        _count: { select: { members: true } },
      },
      orderBy: [{ totalTrophies: 'desc' }, { createdAt: 'desc' }],
      take,
    });

    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      tag: c.tag,
      badgeId: c.badgeId,
      memberCount: c._count.members,
      maxMembers: c.maxMembers,
      totalTrophies: c.totalTrophies,
    }));
  }

  // ============================================================
  // Phase 2: Player Inspector & Support
  // ============================================================

  public async getUserDetails(
    targetUserId: string,
    getLeaverStatus?: (userId: string) => {
      strikeCount: number;
      locked: boolean;
      remainingSec: number;
      lockoutUntil: number | null;
    },
  ): Promise<AdminPlayerDetailsDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        characters: { orderBy: { level: 'desc' } },
        chests: { orderBy: { slotIndex: 'asc' } },
        cosmetics: { orderBy: { unlockedAt: 'desc' } },
        clanMembership: {
          include: {
            clan: { select: { id: true, name: true, tag: true } },
          },
        },
      },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const recentMatches = await this.prisma.matchLog.findMany({
      where: {
        OR: [{ player1Id: targetUserId }, { player2Id: targetUserId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const leaverStatus = getLeaverStatus?.(targetUserId) ?? {
      strikeCount: 0,
      locked: false,
      remainingSec: 0,
      lockoutUntil: null,
    };

    return {
      user: {
        id: user.id,
        externalId: user.externalId,
        playerTag: user.playerTag,
        username: user.username,
        bio: user.bio ?? null,
        trophies: user.trophies,
        peakTrophies: user.peakTrophies,
        totalMatchesPlayed: user.totalMatchesPlayed,
        highestPveStage: user.highestPveStage,
        gold: user.gold,
        crystals: user.crystals,
        clanId: user.clanMembership?.clan?.id ?? null,
        clanName: user.clanMembership?.clan?.name ?? null,
        clanTag: user.clanMembership?.clan?.tag ?? null,
        clanRole: user.clanMembership?.role ?? null,
        isAdmin: isUserAdmin(user),
        isBanned: user.isBanned,
        banReason: user.banReason ?? null,
        chatMutedUntil: user.chatMutedUntil ? user.chatMutedUntil.toISOString() : null,
        shadowMutedUntil: user.shadowMutedUntil ? user.shadowMutedUntil.toISOString() : null,
        createdAt: user.createdAt.toISOString(),
      },
      characters: user.characters.map((c) => ({
        characterId: c.characterId,
        level: c.level,
        cards: c.cardsCount,
      })),
      chestSlots: user.chests.map((c) => ({
        id: c.id,
        slotIndex: c.slotIndex,
        chestType: c.chestType,
        status: c.status,
        durationSec: c.durationSec,
        unlockStartAt: c.unlockStartAt ? c.unlockStartAt.toISOString() : null,
      })),
      cosmetics: user.cosmetics.map((c) => ({
        cosmeticId: c.cosmeticId,
        category: c.category,
        unlockedAt: c.unlockedAt.toISOString(),
      })),
      recentMatches: recentMatches.map((m) => ({
        id: m.id,
        matchId: m.matchId,
        mode: m.mode,
        player1Id: m.player1Id,
        player2Id: m.player2Id,
        player1Name: m.player1Name,
        player2Name: m.player2Name,
        winnerSide: m.winnerSide,
        turns: m.turns,
        p1TrophyDelta: m.p1TrophyDelta,
        p2TrophyDelta: m.p2TrophyDelta,
        createdAt: m.createdAt.toISOString(),
      })),
      leaverStatus,
    };
  }

  public async grantItemToUser(
    adminUserId: string,
    targetUserId: string,
    payload: AdminGrantItemPayload,
  ): Promise<{ ok: true; kind: string; detail: Record<string, unknown> }> {
    const reason = (payload.reason ?? '').trim();
    if (reason.length < 2) {
      throw new Error('ADMIN_REASON_REQUIRED');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    let detail: Record<string, unknown> = { username: user.username, reason };

    if (payload.kind === 'character_cards') {
      const charId = (payload.characterId ?? '').trim();
      const charDef = CHARACTER_BY_ID.get(charId);
      if (!charDef) {
        throw new Error('INVALID_CHARACTER_ID');
      }
      const amount = Math.floor(Number(payload.amount));
      if (!Number.isFinite(amount) || amount < 1 || amount > 500) {
        throw new Error('INVALID_AMOUNT');
      }
      const existing = await this.prisma.userCharacter.findUnique({
        where: { userId_characterId: { userId: targetUserId, characterId: charId } },
      });
      if (existing) {
        const updated = await this.prisma.userCharacter.update({
          where: { id: existing.id },
          data: { cardsCount: { increment: amount } },
        });
        detail = { ...detail, characterId: charId, amount, unlockedNew: false, cardsAfter: updated.cardsCount };
      } else {
        const startLevel = CHARACTERS_CATALOG.rarities[charDef.rarity].startLevel;
        const created = await this.prisma.userCharacter.create({
          data: { userId: targetUserId, characterId: charId, level: startLevel, cardsCount: amount },
        });
        detail = { ...detail, characterId: charId, amount, unlockedNew: true, level: startLevel, cardsAfter: created.cardsCount };
      }
    } else if (payload.kind === 'cosmetic') {
      const cosmeticId = (payload.cosmeticId ?? '').trim();
      const category = resolveCosmeticCategory(cosmeticId);
      if (!category) {
        throw new Error('INVALID_COSMETIC_ID');
      }
      await this.prisma.userCosmetic.upsert({
        where: { userId_cosmeticId: { userId: targetUserId, cosmeticId } },
        update: {},
        create: { userId: targetUserId, cosmeticId, category },
      });
      detail = { ...detail, cosmeticId, category };
    } else if (payload.kind === 'chest') {
      const chestType = payload.chestType;
      if (!['silver', 'gold', 'epic', 'legendary'].includes(chestType)) {
        throw new Error('INVALID_CHEST_TYPE');
      }
      const existingChests = await this.prisma.userChest.findMany({
        where: { userId: targetUserId },
        select: { slotIndex: true },
      });
      const usedSlots = new Set(existingChests.map((c) => c.slotIndex));
      let freeSlot = -1;
      for (let i = 0; i < MAX_CHEST_SLOTS; i += 1) {
        if (!usedSlots.has(i)) {
          freeSlot = i;
          break;
        }
      }
      if (freeSlot === -1) {
        throw new Error('CHEST_SLOTS_FULL');
      }
      const durationSec =
        CHEST_DURATIONS_SEC[chestType as keyof typeof CHEST_DURATIONS_SEC] ??
        CHEST_DURATIONS_SEC.silver;
      const created = await this.prisma.userChest.create({
        data: {
          userId: targetUserId,
          slotIndex: freeSlot,
          chestType,
          status: 'locked',
          durationSec,
        },
      });
      detail = { ...detail, chestId: created.id, chestType, slotIndex: freeSlot, durationSec };
    } else {
      throw new Error('INVALID_GRANT_KIND');
    }

    await this.recordAuditLog({
      adminUserId,
      action: `ADMIN_GRANT_${payload.kind.toUpperCase()}`,
      targetId: targetUserId,
      details: detail,
    });

    this.options.onProfileSync?.(targetUserId, 'admin_grant');
    return { ok: true, kind: payload.kind, detail };
  }

  public async clearUserBio(adminUserId: string, targetUserId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, bio: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { bio: null },
    });

    await this.recordAuditLog({
      adminUserId,
      action: 'USER_CLEAR_BIO',
      targetId: targetUserId,
      details: { username: user.username, previousBio: user.bio },
    });

    this.options.onProfileSync?.(targetUserId, 'admin_clear_bio');
  }

  public async renameUser(
    adminUserId: string,
    targetUserId: string,
    rawUsername: string,
    rawReason: string,
  ): Promise<{ userId: string; username: string }> {
    const username = sanitizeDisplayText(rawUsername, 24).trim();
    const reason = (rawReason ?? '').trim();
    if (username.length < 2 || username.length > 24) {
      throw new Error('INVALID_USERNAME');
    }
    if (reason.length < 2) {
      throw new Error('ADMIN_REASON_REQUIRED');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const conflict = await this.prisma.user.findFirst({
      where: {
        id: { not: targetUserId },
        username: { equals: username, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (conflict) {
      throw new Error('USERNAME_TAKEN');
    }

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { username },
    });

    await this.recordAuditLog({
      adminUserId,
      action: 'USER_RENAME',
      targetId: targetUserId,
      details: { oldUsername: user.username, newUsername: username, reason },
    });

    this.options.onProfileSync?.(targetUserId, 'admin_rename');
    return { userId: targetUserId, username };
  }

  public async adjustUserTrophies(
    adminUserId: string,
    targetUserId: string,
    rawDelta: number,
    rawReason: string,
  ): Promise<{ userId: string; trophies: number; delta: number }> {
    const delta = Math.trunc(Number(rawDelta));
    const reason = (rawReason ?? '').trim();
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 5000) {
      throw new Error('INVALID_TROPHY_DELTA');
    }
    if (reason.length < 2) {
      throw new Error('ADMIN_REASON_REQUIRED');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        username: true,
        trophies: true,
        peakTrophies: true,
        clanMembership: { select: { clanId: true } },
      },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const nextTrophies = Math.max(0, user.trophies + delta);
    const nextPeak = Math.max(user.peakTrophies, nextTrophies);

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { trophies: nextTrophies, peakTrophies: nextPeak },
    });

    if (user.clanMembership?.clanId) {
      const members = await this.prisma.clanMember.findMany({
        where: { clanId: user.clanMembership.clanId },
        select: { user: { select: { trophies: true } } },
      });
      const totalTrophies = members.reduce((sum, m) => sum + (m.user?.trophies ?? 0), 0);
      await this.prisma.clan.update({
        where: { id: user.clanMembership.clanId },
        data: { totalTrophies },
      });
    }

    await this.recordAuditLog({
      adminUserId,
      action: 'USER_TROPHIES_ADJUST',
      targetId: targetUserId,
      details: {
        username: user.username,
        before: user.trophies,
        after: nextTrophies,
        delta,
        reason,
      },
    });

    this.options.onProfileSync?.(targetUserId, 'admin_trophies');
    return { userId: targetUserId, trophies: nextTrophies, delta };
  }

  public async clearUserLeaverLockout(adminUserId: string, targetUserId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    this.options.onClearLeaverLockout?.(targetUserId);

    await this.recordAuditLog({
      adminUserId,
      action: 'USER_CLEAR_LEAVER_LOCKOUT',
      targetId: targetUserId,
      details: { username: user.username },
    });
  }

  public async warnUser(
    adminUserId: string,
    adminUsername: string,
    targetUserId: string,
    rawMessageFa: string,
  ): Promise<{ messageFa: string; adminUsername: string; createdAt: string }> {
    const messageFa = sanitizeDisplayText(rawMessageFa, 300).trim();
    if (messageFa.length < 2) {
      throw new Error('WARNING_MESSAGE_REQUIRED');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const payload = {
      messageFa,
      adminUsername,
      createdAt: new Date().toISOString(),
    };

    this.options.onUserWarning?.(targetUserId, payload);

    await this.recordAuditLog({
      adminUserId,
      action: 'USER_WARNING_SENT',
      targetId: targetUserId,
      details: { username: user.username, messageFa },
    });

    return payload;
  }

  // ============================================================
  // Phase 2: Clan Moderation
  // ============================================================

  public async listClansDetailedForAdmin(query?: string, limit = 50): Promise<AdminClanDetailsDTO[]> {
    const q = (query ?? '').trim();
    const take = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = await this.prisma.clan.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { tag: { contains: q, mode: 'insensitive' } },
              { id: q },
            ],
          }
        : undefined,
      include: {
        _count: { select: { members: true } },
        members: {
          where: { role: 'LEADER' },
          include: { user: { select: { username: true } } },
          take: 1,
        },
      },
      orderBy: [{ totalTrophies: 'desc' }, { createdAt: 'desc' }],
      take,
    });

    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      tag: c.tag,
      description: c.description,
      badgeId: c.badgeId,
      pinnedMessage: c.pinnedMessage ?? null,
      pinnedByUsername: c.pinnedByUsername ?? null,
      memberCount: c._count.members,
      maxMembers: c.maxMembers,
      totalTrophies: c.totalTrophies,
      leaderUsername: c.members[0]?.user?.username ?? null,
    }));
  }

  public async getClanDetailsForAdmin(clanId: string): Promise<AdminClanDetailsDTO> {
    const c = await this.prisma.clan.findUnique({
      where: { id: clanId },
      include: {
        members: {
          include: {
            user: { select: { id: true, username: true, trophies: true } },
          },
          orderBy: [{ role: 'asc' }, { donationsThisWeek: 'desc' }],
        },
      },
    });
    if (!c) throw new Error('CLAN_NOT_FOUND');

    const leader = c.members.find((m) => m.role === 'LEADER');
    return {
      id: c.id,
      name: c.name,
      tag: c.tag,
      description: c.description,
      badgeId: c.badgeId,
      pinnedMessage: c.pinnedMessage ?? null,
      pinnedByUsername: c.pinnedByUsername ?? null,
      memberCount: c.members.length,
      maxMembers: c.maxMembers,
      totalTrophies: c.totalTrophies,
      leaderUsername: leader?.user?.username ?? null,
      members: c.members.map((m) => ({
        userId: m.userId,
        username: m.user.username,
        role: m.role,
        trophies: m.user.trophies,
        donationsThisWeek: m.donationsThisWeek,
      })),
    };
  }

  public async updateClanByAdmin(
    adminUserId: string,
    clanId: string,
    patch: {
      name?: string;
      tag?: string;
      description?: string;
      pinnedMessage?: string | null;
      reason?: string;
    },
  ): Promise<AdminClanDetailsDTO> {
    const clan = await this.prisma.clan.findUnique({ where: { id: clanId } });
    if (!clan) throw new Error('CLAN_NOT_FOUND');

    const data: {
      name?: string;
      tag?: string;
      description?: string;
      pinnedMessage?: string | null;
      pinnedByUsername?: string | null;
    } = {};

    if (patch.name !== undefined) {
      const cleanName = sanitizeDisplayText(patch.name, CLAN_NAME_MAX_LEN).trim();
      if (cleanName.length < CLAN_NAME_MIN_LEN || cleanName.length > CLAN_NAME_MAX_LEN) {
        throw new Error('INVALID_CLAN_NAME');
      }
      data.name = cleanName;
    }
    if (patch.tag !== undefined) {
      const cleanTag = patch.tag.trim().replace(/^#+/, '').toUpperCase();
      if (!isValidClanTag(cleanTag)) {
        throw new Error('INVALID_CLAN_TAG');
      }
      data.tag = cleanTag;
    }
    if (patch.description !== undefined) {
      data.description = sanitizeDisplayText(patch.description, 240);
    }
    if (patch.pinnedMessage !== undefined) {
      const cleanPin =
        patch.pinnedMessage === null ? null : sanitizeDisplayText(patch.pinnedMessage, 200).trim() || null;
      data.pinnedMessage = cleanPin;
      data.pinnedByUsername = cleanPin ? 'مدیریت' : null;
    }

    try {
      await this.prisma.clan.update({ where: { id: clanId }, data });
    } catch (err: unknown) {
      const prismaErr = err as { code?: string; meta?: { target?: unknown } };
      if (prismaErr?.code === 'P2002') {
        const target = prismaErr.meta?.target;
        const targetText = Array.isArray(target) ? target.join(',') : String(target ?? '');
        if (targetText.includes('tag')) {
          throw new Error('CLAN_TAG_TAKEN');
        }
        throw new Error('CLAN_NAME_TAKEN');
      }
      throw err;
    }

    await this.recordAuditLog({
      adminUserId,
      action: 'CLAN_UPDATE',
      targetId: clanId,
      details: { ...data, reason: patch.reason ?? '' },
    });

    if (patch.pinnedMessage !== undefined) {
      this.options.onClanPinnedUpdated?.(clanId, data.pinnedMessage ?? null, data.pinnedByUsername ?? null);
    }
    this.options.onClanMemberUpdated?.(clanId, 'role');

    return this.getClanDetailsForAdmin(clanId);
  }

  public async transferClanLeaderByAdmin(
    adminUserId: string,
    clanId: string,
    newLeaderUserId: string,
    reason: string,
  ): Promise<AdminClanDetailsDTO> {
    const cleanReason = (reason ?? '').trim();
    if (cleanReason.length < 2) throw new Error('ADMIN_REASON_REQUIRED');

    const members = await this.prisma.clanMember.findMany({ where: { clanId } });
    const targetMember = members.find((m) => m.userId === newLeaderUserId);
    if (!targetMember) throw new Error('CLAN_MEMBER_NOT_FOUND');

    const currentLeader = members.find((m) => m.role === 'LEADER');

    await this.prisma.$transaction(async (tx) => {
      if (currentLeader && currentLeader.userId !== newLeaderUserId) {
        await tx.clanMember.update({
          where: { id: currentLeader.id },
          data: { role: 'CO_LEADER' },
        });
      }
      await tx.clanMember.update({
        where: { id: targetMember.id },
        data: { role: 'LEADER' },
      });
    });

    await this.recordAuditLog({
      adminUserId,
      action: 'CLAN_TRANSFER_LEADER',
      targetId: clanId,
      details: {
        previousLeaderUserId: currentLeader?.userId ?? null,
        newLeaderUserId,
        reason: cleanReason,
      },
    });

    this.options.onClanMemberUpdated?.(clanId, 'role', newLeaderUserId);
    return this.getClanDetailsForAdmin(clanId);
  }

  public async disbandClanByAdmin(
    adminUserId: string,
    clanId: string,
    reason: string,
  ): Promise<{ disbanded: true; memberCount: number }> {
    const cleanReason = (reason ?? '').trim();
    if (cleanReason.length < 2) throw new Error('ADMIN_REASON_REQUIRED');

    const clan = await this.prisma.clan.findUnique({
      where: { id: clanId },
      include: { members: { select: { userId: true } } },
    });
    if (!clan) throw new Error('CLAN_NOT_FOUND');

    const memberUserIds = clan.members.map((m) => m.userId);

    await this.prisma.clan.delete({ where: { id: clanId } });

    await this.recordAuditLog({
      adminUserId,
      action: 'CLAN_DISBAND',
      targetId: clanId,
      details: {
        clanName: clan.name,
        clanTag: clan.tag,
        memberCount: memberUserIds.length,
        reason: cleanReason,
      },
    });

    this.options.onClanDisbanded?.(clanId, memberUserIds);
    return { disbanded: true, memberCount: memberUserIds.length };
  }

  // ============================================================
  // Phase 2: Global Compensation Gifts
  // ============================================================

  public async listGlobalGiftsForAdmin(): Promise<GlobalGiftDTO[]> {
    const rows = await this.prisma.globalGift.findMany({
      include: { _count: { select: { claims: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((g) => ({
      id: g.id,
      title: g.title,
      message: g.message,
      gold: g.gold,
      crystals: g.crystals,
      targetScope: g.targetScope as GlobalGiftTargetScope,
      createdByAdminId: g.createdByAdminId,
      expiresAt: g.expiresAt.toISOString(),
      createdAt: g.createdAt.toISOString(),
      claimCount: g._count.claims,
    }));
  }

  public async createGlobalGift(
    adminUserId: string,
    payload: CreateGlobalGiftPayload,
  ): Promise<GlobalGiftDTO> {
    const title = sanitizeDisplayText(payload.title ?? '', 80).trim();
    const message = sanitizeDisplayText(payload.message ?? '', 300).trim();
    const gold = Math.max(0, Math.min(100_000, Math.floor(Number(payload.gold ?? 0))));
    const crystals = Math.max(0, Math.min(10_000, Math.floor(Number(payload.crystals ?? 0))));
    const scope: GlobalGiftTargetScope =
      payload.targetScope === 'ACTIVE_24H' || payload.targetScope === 'ACTIVE_7D'
        ? payload.targetScope
        : 'ALL';
    const expiresInHours = Math.max(1, Math.min(24 * 30, Number(payload.expiresInHours ?? 24)));

    if (title.length < 2) throw new Error('GIFT_TITLE_REQUIRED');
    if (gold === 0 && crystals === 0) throw new Error('GIFT_REWARD_REQUIRED');

    const expiresAt = new Date(Date.now() + expiresInHours * 3_600_000);

    const created = await this.prisma.globalGift.create({
      data: {
        title,
        message: message || 'هدیه ویژه از طرف تیم مدیریت',
        gold,
        crystals,
        targetScope: scope,
        createdByAdminId: adminUserId,
        expiresAt,
      },
    });

    await this.recordAuditLog({
      adminUserId,
      action: 'GLOBAL_GIFT_CREATE',
      targetId: created.id,
      details: { title, gold, crystals, targetScope: scope, expiresInHours },
    });

    this.options.onGiftAvailable?.({
      giftId: created.id,
      title: created.title,
      gold: created.gold,
      crystals: created.crystals,
    });

    return {
      id: created.id,
      title: created.title,
      message: created.message,
      gold: created.gold,
      crystals: created.crystals,
      targetScope: created.targetScope as GlobalGiftTargetScope,
      createdByAdminId: created.createdByAdminId,
      expiresAt: created.expiresAt.toISOString(),
      createdAt: created.createdAt.toISOString(),
      claimCount: 0,
    };
  }

  public async deleteGlobalGift(adminUserId: string, giftId: string): Promise<void> {
    const existing = await this.prisma.globalGift.findUnique({ where: { id: giftId } });
    if (!existing) throw new Error('GIFT_NOT_FOUND');

    await this.prisma.globalGift.delete({ where: { id: giftId } });

    await this.recordAuditLog({
      adminUserId,
      action: 'GLOBAL_GIFT_DELETE',
      targetId: giftId,
      details: { title: existing.title },
    });
  }

  public async getPendingGiftsForUser(userId: string): Promise<GlobalGiftDTO[]> {
    const now = new Date();
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, updatedAt: true },
    });
    if (!user) return [];

    const activeGifts = await this.prisma.globalGift.findMany({
      where: {
        expiresAt: { gt: now },
        claims: {
          none: { userId },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const userAgeMs = now.getTime() - user.updatedAt.getTime();
    return activeGifts
      .filter((g) => {
        if (g.targetScope === 'ACTIVE_24H') return userAgeMs <= 24 * 3_600_000;
        if (g.targetScope === 'ACTIVE_7D') return userAgeMs <= 7 * 24 * 3_600_000;
        return true;
      })
      .map((g) => ({
        id: g.id,
        title: g.title,
        message: g.message,
        gold: g.gold,
        crystals: g.crystals,
        targetScope: g.targetScope as GlobalGiftTargetScope,
        createdByAdminId: g.createdByAdminId,
        expiresAt: g.expiresAt.toISOString(),
        createdAt: g.createdAt.toISOString(),
      }));
  }

  public async claimGlobalGift(
    userId: string,
    giftId: string,
  ): Promise<{ giftId: string; gold: number; crystals: number; newGold: number; newCrystals: number }> {
    const now = new Date();
    const gift = await this.prisma.globalGift.findUnique({ where: { id: giftId } });
    if (!gift) throw new Error('GIFT_NOT_FOUND');
    if (gift.expiresAt.getTime() <= now.getTime()) throw new Error('GIFT_EXPIRED');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, externalId: true, gold: true, crystals: true, updatedAt: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const userAgeMs = user.updatedAt ? now.getTime() - user.updatedAt.getTime() : 0;
    if (gift.targetScope === 'ACTIVE_24H' && userAgeMs > 24 * 3_600_000) {
      throw new Error('GIFT_NOT_ELIGIBLE');
    }
    if (gift.targetScope === 'ACTIVE_7D' && userAgeMs > 7 * 24 * 3_600_000) {
      throw new Error('GIFT_NOT_ELIGIBLE');
    }

    let claimId: string | undefined;
    try {
      const claim = await this.prisma.userGiftClaim.create({
        data: { giftId, userId, claimedAt: now },
      });
      claimId = claim?.id;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2002') {
        throw new Error('GIFT_ALREADY_CLAIMED');
      }
      throw err;
    }

    let newGold = user.gold;
    let newCrystals = user.crystals;
    let creditedAny = false;
    try {
      if (gift.gold > 0) {
        const res = await this.wallet.credit({
          externalUserId: user.externalId,
          currency: 'gold',
          amount: gift.gold,
          idempotencyKey: `global_gift_${gift.id}_${user.id}:gold`,
          reason: `global_gift_${gift.id}`,
          metadata: { giftId: gift.id, title: gift.title },
        });
        newGold = res.balanceAfter;
        creditedAny = true;
      }
      if (gift.crystals > 0) {
        const res = await this.wallet.credit({
          externalUserId: user.externalId,
          currency: 'crystals',
          amount: gift.crystals,
          idempotencyKey: `global_gift_${gift.id}_${user.id}:crystals`,
          reason: `global_gift_${gift.id}`,
          metadata: { giftId: gift.id, title: gift.title },
        });
        newCrystals = res.balanceAfter;
        creditedAny = true;
      }
    } catch (err) {
      if (!creditedAny && claimId) {
        await this.prisma.userGiftClaim.delete({ where: { id: claimId } }).catch(() => {});
      }
      throw err;
    }

    this.options.onProfileSync?.(userId, 'gift_claimed');
    return {
      giftId: gift.id,
      gold: gift.gold,
      crystals: gift.crystals,
      newGold,
      newCrystals,
    };
  }

  // ============================================================
  // Phase 2: Graceful Maintenance Countdown
  // ============================================================

  public async scheduleMaintenance(
    adminUserId: string,
    delayMinutes: number | null,
    message?: string,
  ): Promise<{ scheduledAt: string | null; messageFa: string }> {
    const current = await this.getSystemConfig();
    const nextMessage =
      typeof message === 'string' && message.trim().length > 0
        ? message.trim().slice(0, 300)
        : current.maintenanceMessage;

    if (this.maintenanceTimer) {
      clearTimeout(this.maintenanceTimer);
      this.maintenanceTimer = null;
    }

    if (delayMinutes === null || delayMinutes <= 0) {
      await this.prisma.systemConfig.upsert({
        where: { id: SYSTEM_CONFIG_ID },
        update: { maintenanceScheduledAt: null, maintenanceMessage: nextMessage },
        create: { ...DEFAULT_SYSTEM_CONFIG, maintenanceScheduledAt: null, maintenanceMessage: nextMessage },
      });
      this.invalidateConfigCache();
      await this.recordAuditLog({
        adminUserId,
        action: 'MAINTENANCE_SCHEDULE_CANCEL',
        targetId: SYSTEM_CONFIG_ID,
        details: {},
      });
      this.options.onMaintenanceCountdown?.(null, nextMessage);
      return { scheduledAt: null, messageFa: nextMessage };
    }

    const clampedMinutes = Math.min(120, Math.max(1, Math.floor(delayMinutes)));
    const targetDate = new Date(Date.now() + clampedMinutes * 60_000);

    await this.prisma.systemConfig.upsert({
      where: { id: SYSTEM_CONFIG_ID },
      update: { maintenanceScheduledAt: targetDate, maintenanceMessage: nextMessage },
      create: { ...DEFAULT_SYSTEM_CONFIG, maintenanceScheduledAt: targetDate, maintenanceMessage: nextMessage },
    });
    this.invalidateConfigCache();

    this.armMaintenanceTimer(targetDate, nextMessage);

    await this.recordAuditLog({
      adminUserId,
      action: 'MAINTENANCE_SCHEDULE_SET',
      targetId: SYSTEM_CONFIG_ID,
      details: { delayMinutes: clampedMinutes, scheduledAt: targetDate.toISOString(), message: nextMessage },
    });

    this.options.onMaintenanceCountdown?.(targetDate.toISOString(), nextMessage);
    return { scheduledAt: targetDate.toISOString(), messageFa: nextMessage };
  }

  public async restoreScheduledMaintenanceOnStartup(): Promise<void> {
    const config = await this.getSystemConfig();
    if (!config.maintenanceScheduledAt) return;
    const targetDate = new Date(config.maintenanceScheduledAt);
    const delayMs = targetDate.getTime() - Date.now();
    if (delayMs <= 0) {
      await this.prisma.systemConfig.update({
        where: { id: SYSTEM_CONFIG_ID },
        data: { maintenanceMode: true, maintenanceScheduledAt: null },
      });
      this.invalidateConfigCache();
      this.options.onMaintenanceCountdown?.(null, config.maintenanceMessage);
      return;
    }
    this.armMaintenanceTimer(targetDate, config.maintenanceMessage);
  }

  private armMaintenanceTimer(targetDate: Date, messageFa: string): void {
    if (this.maintenanceTimer) {
      clearTimeout(this.maintenanceTimer);
      this.maintenanceTimer = null;
    }
    const delayMs = Math.max(0, targetDate.getTime() - Date.now());
    this.maintenanceTimer = setTimeout(() => {
      this.maintenanceTimer = null;
      void this.prisma.systemConfig
        .update({
          where: { id: SYSTEM_CONFIG_ID },
          data: { maintenanceMode: true, maintenanceScheduledAt: null },
        })
        .then(() => {
          this.invalidateConfigCache();
          this.options.onMaintenanceCountdown?.(null, messageFa);
        })
        .catch((err) => {
          console.error('[AdminService] Failed to activate scheduled maintenance:', err);
        });
    }, delayMs);
    this.maintenanceTimer.unref?.();
  }

  public disposeTimers(): void {
    if (this.maintenanceTimer) {
      clearTimeout(this.maintenanceTimer);
      this.maintenanceTimer = null;
    }
  }

  // ============================================================
  // Phase 2: Server Health & Growth Metrics
  // ============================================================

  public async getHealthSnapshot(runtime: {
    socketConnections: number;
    activeMatches: number;
    redisStatus: 'connected' | 'disabled' | 'disconnected';
  }): Promise<AdminHealthDTO> {
    const mem = process.memoryUsage();
    const toMb = (bytes: number) => Math.round((bytes / 1024 / 1024) * 10) / 10;

    const pingStart = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // ignore if mocked
    }
    const dbLatencyMs = Math.max(0, Date.now() - pingStart);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const last24h = new Date(now.getTime() - 24 * 3_600_000);

    const [newUsersToday, activeUsers24h, matchesLast24h, totalDmMessages] = await Promise.all([
      this.prisma.user.count({ where: { createdAt: { gte: startOfToday } } }),
      this.prisma.user.count({ where: { updatedAt: { gte: last24h } } }),
      this.prisma.matchLog.count({ where: { createdAt: { gte: last24h } } }),
      this.prisma.directMessage.count(),
    ]);

    return {
      memoryMb: {
        rss: toMb(mem.rss),
        heapUsed: toMb(mem.heapUsed),
        heapTotal: toMb(mem.heapTotal),
      },
      uptimeSec: Math.floor(process.uptime()),
      socketConnections: runtime.socketConnections,
      activeMatches: runtime.activeMatches,
      redisStatus: runtime.redisStatus,
      dbLatencyMs,
      growth: {
        newUsersToday,
        activeUsers24h,
        matchesLast24h,
        totalDmMessages,
      },
    };
  }
}
