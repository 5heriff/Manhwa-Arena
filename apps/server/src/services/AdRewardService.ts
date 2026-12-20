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
  dailyLimit: 5,
  cooldownSec: 60,
  chestTimeReduceSec: 3600, // 1 hour
  freeGoldReward: 120,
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

export class AdRewardService {
  private readonly prisma: PrismaClient;
  private readonly adProvider: IAdProvider;
  private readonly wallet: IWalletProvider;
  private readonly economyService: EconomyService;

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
      where: { key: REWARDED_ADS_CONFIG_KEY },
    });
    if (!row) {
      return { ...DEFAULT_REWARDED_ADS_CONFIG };
    }
    return normalizeAdsConfig(row.value);
  }

  public async updateConfig(patch: Partial<RewardedAdsConfig>): Promise<RewardedAdsConfig> {
    const current = await this.getConfig();
    const next = normalizeAdsConfig({ ...current, ...patch });
    await this.prisma.systemConfig.upsert({
      where: { key: REWARDED_ADS_CONFIG_KEY },
      update: { value: next as unknown as object },
      create: { key: REWARDED_ADS_CONFIG_KEY, value: next as unknown as object },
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

    return this.adProvider.startWatchSession({
      userId,
      placement,
      chestSlotIndex,
    });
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
    const config = await this.getConfig();
    if (!config.enabled) throw new Error('ADS_DISABLED');

    const verified = await this.adProvider.verifyAndConsumeToken(token, userId);
    if (!verified.valid || !verified.placement) {
      throw new Error(verified.error ?? 'AD_TOKEN_INVALID');
    }

    const status = await this.getAdStatus(userId, now);
    if (status.remainingToday <= 0) throw new Error('AD_DAILY_LIMIT_REACHED');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    let goldEarned = 0;
    let timeReducedSec = 0;

    if (verified.placement === 'free_gold') {
      goldEarned = config.freeGoldReward;
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: goldEarned,
        idempotencyKey: `ad_gold_${userId}_${randomUUID().slice(0, 8)}`,
        reason: 'rewarded_ad_free_gold',
      });
    } else if (verified.placement === 'reduce_chest_time') {
      const slotIndex = verified.chestSlotIndex;
      if (typeof slotIndex !== 'number') throw new Error('INVALID_CHEST_SLOT');
      const chest = await this.prisma.userChest.findUnique({
        where: { userId_slotIndex: { userId, slotIndex } },
      });
      if (!chest || chest.status !== 'unlocking' || !chest.unlockStartAt) {
        throw new Error('CHEST_NOT_UNLOCKING');
      }

      timeReducedSec = config.chestTimeReduceSec;
      const newStartAt = new Date(chest.unlockStartAt.getTime() - timeReducedSec * 1000);
      const elapsedSec = Math.floor((now.getTime() - newStartAt.getTime()) / 1000);
      await this.prisma.userChest.update({
        where: { id: chest.id },
        data: {
          unlockStartAt: newStartAt,
          status: elapsedSec >= chest.durationSec ? 'ready' : 'unlocking',
        },
      });
    }

    const dateKey = getUtcDateKey(now);
    const nextViews = user.adLastResetDate === dateKey ? user.adViewsToday + 1 : 1;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        adViewsToday: nextViews,
        adLastResetDate: dateKey,
        lastAdWatchedAt: now,
      },
    });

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
  }
}
