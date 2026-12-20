import {
  CHARACTERS,
  SEASON_PASS_CATALOG,
  type ChestRewardDTO,
  type RarityId,
  type SeasonPassClaimResultDTO,
  type SeasonPassProgressDTO,
  type SeasonPassRewardStatus,
  type SeasonPassTierDTO,
  type SeasonPassTrack,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from './EconomyService.js';

export function parseTierList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 1) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function buildSeasonPassProgressDTO(params: {
  xp: number;
  isPremium: boolean;
  claimedFreeRaw: unknown;
  claimedPremiumRaw: unknown;
}): SeasonPassProgressDTO {
  const catalog = SEASON_PASS_CATALOG;
  const maxXp = catalog.maxTier * catalog.xpPerTier;
  const safeXp = Math.max(0, Math.floor(params.xp));
  const currentTier = Math.min(catalog.maxTier, Math.floor(safeXp / catalog.xpPerTier));
  const xpIntoCurrentTier =
    currentTier >= catalog.maxTier ? catalog.xpPerTier : safeXp % catalog.xpPerTier;

  const claimedFreeTiers = parseTierList(params.claimedFreeRaw);
  const claimedPremiumTiers = parseTierList(params.claimedPremiumRaw);
  const claimedFreeSet = new Set(claimedFreeTiers);
  const claimedPremiumSet = new Set(claimedPremiumTiers);

  let claimableCount = 0;
  const tiers: SeasonPassTierDTO[] = catalog.tiers.map((t) => {
    const requiredXp = t.tier * catalog.xpPerTier;
    const unlocked = safeXp >= requiredXp;

    let freeStatus: SeasonPassRewardStatus = 'locked';
    if (claimedFreeSet.has(t.tier)) {
      freeStatus = 'claimed';
    } else if (unlocked) {
      freeStatus = 'claimable';
      claimableCount += 1;
    }

    let premiumStatus: SeasonPassRewardStatus = 'locked';
    if (claimedPremiumSet.has(t.tier)) {
      premiumStatus = 'claimed';
    } else if (unlocked && params.isPremium) {
      premiumStatus = 'claimable';
      claimableCount += 1;
    }

    return {
      tier: t.tier,
      requiredXp,
      unlocked,
      free: t.free,
      freeStatus,
      premium: t.premium,
      premiumStatus,
    };
  });

  return {
    seasonId: catalog.seasonId,
    seasonNameFa: catalog.seasonNameFa,
    xp: safeXp,
    xpPerTier: catalog.xpPerTier,
    maxTier: catalog.maxTier,
    maxXp,
    currentTier,
    xpIntoCurrentTier,
    isPremium: params.isPremium,
    premiumCostCrystals: catalog.premiumCostCrystals,
    claimedFreeTiers,
    claimedPremiumTiers,
    tiers,
    claimableCount,
  };
}

