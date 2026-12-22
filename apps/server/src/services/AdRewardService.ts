import type {
  AdPlacement,
  AdStatusDTO,
  AdWatchTokenDTO,
  RewardedAdsConfig,
  UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IAdProvider } from '../adapters/ads/IAdProvider.js';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from './EconomyService.js';

export const REWARDED_ADS_CONFIG_KEY = 'rewarded_ads';

export const DEFAULT_REWARDED_ADS_CONFIG: RewardedAdsConfig = {
  enabled: true,
  dailyLimit: 3,
  cooldownSec: 600,
  chestTimeReduceSec: 3600, // 1 hour
  freeGoldReward: 80,
};

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function normalizeAdsConfig(raw: unknown): RewardedAdsConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<RewardedAdsConfig>;
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_REWARDED_ADS_CONFIG.enabled,
    dailyLimit:
      typeof src.dailyLimit === 'number' && Number.isFinite(src.dailyLimit) && src.dailyLimit >= 0
        ? Math.floor(src.dailyLimit)
        : DEFAULT_REWARDED_ADS_CONFIG.dailyLimit,
    cooldownSec:
      typeof src.cooldownSec === 'number' && Number.isFinite(src.cooldownSec) && src.cooldownSec >= 0
        ? Math.floor(src.cooldownSec)
        : DEFAULT_REWARDED_ADS_CONFIG.cooldownSec,
    chestTimeReduceSec:
      typeof src.chestTimeReduceSec === 'number' &&
      Number.isFinite(src.chestTimeReduceSec) &&
      src.chestTimeReduceSec > 0
        ? Math.floor(src.chestTimeReduceSec)
        : DEFAULT_REWARDED_ADS_CONFIG.chestTimeReduceSec,
    freeGoldReward:
      typeof src.freeGoldReward === 'number' &&
      Number.isFinite(src.freeGoldReward) &&
      src.freeGoldReward > 0
        ? Math.floor(src.freeGoldReward)
        : DEFAULT_REWARDED_ADS_CONFIG.freeGoldReward,
  };
}

const MAX_CONSUMED_TOKENS_CACHE = 5000;

export class AdRewardService {
  private readonly prisma: PrismaClient;
  private readonly adProvider: IAdProvider;
  private readonly wallet: IWalletProvider;
  private readonly economyService: EconomyService;
  private readonly activeTokenByUser = new Map<string, string>();
  private readonly inFlightTokens = new Set<string>();
  private readonly consumedTokens = new Set<string>();

  constructor(
    prisma: PrismaClient,
    adProvider: IAdProvider,
    wallet: IWalletProvider,
    economyService: EconomyService,
  ) {
    this.prisma = prisma;
    this.adProvider = adProvider;
    this.wallet = wallet;
    this.economyService = economyService;
  }

  public async getConfig(): Promise<RewardedAdsConfig> {
    const row = await this.prisma.systemConfig.findUnique({
      where: { id: 'default' },
    });
    if (!row) {
      return { ...DEFAULT_REWARDED_ADS_CONFIG };
    }
    return normalizeAdsConfig({
      enabled: row.adsEnabled,
      dailyLimit: row.adDailyCap,
      cooldownSec: row.adCooldownSec,
      freeGoldReward: row.adGoldReward,
      chestTimeReduceSec: DEFAULT_REWARDED_ADS_CONFIG.chestTimeReduceSec,
    });
  }

  public async updateConfig(patch: Partial<RewardedAdsConfig>): Promise<RewardedAdsConfig> {
    const current = await this.getConfig();
    const next = normalizeAdsConfig({ ...current, ...patch });
    await this.prisma.systemConfig.upsert({
      where: { id: 'default' },
      update: {
        adsEnabled: next.enabled,
        adDailyCap: next.dailyLimit,
        adCooldownSec: next.cooldownSec,
        adGoldReward: next.freeGoldReward,
      },
      create: {
        id: 'default',
        adsEnabled: next.enabled,
        adDailyCap: next.dailyLimit,
        adCooldownSec: next.cooldownSec,
        adGoldReward: next.freeGoldReward,
      },
    });
    return next;
  }