export class BattlePassService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly economyService: EconomyService;

  constructor(prisma: PrismaClient, wallet: IWalletProvider, economyService: EconomyService) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.economyService = economyService;
  }

  public get seasonId(): string {
    return SEASON_PASS_CATALOG.seasonId;
  }

  private async ensureRow(userId: string) {
    return this.prisma.seasonPassProgress.upsert({
      where: {
        userId_seasonId: { userId, seasonId: this.seasonId },
      },
      update: {},
      create: {
        userId,
        seasonId: this.seasonId,
        xp: 0,
        isPremium: false,
        claimedFreeTiers: [],
        claimedPremiumTiers: [],
      },
    });
  }

  public async getProgress(userId: string): Promise<SeasonPassProgressDTO> {
    const row = await this.ensureRow(userId);
    return buildSeasonPassProgressDTO({
      xp: row.xp,
      isPremium: row.isPremium,
      claimedFreeRaw: row.claimedFreeTiers,
      claimedPremiumRaw: row.claimedPremiumTiers,
    });
  }

  public async addXp(userId: string, amount: number): Promise<SeasonPassProgressDTO> {
    const safeAmount = Math.max(0, Math.floor(amount));
    const maxXp = SEASON_PASS_CATALOG.maxTier * SEASON_PASS_CATALOG.xpPerTier;
    const row = await this.ensureRow(userId);
    if (safeAmount === 0) {
      return buildSeasonPassProgressDTO({
        xp: row.xp,
        isPremium: row.isPremium,
        claimedFreeRaw: row.claimedFreeTiers,
        claimedPremiumRaw: row.claimedPremiumTiers,
      });
    }

    const nextXp = Math.min(maxXp, row.xp + safeAmount);
    const updated = await this.prisma.seasonPassProgress.update({
      where: { id: row.id },
      data: { xp: nextXp },
    });

    return buildSeasonPassProgressDTO({
      xp: updated.xp,
      isPremium: updated.isPremium,
      claimedFreeRaw: updated.claimedFreeTiers,
      claimedPremiumRaw: updated.claimedPremiumTiers,
    });
  }

  public async purchasePremium(
    userId: string,
    idempotencyKey?: string,
  ): Promise<{ progress: SeasonPassProgressDTO; profile: UserProfileDTO; replayed: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const row = await this.ensureRow(userId);
    if (row.isPremium) {
      const profile = await this.economyService.getUserProfile(userId);
      return {
        progress: buildSeasonPassProgressDTO({
          xp: row.xp,
          isPremium: true,
          claimedFreeRaw: row.claimedFreeTiers,
          claimedPremiumRaw: row.claimedPremiumTiers,
        }),
        profile,
        replayed: true,
      };
    }

    const cost = SEASON_PASS_CATALOG.premiumCostCrystals;
    const key = idempotencyKey ?? `bp_premium_${userId}_${this.seasonId}_${randomUUID().slice(0, 6)}`;
    const debitRes = await this.wallet.debit({
      externalUserId: user.externalId,
      currency: 'crystals',
      amount: cost,
      idempotencyKey: key,
      reason: `battle_pass_premium_${this.seasonId}`,
      metadata: { seasonId: this.seasonId },
    });

    const updated = await this.prisma.seasonPassProgress.update({
      where: { id: row.id },
      data: { isPremium: true },
    });

    const profile = await this.economyService.getUserProfile(userId);
    return {
      progress: buildSeasonPassProgressDTO({
        xp: updated.xp,
        isPremium: updated.isPremium,
        claimedFreeRaw: updated.claimedFreeTiers,
        claimedPremiumRaw: updated.claimedPremiumTiers,
      }),
      profile,
      replayed: debitRes.replayed,
    };
  }

  public async claimTierReward(
    userId: string,
    tier: number,
    track: SeasonPassTrack,
    idempotencyKey?: string,
  ): Promise<{ result: SeasonPassClaimResultDTO; profile: UserProfileDTO }> {
    const tierDef = SEASON_PASS_CATALOG.tiers.find((t) => t.tier === tier);
    if (!tierDef) throw new Error('PASS_TIER_NOT_FOUND');
    if (track !== 'free' && track !== 'premium') throw new Error('INVALID_PASS_TRACK');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const row = await this.ensureRow(userId);
    const requiredXp = tierDef.tier * SEASON_PASS_CATALOG.xpPerTier;
    if (row.xp < requiredXp) {
      throw new Error('PASS_TIER_LOCKED');
    }
    if (track === 'premium' && !row.isPremium) {
      throw new Error('PASS_PREMIUM_REQUIRED');
    }

    const claimedList = parseTierList(
      track === 'free' ? row.claimedFreeTiers : row.claimedPremiumTiers,
    );
    if (claimedList.includes(tier)) {
      throw new Error('PASS_REWARD_ALREADY_CLAIMED');
    }

    const nextClaimed = [...claimedList, tier].sort((a, b) => a - b);
    const updatedRow = await this.prisma.seasonPassProgress.update({
      where: { id: row.id },
      data:
        track === 'free'
          ? { claimedFreeTiers: nextClaimed }
          : { claimedPremiumTiers: nextClaimed },
    });

    const rewardDef = track === 'free' ? tierDef.free : tierDef.premium;
    const keyBase = idempotencyKey ?? `bp_claim_${userId}_${this.seasonId}_${track}_${tier}`;

    let goldEarned = 0;
    let crystalsEarned = 0;
    let chestReward: ChestRewardDTO | null = null;
    let cardDrop: SeasonPassClaimResultDTO['cardDrop'] = null;

    if (rewardDef.type === 'gold' && rewardDef.amount) {
      goldEarned = rewardDef.amount;
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: goldEarned,
        idempotencyKey: `${keyBase}:gold`,
        reason: `battle_pass_${this.seasonId}_${track}_t${tier}_gold`,
      });
    } else if (rewardDef.type === 'crystals' && rewardDef.amount) {
      crystalsEarned = rewardDef.amount;
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'crystals',
        amount: crystalsEarned,
        idempotencyKey: `${keyBase}:crystals`,
        reason: `battle_pass_${this.seasonId}_${track}_t${tier}_crystals`,
      });
    } else if (rewardDef.type === 'chest' && rewardDef.chestType) {
      chestReward = await this.economyService.grantInstantChest(
        userId,
        rewardDef.chestType,
        `${keyBase}:chest`,
        `battle_pass_${this.seasonId}_${track}_t${tier}_chest`,
      );
      goldEarned = chestReward.goldEarned;
    } else if (rewardDef.type === 'random_card') {
      const rarity: RarityId = rewardDef.rarity ?? 'common';
      const amount = rewardDef.amount ?? 1;
      const pool = CHARACTERS.filter((c) => c.rarity === rarity);
      const picked = pool[Math.floor(Math.random() * pool.length)] ?? CHARACTERS[0];
      if (picked) {
        const applied = await this.economyService.grantCardDrop(userId, picked.id, rarity, amount);
        cardDrop = {
          characterId: applied.characterId,
          rarity: applied.rarity,
          cardsAdded: applied.cardsAdded,
          isNewUnlock: applied.isNewUnlock,
        };
      }
    }

    const progress = buildSeasonPassProgressDTO({
      xp: updatedRow.xp,
      isPremium: updatedRow.isPremium,
      claimedFreeRaw: updatedRow.claimedFreeTiers,
      claimedPremiumRaw: updatedRow.claimedPremiumTiers,
    });
    const profile = await this.economyService.getUserProfile(userId);

    return {
      result: {
        tier,
        track,
        reward: rewardDef,
        goldEarned,
        crystalsEarned,
        chestReward,
        cardDrop,
        progress,
      },
      profile,
    };
  }
}