  public async getAdStatus(userId: string, now = new Date()): Promise<AdStatusDTO> {
    const [config, user] = await Promise.all([
      this.getConfig(),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { adViewsToday: true, adLastResetDate: true, lastAdWatchedAt: true },
      }),
    ]);
    if (!user) throw new Error('USER_NOT_FOUND');

    const dateKey = getUtcDateKey(now);
    const viewsToday = user.adLastResetDate === dateKey ? user.adViewsToday : 0;
    const remainingToday = Math.max(0, config.dailyLimit - viewsToday);

    let cooldownRemainingSec = 0;
    if (user.lastAdWatchedAt && config.cooldownSec > 0) {
      const elapsedSec = Math.floor((now.getTime() - user.lastAdWatchedAt.getTime()) / 1000);
      cooldownRemainingSec = Math.max(0, config.cooldownSec - elapsedSec);
    }

    return {
      enabled: config.enabled,
      dailyLimit: config.dailyLimit,
      viewsToday,
      remainingToday,
      cooldownSec: config.cooldownSec,
      cooldownRemainingSec,
      canWatch: config.enabled && remainingToday > 0 && cooldownRemainingSec === 0,
      chestTimeReduceSec: config.chestTimeReduceSec,
      freeGoldReward: config.freeGoldReward,
    };
  }

  public async startAd(
    userId: string,
    placement: AdPlacement,
    chestSlotIndex?: number,
    now = new Date(),
  ): Promise<AdWatchTokenDTO> {
    if (placement !== 'free_gold' && placement !== 'reduce_chest_time') {
      throw new Error('INVALID_AD_PLACEMENT');
    }

    const status = await this.getAdStatus(userId, now);
    if (!status.enabled) throw new Error('ADS_DISABLED');
    if (status.remainingToday <= 0) throw new Error('AD_DAILY_LIMIT_REACHED');
    if (status.cooldownRemainingSec > 0) throw new Error('AD_COOLDOWN_ACTIVE');

    if (placement === 'reduce_chest_time') {
      if (typeof chestSlotIndex !== 'number' || !Number.isInteger(chestSlotIndex)) {
        throw new Error('INVALID_CHEST_SLOT');
      }
      const chest = await this.prisma.userChest.findUnique({
        where: { userId_slotIndex: { userId, slotIndex: chestSlotIndex } },
      });
      if (!chest || chest.status !== 'unlocking' || !chest.unlockStartAt) {
        throw new Error('CHEST_NOT_UNLOCKING');
      }
    }

    const watch = await this.adProvider.startWatchSession({
      userId,
      placement,
      chestSlotIndex,
    });
    // حداکثر ۱ توکن تبلیغ فعال هم‌زمان برای هر کاربر: توکن قبلی باطل می‌شود
    const prevToken = this.activeTokenByUser.get(userId);
    if (prevToken && prevToken !== watch.token) {
      this.rememberConsumedToken(prevToken);
    }
    this.activeTokenByUser.set(userId, watch.token);
    return watch;
  }

  private rememberConsumedToken(token: string): void {
    this.consumedTokens.add(token);
    if (this.consumedTokens.size > MAX_CONSUMED_TOKENS_CACHE) {
      const oldest = this.consumedTokens.values().next().value;
      if (oldest !== undefined) {
        this.consumedTokens.delete(oldest);
      }
    }
  }

  public async completeAd(
    userId: string,
    token: string,
    now = new Date(),
  ): Promise<{
    placement: AdPlacement;
    goldEarned: number;
    timeReducedSec: number;
    adStatus: AdStatusDTO;
    profile: UserProfileDTO;
  }> {
    const normalizedToken = (token ?? '').trim();
    if (!normalizedToken) {
      throw new Error('AD_TOKEN_INVALID');
    }

    // قفل/مصرف سنکرون توکن قبل از اولین await برای بستن کامل Race Condition
    if (this.inFlightTokens.has(normalizedToken) || this.consumedTokens.has(normalizedToken)) {
      throw new Error('AD_TOKEN_ALREADY_USED');
    }

    const activeToken = this.activeTokenByUser.get(userId);
    if (activeToken && activeToken !== normalizedToken) {
      throw new Error('AD_TOKEN_INVALID');
    }

    this.inFlightTokens.add(normalizedToken);
    if (activeToken === normalizedToken) {
      this.activeTokenByUser.delete(userId);
    }

    let releaseLock = false;
    try {
      const config = await this.getConfig();
      if (!config.enabled) {
        releaseLock = true;
        throw new Error('ADS_DISABLED');
      }

      const verified = await this.adProvider.verifyAndConsumeToken(normalizedToken, userId);
      if (!verified.valid || !verified.placement) {
        if (verified.error === 'AD_NOT_FINISHED') {
          releaseLock = true;
        } else {
          this.rememberConsumedToken(normalizedToken);
        }
        throw new Error(verified.error ?? 'AD_TOKEN_INVALID');
      }

      // بررسی و افزایش اتمیک سهمیه روزانه و کول‌داون داخل تراکنش
      const dateKey = getUtcDateKey(now);
      const cooldownCutoff =
        config.cooldownSec > 0
          ? new Date(now.getTime() - config.cooldownSec * 1000)
          : null;
      const cooldownClause = cooldownCutoff
        ? [{ lastAdWatchedAt: null }, { lastAdWatchedAt: { lte: cooldownCutoff } }]
        : undefined;

      const txResult = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            externalId: true,
            adViewsToday: true,
            adLastResetDate: true,
            lastAdWatchedAt: true,
          },
        });
        if (!user) throw new Error('USER_NOT_FOUND');

        if (config.dailyLimit <= 0) {
          throw new Error('AD_DAILY_LIMIT_REACHED');
        }

        const isNewDay = user.adLastResetDate !== dateKey;
        const effectiveViews = isNewDay ? 0 : user.adViewsToday;
        if (effectiveViews >= config.dailyLimit) {
          throw new Error('AD_DAILY_LIMIT_REACHED');
        }
        if (
          cooldownCutoff &&
          user.lastAdWatchedAt &&
          user.lastAdWatchedAt.getTime() > cooldownCutoff.getTime()
        ) {
          throw new Error('AD_COOLDOWN_ACTIVE');
        }

        // برای reduce_chest_time: اعتبارسنجی صندوقچه پیش از مصرف سهمیه و کول‌داون کاربر
        let chestToReduce: { id: string; unlockStartAt: Date; durationSec: number } | null = null;
        if (verified.placement === 'reduce_chest_time') {
          const slotIndex = verified.chestSlotIndex;
          if (typeof slotIndex !== 'number') throw new Error('INVALID_CHEST_SLOT');
          const chest = await tx.userChest.findUnique({
            where: { userId_slotIndex: { userId, slotIndex } },
          });
          if (!chest || chest.status !== 'unlocking' || !chest.unlockStartAt) {
            throw new Error('CHEST_NOT_UNLOCKING');
          }
          chestToReduce = {
            id: chest.id,
            unlockStartAt: chest.unlockStartAt,
            durationSec: chest.durationSec,
          };
        }

        const claim = await tx.user.updateMany({
          where: isNewDay
            ? {
                id: userId,
                OR: [{ adLastResetDate: null }, { adLastResetDate: { not: dateKey } }],
                ...(cooldownClause ? { AND: [{ OR: cooldownClause }] } : {}),
              }
            : {
                id: userId,
                adLastResetDate: dateKey,
                adViewsToday: { lt: config.dailyLimit },
                ...(cooldownClause ? { AND: [{ OR: cooldownClause }] } : {}),
              },
          data: {
            adViewsToday: isNewDay ? 1 : { increment: 1 },
            adLastResetDate: dateKey,
            lastAdWatchedAt: now,
          },
        });

        if (claim.count !== 1) {
          const fresh = await tx.user.findUnique({
            where: { id: userId },
            select: { adViewsToday: true, adLastResetDate: true, lastAdWatchedAt: true },
          });
          const freshViews = fresh?.adLastResetDate === dateKey ? fresh.adViewsToday : 0;
          if (freshViews >= config.dailyLimit) {
            throw new Error('AD_DAILY_LIMIT_REACHED');
          }
          throw new Error('AD_COOLDOWN_ACTIVE');
        }

        let reducedSec = 0;
        if (chestToReduce) {
          reducedSec = config.chestTimeReduceSec;
          const newStartAt = new Date(chestToReduce.unlockStartAt.getTime() - reducedSec * 1000);
          const elapsedSec = Math.floor((now.getTime() - newStartAt.getTime()) / 1000);
          await tx.userChest.update({
            where: { id: chestToReduce.id },
            data: {
              unlockStartAt: newStartAt,
              status: elapsedSec >= chestToReduce.durationSec ? 'ready' : 'unlocking',
            },
          });
        }

        return { user, timeReducedSec: reducedSec };
      });

      this.rememberConsumedToken(normalizedToken);

      let goldEarned = 0;
      const timeReducedSec = txResult.timeReducedSec;

      if (verified.placement === 'free_gold') {
        goldEarned = config.freeGoldReward;
        await this.wallet.credit({
          externalUserId: txResult.user.externalId,
          currency: 'gold',
          amount: goldEarned,
          idempotencyKey: `ad_gold_${userId}_${randomUUID().slice(0, 8)}`,
          reason: 'rewarded_ad_free_gold',
        });
      }

      const [adStatus, profile] = await Promise.all([
        this.getAdStatus(userId, now),
        this.economyService.getUserProfile(userId),
      ]);

      return {
        placement: verified.placement,
        goldEarned,
        timeReducedSec,
        adStatus,
        profile,
      };
    } finally {
      this.inFlightTokens.delete(normalizedToken);
      if (releaseLock && !this.activeTokenByUser.has(userId)) {
        this.activeTokenByUser.set(userId, normalizedToken);
      }
    }
  }
}
