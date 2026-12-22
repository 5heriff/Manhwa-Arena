import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CHEST_CYCLE_LENGTH,
  CHEST_DURATIONS_SEC,
  DEFAULT_ARENA_THEME_ID,
  DEFAULT_BANNER_ID,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  DEFAULT_FINISHER_VFX_ID,
  DEFAULT_PVE_MAX_STAGE_UNLOCKED,
  DEFAULT_TITLE_ID,
  DEFAULT_USER_STARTING_CRYSTALS,
  DEFAULT_USER_STARTING_GOLD,
  FACTION_BY_ID,
  MATCH_REWARDS,
  MAX_CHEST_SLOTS,
  PVE_STAGE_BY_NUMBER,
  PVE_TOTAL_STAGES,
  TEAM_SIZE,
  computeTeamSynergy,
  type ChestCardDropDTO,
  type ChestRewardDTO,
  type ChestStatus,
  type ChestType,
  type MatchEndReason,
  type MatchMode,
  type MatchRewardDTO,
  type PlayerSide,
  type RarityId,
  type ShopItemDTO,
  type UserCharacterDTO,
  type UserChestDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import { generateUniquePlayerTag } from './ProfileService.js';
import { getUtcDateKey } from './AdRewardService.js';
import { isUserAdmin } from './AdminService.js';

function parseClaimedPveStages(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 1) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

/**
 * چرخه قطعی ۵۰ تایی صندوقچه:
 * - ایندکس ۴۹ (برد ۵۰ام) تضمینی افسانه‌ای (legendary) است.
 * - ترکیبی متعادل از نقره‌ای (۲ ساعت)، طلایی (۶ ساعت) و حماسی (۱۲ ساعت).
 */
export const CHEST_CYCLE: readonly ChestType[] = Array.from({ length: CHEST_CYCLE_LENGTH }, (_, i) => {
  if (i === 49) return 'legendary';
  if (i === 11 || i === 24 || i === 37) return 'epic';
  if (i % 4 === 2) return 'gold';
  return 'silver';
});

export function getChestTypeForCycleIndex(cycleIndex: number): ChestType {
  const safeIndex = ((Math.floor(cycleIndex) % CHEST_CYCLE_LENGTH) + CHEST_CYCLE_LENGTH) % CHEST_CYCLE_LENGTH;
  return CHEST_CYCLE[safeIndex] ?? 'silver';
}

export function getChestDurationSec(chestType: ChestType): number {
  return CHEST_DURATIONS_SEC[chestType];
}

export function calculateInstantOpenCrystalCost(chestType: ChestType, remainingSec: number): number {
  if (remainingSec <= 0) return 0;
  // هر ۱۰ دقیقه تقریباً ۱ کریستال (با حداقل ۱ و ضریب منطقی برای تست سریع)
  const baseByTime = Math.ceil(remainingSec / 600);
  const capByType: Record<ChestType, number> = {
    silver: 12,
    gold: 30,
    epic: 55,
    legendary: 90,
  };
  return Math.max(1, Math.min(capByType[chestType], baseByTime));
}

export interface UpgradeRequirement {
  gold: number;
  cards: number;
}

/**
 * جدول پلکانی هزینه سکه ارتقای قهرمان بر اساس سطح مقصد (لول ۲ تا ۱۲).
 * لول ۲: ۵۰، لول ۳: ۱۵۰، لول ۴: ۴۰۰، لول ۵: ۱۰۰۰، لول ۶: ۲۲۰۰ و ادامه متعادل تا لول ۱۲.
 */
export const UPGRADE_GOLD_COST_BY_TARGET_LEVEL: Readonly<Record<number, number>> = {
  2: 50,
  3: 150,
  4: 400,
  5: 1000,
  6: 2200,
  7: 4000,
  8: 7000,
  9: 11000,
  10: 16000,
  11: 24000,
  12: 35000,
};

export function getUpgradeRequirement(rarity: RarityId, currentLevel: number): UpgradeRequirement | null {
  const rarityDef = CHARACTERS_CATALOG.rarities[rarity];
  if (currentLevel >= rarityDef.maxLevel) return null;

  const targetLevel = currentLevel + 1;
  const stepsFromStart = Math.max(0, currentLevel - rarityDef.startLevel);
  const baseCards: Record<RarityId, number> = {
    common: 2,
    rare: 2,
    epic: 1,
    legendary: 1,
  };
  const goldCost = UPGRADE_GOLD_COST_BY_TARGET_LEVEL[targetLevel];
  if (goldCost === undefined) return null;

  return {
    cards: baseCards[rarity] + stepsFromStart * 2,
    gold: goldCost,
  };
}

export function computeChestRemainingSec(
  status: string,
  unlockStartAt: Date | null,
  durationSec: number,
  now = Date.now(),
): { status: ChestStatus; remainingSec: number } {
  if (status === 'ready') {
    return { status: 'ready', remainingSec: 0 };
  }
  if (status === 'unlocking' && unlockStartAt) {
    const elapsedSec = Math.max(0, Math.floor((now - unlockStartAt.getTime()) / 1000));
    const remainingSec = Math.max(0, durationSec - elapsedSec);
    return {
      status: remainingSec === 0 ? 'ready' : 'unlocking',
      remainingSec,
    };
  }
  return { status: 'locked', remainingSec: durationSec };
}

export const SHOP_ITEMS: readonly ShopItemDTO[] = [
  {
    id: 'crystals_small',
    category: 'crystals',
    titleFa: 'کیسه کوچک کریستال',
    descriptionFa: '۸۰ کریستال تستی (پرداخت شبیه‌سازی‌شده کرونکو)',
    icon: 'crystal',
    costCurrency: 'toman_mock',
    costAmount: 29_000,
    rewardCrystals: 80,
    badgeFa: 'تستی',
  },
  {
    id: 'crystals_large',
    category: 'crystals',
    titleFa: 'صندوق بزرگ کریستال',
    descriptionFa: '۳۵۰ کریستال تستی برای باز کردن صندوقچه و خرید',
    icon: 'crystal_cluster',
    costCurrency: 'toman_mock',
    costAmount: 99_000,
    rewardCrystals: 350,
    badgeFa: 'محبوب',
  },
  {
    id: 'gold_pack_small',
    category: 'gold',
    titleFa: 'مشت سکه طلا',
    descriptionFa: '۵۰۰ سکه برای ارتقای قهرمانان',
    icon: 'gold',
    costCurrency: 'crystals',
    costAmount: 20,
    rewardGold: 500,
  },
  {
    id: 'gold_pack_large',
    category: 'gold',
    titleFa: 'خزانه سکه طلا',
    descriptionFa: '۲۰۰۰ سکه با ارزش بیشتر',
    icon: 'gold_vault',
    costCurrency: 'crystals',
    costAmount: 65,
    rewardGold: 2000,
    badgeFa: 'به‌صرفه',
  },
  {
    id: 'chest_silver',
    category: 'chest',
    titleFa: 'صندوقچه نقره‌ای فوری',
    descriptionFa: 'باز شدن فوری — کارت معمولی و شانس نادر',
    icon: 'chest_silver',
    costCurrency: 'crystals',
    costAmount: 15,
    rewardChestType: 'silver',
  },
  {
    id: 'chest_gold',
    category: 'chest',
    titleFa: 'صندوقچه طلایی فوری',
    descriptionFa: 'باز شدن فوری — کارت نادر تضمینی و شانس حماسی',
    icon: 'chest_gold',
    costCurrency: 'crystals',
    costAmount: 35,
    rewardChestType: 'gold',
  },
  {
    id: 'chest_epic',
    category: 'chest',
    titleFa: 'صندوقچه حماسی فوری',
    descriptionFa: 'باز شدن فوری — کارت حماسی تضمینی و شانس افسانه‌ای',
    icon: 'chest_epic',
    costCurrency: 'crystals',
    costAmount: 60,
    rewardChestType: 'epic',
    badgeFa: 'ویژه',
  },
  {
    id: 'chest_legendary',
    category: 'chest',
    titleFa: 'صندوقچه افسانه‌ای فوری',
    descriptionFa: 'باز شدن فوری — قهرمان افسانه‌ای تضمینی!',
    icon: 'chest_legendary',
    costCurrency: 'crystals',
    costAmount: 100,
    rewardChestType: 'legendary',
    badgeFa: 'تضمینی',
  },
];

interface ChestLootConfig {
  goldMin: number;
  goldMax: number;
  slots: Array<{ rarity: RarityId; count: number; chance?: number }>;
}

const CHEST_LOOT_CONFIG: Record<ChestType, ChestLootConfig> = {
  silver: {
    goldMin: 80,
    goldMax: 130,
    slots: [
      { rarity: 'common', count: 4 },
      { rarity: 'common', count: 2 },
      { rarity: 'rare', count: 1, chance: 0.45 },
    ],
  },
  gold: {
    goldMin: 180,
    goldMax: 260,
    slots: [
      { rarity: 'common', count: 5 },
      { rarity: 'rare', count: 2 },
      { rarity: 'epic', count: 1, chance: 0.35 },
    ],
  },
  epic: {
    goldMin: 350,
    goldMax: 500,
    slots: [
      { rarity: 'common', count: 6 },
      { rarity: 'rare', count: 3 },
      { rarity: 'epic', count: 2 },
      { rarity: 'legendary', count: 1, chance: 0.2 },
    ],
  },
  legendary: {
    goldMin: 750,
    goldMax: 1100,
    slots: [
      { rarity: 'rare', count: 4 },
      { rarity: 'epic', count: 2 },
      { rarity: 'legendary', count: 1 },
    ],
  },
};

export interface GeneratedChestLoot {
  gold: number;
  drops: Array<{ characterId: string; rarity: RarityId; cards: number }>;
}

/** تولید جوایز صندوقچه کاملاً از کاتالوگ characters.json */
export function generateChestLoot(chestType: ChestType, rng: () => number = Math.random): GeneratedChestLoot {
  const config = CHEST_LOOT_CONFIG[chestType];
  const gold =
    config.goldMin + Math.floor(rng() * (config.goldMax - config.goldMin + 1));

  const byRarity: Record<RarityId, string[]> = {
    common: [],
    rare: [],
    epic: [],
    legendary: [],
  };
  for (const ch of CHARACTERS) {
    byRarity[ch.rarity].push(ch.id);
  }

  const merged = new Map<string, { rarity: RarityId; cards: number }>();

  for (const slot of config.slots) {
    if (slot.chance !== undefined && rng() > slot.chance) continue;
    const pool = byRarity[slot.rarity];
    if (pool.length === 0) continue;
    const pickedId = pool[Math.floor(rng() * pool.length)]!;
    const existing = merged.get(pickedId);
    if (existing) {
      existing.cards += slot.count;
    } else {
      merged.set(pickedId, { rarity: slot.rarity, cards: slot.count });
    }
  }

  return {
    gold,
    drops: Array.from(merged.entries()).map(([characterId, data]) => ({
      characterId,
      rarity: data.rarity,
      cards: data.cards,
    })),
  };
}

export class EconomyService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private onCharacterUpgraded?: (userId: string) => void | Promise<void>;

  constructor(prisma: PrismaClient, wallet: IWalletProvider) {
    this.prisma = prisma;
    this.wallet = wallet;
  }

  public setOnCharacterUpgraded(handler: (userId: string) => void | Promise<void>): void {
    this.onCharacterUpgraded = handler;
  }

  public async grantInstantChest(
    userId: string,
    chestType: ChestType,
    idempotencyKey: string,
    reason: string,
  ): Promise<ChestRewardDTO> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const loot = generateChestLoot(chestType);
    const cards = await this.prisma.$transaction(async (tx) =>
      this.applyCardDrops(tx, userId, loot.drops),
    );
    if (loot.gold > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: loot.gold,
        idempotencyKey: `${idempotencyKey}:gold`,
        reason,
        metadata: { chestType },
      });
    }
    return {
      chestType,
      goldEarned: loot.gold,
      crystalsSpent: 0,
      cards,
    };
  }

  public async grantCardDrop(
    userId: string,
    characterId: string,
    rarity: RarityId,
    cards: number,
  ): Promise<ChestCardDropDTO> {
    const applied = await this.prisma.$transaction(async (tx) =>
      this.applyCardDrops(tx, userId, [{ characterId, rarity, cards }]),
    );
    const first = applied[0];
    if (!first) throw new Error('CARD_DROP_FAILED');
    return first;
  }

  /** ساخت کاربر جدید با ۵ کاراکتر معمولی لول ۱ و قرار دادن ۳ نفر اول در دک */
  public async ensureUserWithStarterRoster(
    externalId: string,
    username: string,
  ): Promise<UserProfileDTO> {
    const existing = await this.prisma.user.findUnique({
      where: { externalId },
    });

    if (existing) {
      if (existing.username !== username) {
        await this.prisma.user.update({
          where: { id: existing.id },
          data: { username },
        });
      }
      return this.getUserProfile(existing.id);
    }

    const commonChars = CHARACTERS.filter((c) => c.rarity === 'common').slice(0, 5);
    const starterLevel = CHARACTERS_CATALOG.rarities.common.startLevel;

    const created = await this.prisma.$transaction(async (tx) => {
      const playerTag = await generateUniquePlayerTag(tx);
      const user = await tx.user.create({
        data: {
          externalId,
          playerTag,
          username,
          trophies: 0,
          peakTrophies: 0,
          gold: DEFAULT_USER_STARTING_GOLD,
          crystals: DEFAULT_USER_STARTING_CRYSTALS,
          chestCycleIndex: 0,
          totalMatchesPlayed: 0,
          pveMaxStageUnlocked: DEFAULT_PVE_MAX_STAGE_UNLOCKED,
        },
      });

      await tx.userCharacter.createMany({
        data: commonChars.map((ch) => ({
          userId: user.id,
          characterId: ch.id,
          level: starterLevel,
          cardsCount: 0,
        })),
      });

      const starterDeck = commonChars.slice(0, TEAM_SIZE);
      await tx.userDeck.createMany({
        data: starterDeck.map((ch, index) => ({
          userId: user.id,
          slotIndex: index,
          characterId: ch.id,
        })),
      });

      return user;
    });

    return this.getUserProfile(created.id);
  }

  public async getUserProfile(userId: string): Promise<UserProfileDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        characters: true,
        deck: { orderBy: { slotIndex: 'asc' } },
        chests: { orderBy: { slotIndex: 'asc' } },
        clanMembership: {
          include: {
            clan: {
              select: { id: true, name: true, tag: true, badgeId: true },
            },
          },
        },
      },
    });

    if (!user) throw new Error('USER_NOT_FOUND');

    const now = Date.now();
    const charDtos: UserCharacterDTO[] = user.characters
      .map((uc) => {
        const def = CHARACTER_BY_ID.get(uc.characterId);
        if (!def) return null;
        const rarityDef = CHARACTERS_CATALOG.rarities[def.rarity];
        const req = getUpgradeRequirement(def.rarity, uc.level);
        return {
          characterId: uc.characterId,
          level: uc.level,
          cardsCount: uc.cardsCount,
          maxLevel: rarityDef.maxLevel,
          upgradeCostGold: req?.gold ?? null,
          upgradeCardsRequired: req?.cards ?? null,
          canUpgrade: req !== null && uc.cardsCount >= req.cards && user.gold >= req.gold,
        };
      })
      .filter((x): x is UserCharacterDTO => x !== null);

    const charById = new Map(charDtos.map((c) => [c.characterId, c]));
    const deck = user.deck.map((d) => d.characterId);

    const chests: UserChestDTO[] = user.chests.map((ch) => {
      const chestType = ch.chestType as ChestType;
      const computed = computeChestRemainingSec(ch.status, ch.unlockStartAt, ch.durationSec, now);
      return {
        id: ch.id,
        slotIndex: ch.slotIndex,
        chestType,
        status: computed.status,
        unlockStartAt: ch.unlockStartAt ? ch.unlockStartAt.toISOString() : null,
        durationSec: ch.durationSec,
        remainingSec: computed.remainingSec,
        instantOpenCrystalCost: calculateInstantOpenCrystalCost(chestType, computed.remainingSec),
      };
    });

    const activeSynergy = computeTeamSynergy(deck, CHARACTER_BY_ID, FACTION_BY_ID);
    const teamLevelSum = deck.reduce((sum, id) => sum + (charById.get(id)?.level ?? 1), 0);

    return {
      id: user.id,
      externalId: user.externalId,
      username: user.username,
      playerTag: user.playerTag,
      bio: user.bio ?? null,
      avatarHeroId: user.avatarHeroId ?? null,
      collectorAvatarId: user.collectorAvatarId ?? null,
      showcaseHeroId: user.showcaseHeroId ?? null,
      showcaseAuraId: user.showcaseAuraId ?? 'aura_default',
      profileSkinId: user.profileSkinId ?? 'skin_default',
      equippedBadges: Array.isArray(user.equippedBadges)
        ? (user.equippedBadges as string[])
        : [],
      trophies: user.trophies,
      gold: user.gold,
      crystals: user.crystals,
      chestCycleIndex: user.chestCycleIndex,
      totalMatchesPlayed: user.totalMatchesPlayed,
      pveMaxStageUnlocked: user.pveMaxStageUnlocked,
      isAdmin: isUserAdmin(user),
      equippedFrameId: user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
      equippedStickerIds: Array.isArray(user.equippedStickerIds)
        ? (user.equippedStickerIds as string[])
        : [...DEFAULT_EQUIPPED_STICKER_IDS],
      bannerId: user.bannerId ?? DEFAULT_BANNER_ID,
      titleId: user.titleId ?? DEFAULT_TITLE_ID,
      chatStyleId: user.chatStyleId ?? DEFAULT_CHAT_STYLE_ID,
      finisherVfxId: user.finisherVfxId ?? DEFAULT_FINISHER_VFX_ID,
      arenaThemeId: user.arenaThemeId ?? DEFAULT_ARENA_THEME_ID,
      clanId: user.clanMembership?.clan?.id ?? null,
      clanName: user.clanMembership?.clan?.name ?? null,
      clanTag: user.clanMembership?.clan?.tag ?? null,
      clanBadgeId: user.clanMembership?.clan?.badgeId ?? null,
      characters: charDtos,
      deck,
      chests,
      activeSynergy,
      teamLevelSum,
    };
  }

  public async updateDeck(userId: string, characterIds: string[]): Promise<UserProfileDTO> {
    if (characterIds.length !== TEAM_SIZE) {
      throw new Error('INVALID_DECK_SIZE');
    }
    const unique = new Set(characterIds);
    if (unique.size !== TEAM_SIZE) {
      throw new Error('DUPLICATE_DECK_CHARACTER');
    }

    const owned = await this.prisma.userCharacter.findMany({
      where: {
        userId,
        characterId: { in: characterIds },
      },
      select: { characterId: true },
    });
    if (owned.length !== TEAM_SIZE) {
      throw new Error('CHARACTER_NOT_OWNED');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userDeck.deleteMany({ where: { userId } });
      await tx.userDeck.createMany({
        data: characterIds.map((characterId, slotIndex) => ({
          userId,
          slotIndex,
          characterId,
        })),
      });
    });

    return this.getUserProfile(userId);
  }

  public async startChestUnlock(userId: string, slotIndex: number): Promise<UserProfileDTO> {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CHEST_SLOTS) {
      throw new Error('INVALID_CHEST_SLOT');
    }

    const chests = await this.prisma.userChest.findMany({
      where: { userId },
    });

    const target = chests.find((c) => c.slotIndex === slotIndex);
    if (!target) throw new Error('CHEST_NOT_FOUND');

    const now = Date.now();
    const targetStatus = computeChestRemainingSec(
      target.status,
      target.unlockStartAt,
      target.durationSec,
      now,
    );
    if (targetStatus.status !== 'locked') {
      throw new Error('CHEST_ALREADY_UNLOCKING');
    }

    const hasActiveUnlock = chests.some((c) => {
      if (c.slotIndex === slotIndex) return false;
      const st = computeChestRemainingSec(c.status, c.unlockStartAt, c.durationSec, now);
      return st.status === 'unlocking';
    });

    if (hasActiveUnlock) {
      throw new Error('ANOTHER_CHEST_UNLOCKING');
    }

    await this.prisma.userChest.update({
      where: { id: target.id },
      data: {
        status: 'unlocking',
        unlockStartAt: new Date(now),
      },
    });

    return this.getUserProfile(userId);
  }

  public async openChest(
    userId: string,
    slotIndex: number,
    options: { instant?: boolean; idempotencyKey?: string } = {},
  ): Promise<{ reward: ChestRewardDTO; profile: UserProfileDTO }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const chest = await this.prisma.userChest.findUnique({
      where: { userId_slotIndex: { userId, slotIndex } },
    });
    if (!chest) throw new Error('CHEST_NOT_FOUND');

    const chestType = chest.chestType as ChestType;
    const computed = computeChestRemainingSec(
      chest.status,
      chest.unlockStartAt,
      chest.durationSec,
    );

    let crystalsSpent = 0;
    const idempotencyBase = options.idempotencyKey ?? `open_chest_${chest.id}_${Date.now()}`;

    if (computed.remainingSec > 0) {
      if (!options.instant) {
        throw new Error('CHEST_NOT_READY');
      }
      crystalsSpent = calculateInstantOpenCrystalCost(chestType, computed.remainingSec);
      await this.wallet.debit({
        externalUserId: user.externalId,
        currency: 'crystals',
        amount: crystalsSpent,
        idempotencyKey: `${idempotencyBase}:crystals`,
        reason: `instant_open_${chestType}_chest`,
        metadata: { chestId: chest.id, slotIndex, chestType },
      });
    }

    const loot = generateChestLoot(chestType);

    // حذف اسلات صندوقچه و ثبت کارت‌ها داخل تراکنش
    const cardDrops = await this.prisma.$transaction(async (tx) => {
      await tx.userChest.delete({ where: { id: chest.id } });
      return this.applyCardDrops(tx, userId, loot.drops);
    });

    await this.wallet.credit({
      externalUserId: user.externalId,
      currency: 'gold',
      amount: loot.gold,
      idempotencyKey: `${idempotencyBase}:gold`,
      reason: `chest_reward_${chestType}`,
      metadata: { chestId: chest.id, slotIndex, chestType },
    });

    const profile = await this.getUserProfile(userId);
    return {
      reward: {
        chestType,
        goldEarned: loot.gold,
        crystalsSpent,
        cards: cardDrops,
      },
      profile,
    };
  }

  public async upgradeCharacter(
    userId: string,
    characterId: string,
    idempotencyKey?: string,
  ): Promise<{ profile: UserProfileDTO; newLevel: number }> {
    const def = CHARACTER_BY_ID.get(characterId);
    if (!def) throw new Error('CHARACTER_NOT_FOUND');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const uc = await this.prisma.userCharacter.findUnique({
      where: { userId_characterId: { userId, characterId } },
    });
    if (!uc) throw new Error('CHARACTER_NOT_OWNED');

    const req = getUpgradeRequirement(def.rarity, uc.level);
    if (!req) throw new Error('CHARACTER_MAX_LEVEL');
    if (uc.cardsCount < req.cards) throw new Error('INSUFFICIENT_CARDS');
    if (user.gold < req.gold) throw new Error('INSUFFICIENT_GOLD');

    const key = idempotencyKey ?? `upgrade_${userId}_${characterId}_lv${uc.level + 1}_${randomUUID().slice(0, 6)}`;
    await this.wallet.debit({
      externalUserId: user.externalId,
      currency: 'gold',
      amount: req.gold,
      idempotencyKey: key,
      reason: `upgrade_${characterId}_to_${uc.level + 1}`,
      metadata: { characterId, fromLevel: uc.level, toLevel: uc.level + 1 },
    });

    const updated = await this.prisma.userCharacter.update({
      where: { id: uc.id },
      data: {
        level: uc.level + 1,
        cardsCount: uc.cardsCount - req.cards,
      },
    });

    if (this.onCharacterUpgraded) {
      await this.onCharacterUpgraded(userId);
    }

    const profile = await this.getUserProfile(userId);
    return { profile, newLevel: updated.level };
  }

  public getShopItems(): ShopItemDTO[] {
    return [...SHOP_ITEMS];
  }

  public async purchaseShopItem(
    userId: string,
    itemId: string,
    idempotencyKey?: string,
  ): Promise<{
    profile: UserProfileDTO;
    chestReward: ChestRewardDTO | null;
    transactionId: string;
    replayed: boolean;
  }> {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) throw new Error('SHOP_ITEM_NOT_FOUND');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const key = idempotencyKey ?? `shop_${userId}_${itemId}_${randomUUID()}`;

    const debitTx = await this.wallet.debit({
      externalUserId: user.externalId,
      currency: item.costCurrency,
      amount: item.costAmount,
      idempotencyKey: `${key}:debit`,
      reason: `shop_purchase_${item.id}`,
      metadata: { itemId: item.id },
    });

    let chestReward: ChestRewardDTO | null = null;

    if (!debitTx.replayed) {
      if (item.rewardCrystals) {
        await this.wallet.credit({
          externalUserId: user.externalId,
          currency: 'crystals',
          amount: item.rewardCrystals,
          idempotencyKey: `${key}:credit_crystals`,
          reason: `shop_reward_${item.id}`,
        });
      }

      if (item.rewardGold) {
        await this.wallet.credit({
          externalUserId: user.externalId,
          currency: 'gold',
          amount: item.rewardGold,
          idempotencyKey: `${key}:credit_gold`,
          reason: `shop_reward_${item.id}`,
        });
      }

      if (item.rewardChestType) {
        const loot = generateChestLoot(item.rewardChestType);
        const cards = await this.prisma.$transaction(async (tx) =>
          this.applyCardDrops(tx, userId, loot.drops),
        );
        await this.wallet.credit({
          externalUserId: user.externalId,
          currency: 'gold',
          amount: loot.gold,
          idempotencyKey: `${key}:chest_gold`,
          reason: `shop_chest_gold_${item.rewardChestType}`,
        });
        chestReward = {
          chestType: item.rewardChestType,
          goldEarned: loot.gold,
          crystalsSpent: item.costCurrency === 'crystals' ? item.costAmount : 0,
          cards,
        };
      }
    }

    const profile = await this.getUserProfile(userId);
    return {
      profile,
      chestReward,
      transactionId: debitTx.transactionId,
      replayed: debitTx.replayed,
    };
  }

  /**
   * ثبت نتیجه پایان مبارزه در دیتابیس (کاپ، سکه، جایگاه صندوقچه و MatchLog).
   */
  public async recordMatchResult(params: {
    matchId: string;
    mode: MatchMode;
    winnerSide: 'p1' | 'p2';
    turns: number;
    endedByForfeit?: boolean;
    endReason?: MatchEndReason;
    abandonedSide?: PlayerSide;
    winnerDamageDealt?: number;
    pveStage?: number;
    p1UserId?: string;
    p2UserId?: string;
    p1Name: string;
    p2Name: string;
    now?: Date;
  }): Promise<{ p1Reward?: MatchRewardDTO; p2Reward?: MatchRewardDTO }> {
    const existingLog = await this.prisma.matchLog.findUnique({
      where: { matchId: params.matchId },
    });
    if (existingLog) return {};

    const now = params.now ?? new Date();
    const p1Won = params.winnerSide === 'p1';
    const p2Won = params.winnerSide === 'p2';

    const p1Reward = params.p1UserId
      ? await this.applyPlayerMatchReward({
          matchId: params.matchId,
          userId: params.p1UserId,
          side: 'p1',
          mode: params.mode,
          won: p1Won,
          turns: params.turns,
          endedByForfeit: params.endedByForfeit,
          endReason: params.endReason,
          abandonedSide: params.abandonedSide,
          winnerDamageDealt: params.winnerDamageDealt,
          pveStage: params.pveStage,
          now,
        })
      : undefined;

    const p2Reward = params.p2UserId
      ? await this.applyPlayerMatchReward({
          matchId: params.matchId,
          userId: params.p2UserId,
          side: 'p2',
          mode: params.mode,
          won: p2Won,
          turns: params.turns,
          endedByForfeit: params.endedByForfeit,
          endReason: params.endReason,
          abandonedSide: params.abandonedSide,
          winnerDamageDealt: params.winnerDamageDealt,
          pveStage: params.pveStage,
          now,
        })
      : undefined;

    await this.prisma.matchLog.create({
      data: {
        matchId: params.matchId,
        mode: params.mode,
        player1Id: params.p1UserId ?? null,
        player2Id: params.p2UserId ?? null,
        player1Name: params.p1Name,
        player2Name: params.p2Name,
        winnerSide: params.winnerSide,
        turns: params.turns,
        p1TrophyDelta: p1Reward?.trophyDelta ?? 0,
        p2TrophyDelta: p2Reward?.trophyDelta ?? 0,
        p1GoldEarned: p1Reward?.goldEarned ?? 0,
        p2GoldEarned: p2Reward?.goldEarned ?? 0,
        chestTypeAwarded: p1Reward?.chestAwarded?.chestType ?? p2Reward?.chestAwarded?.chestType ?? null,
      },
    });

    return { p1Reward, p2Reward };
  }

  private async applyPlayerMatchReward(params: {
    matchId: string;
    userId: string;
    side: PlayerSide;
    mode: MatchMode;
    won: boolean;
    turns: number;
    endedByForfeit?: boolean;
    endReason?: MatchEndReason;
    abandonedSide?: PlayerSide;
    winnerDamageDealt?: number;
    pveStage?: number;
    now: Date;
  }): Promise<MatchRewardDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: params.userId },
      include: { chests: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const isFriendly = params.mode === 'friendly';
    const isTournament = params.mode === 'tournament';
    const isPractice = params.mode === 'practice';
    const isPve = params.mode === 'pve';
    const isRanked = !isPractice && !isPve && !isFriendly && !isTournament;
    const isAbandoned =
      params.abandonedSide !== undefined && params.side === params.abandonedSide;
    // ضد Win-Trading: تسلیم آنی زیر راند ۳ با دمیج ناچیز (< 300) بدون صندوقچه، طلای برد روزانه و وین‌استریک
    const isEarlyForfeitPenalty =
      isRanked &&
      params.won &&
      params.endedByForfeit === true &&
      params.turns < 3 &&
      (params.winnerDamageDealt ?? 0) < 300;
    const pveStageDef =
      isPve && params.pveStage !== undefined
        ? PVE_STAGE_BY_NUMBER.get(params.pveStage)
        : undefined;

    const trophyDelta =
      isFriendly || isTournament || isPractice || isPve
        ? 0
        : params.won
          ? MATCH_REWARDS.winTrophies
          : MATCH_REWARDS.lossTrophies;

    const dateKey = getUtcDateKey(params.now);
    const pvpGoldWinsToday = user.pvpGoldLastResetDate === dateKey ? user.pvpGoldWinsToday : 0;
    let nextPvpGoldWinsToday = user.pvpGoldWinsToday;
    let nextPvpGoldLastResetDate = user.pvpGoldLastResetDate;
    let pvpGoldCapReached = false;

    const claimedPveStages = parseClaimedPveStages((user as { claimedPveStages?: unknown }).claimedPveStages);
    const isPveFirstClear =
      isPve && params.won && pveStageDef ? !claimedPveStages.includes(pveStageDef.stage) : false;
    const nextClaimedPveStages =
      isPveFirstClear && pveStageDef
        ? [...claimedPveStages, pveStageDef.stage].sort((a, b) => a - b)
        : claimedPveStages;

    let goldEarned = 0;
    if (isAbandoned) {
      goldEarned = 0;
    } else if (isPve) {
      goldEarned = params.won && isPveFirstClear ? (pveStageDef?.rewards.gold ?? 0) : 0;
    } else if (isPractice) {
      goldEarned = params.won ? MATCH_REWARDS.practiceWinGold : 0;
    } else if (isRanked) {
      if (params.won) {
        if (isEarlyForfeitPenalty) {
          goldEarned = 0;
        } else if (pvpGoldWinsToday < MATCH_REWARDS.dailyPvpWinGoldCap) {
          let pvpGoldMult = 1;
          try {
            const sysCfg = await this.prisma.systemConfig?.findUnique?.({
              where: { id: 'default' },
              select: { pvpWinGoldMultiplier: true },
            });
            if (sysCfg && typeof sysCfg.pvpWinGoldMultiplier === 'number' && Number.isFinite(sysCfg.pvpWinGoldMultiplier)) {
              pvpGoldMult = Math.max(1, Math.min(5, sysCfg.pvpWinGoldMultiplier));
            }
          } catch {
            pvpGoldMult = 1;
          }
          goldEarned = Math.round(MATCH_REWARDS.winGold * pvpGoldMult);
          nextPvpGoldWinsToday = pvpGoldWinsToday + 1;
          nextPvpGoldLastResetDate = dateKey;
        } else {
          goldEarned = 0;
          nextPvpGoldWinsToday = pvpGoldWinsToday;
          nextPvpGoldLastResetDate = dateKey;
          pvpGoldCapReached = true;
        }
      } else {
        goldEarned = MATCH_REWARDS.lossGold;
      }
    }

    const crystalsEarned =
      !isAbandoned && isPve && params.won && isPveFirstClear
        ? (pveStageDef?.rewards.crystals ?? 0)
        : 0;

    const newTrophies = Math.max(0, user.trophies + trophyDelta);
    const totalMatchesPlayed =
      isFriendly || isTournament ? user.totalMatchesPlayed : user.totalMatchesPlayed + 1;

    // به‌روزرسانی رکوردهای پروفایل (اوج کاپ، نوار برد PvP و بالاترین طبقه PvE)
    const nextPeakTrophies = Math.max(user.peakTrophies ?? 0, user.trophies, newTrophies);
    let nextCurrentWinStreak = user.currentWinStreak ?? 0;
    let nextBestWinStreak = user.bestWinStreak ?? 0;
    if (isRanked) {
      if (params.won) {
        if (!isEarlyForfeitPenalty) {
          nextCurrentWinStreak = nextCurrentWinStreak + 1;
          nextBestWinStreak = Math.max(nextBestWinStreak, nextCurrentWinStreak);
        }
      } else {
        nextCurrentWinStreak = 0;
      }
    }
    const nextHighestPveStage =
      isPve && params.won && pveStageDef
        ? Math.max(user.highestPveStage ?? 0, pveStageDef.stage)
        : (user.highestPveStage ?? 0);

    let chestAwarded: MatchRewardDTO['chestAwarded'] = null;
    let chestSlotsFull = false;
    let newChestCycleIndex = user.chestCycleIndex;
    let newPveMaxStageUnlocked = user.pveMaxStageUnlocked;
    let pveStageUnlockedNext = false;

    if (isPve && params.won && pveStageDef) {
      if (
        pveStageDef.stage >= user.pveMaxStageUnlocked &&
        user.pveMaxStageUnlocked < PVE_TOTAL_STAGES
      ) {
        newPveMaxStageUnlocked = Math.min(PVE_TOTAL_STAGES, pveStageDef.stage + 1);
        pveStageUnlockedNext = true;
      }

      if (isPveFirstClear && pveStageDef.rewards.chestType) {
        const usedSlots = new Set(user.chests.map((c) => c.slotIndex));
        let freeSlot: number | null = null;
        for (let i = 0; i < MAX_CHEST_SLOTS; i++) {
          if (!usedSlots.has(i)) {
            freeSlot = i;
            break;
          }
        }

        if (freeSlot !== null) {
          const chestType = pveStageDef.rewards.chestType;
          const durationSec = getChestDurationSec(chestType);

          await this.prisma.userChest.create({
            data: {
              userId: user.id,
              slotIndex: freeSlot,
              chestType,
              status: 'locked',
              durationSec,
            },
          });

          chestAwarded = { slotIndex: freeSlot, chestType, durationSec };
        } else {
          chestSlotsFull = true;
        }
      }
    } else if (isRanked && params.won && !isEarlyForfeitPenalty) {
      const usedSlots = new Set(user.chests.map((c) => c.slotIndex));
      let freeSlot: number | null = null;
      for (let i = 0; i < MAX_CHEST_SLOTS; i++) {
        if (!usedSlots.has(i)) {
          freeSlot = i;
          break;
        }
      }

      if (freeSlot !== null) {
        const chestType = getChestTypeForCycleIndex(user.chestCycleIndex);
        const durationSec = getChestDurationSec(chestType);

        await this.prisma.userChest.create({
          data: {
            userId: user.id,
            slotIndex: freeSlot,
            chestType,
            status: 'locked',
            durationSec,
          },
        });

        chestAwarded = { slotIndex: freeSlot, chestType, durationSec };
        newChestCycleIndex = (user.chestCycleIndex + 1) % CHEST_CYCLE_LENGTH;
      } else {
        chestSlotsFull = true;
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        trophies: newTrophies,
        peakTrophies: nextPeakTrophies,
        currentWinStreak: nextCurrentWinStreak,
        bestWinStreak: nextBestWinStreak,
        highestPveStage: nextHighestPveStage,
        totalMatchesPlayed,
        chestCycleIndex: newChestCycleIndex,
        pveMaxStageUnlocked: newPveMaxStageUnlocked,
        claimedPveStages: nextClaimedPveStages,
        pvpGoldWinsToday: nextPvpGoldWinsToday,
        pvpGoldLastResetDate: nextPvpGoldLastResetDate,
      },
    });

    if (
      newTrophies !== user.trophies &&
      typeof this.prisma.clanMember?.findUnique === 'function' &&
      typeof this.prisma.clanMember?.findMany === 'function' &&
      typeof this.prisma.clan?.update === 'function'
    ) {
      try {
        const membership = await this.prisma.clanMember.findUnique({
          where: { userId: user.id },
          select: { clanId: true },
        });
        if (membership?.clanId) {
          const members = await this.prisma.clanMember.findMany({
            where: { clanId: membership.clanId },
            select: { user: { select: { trophies: true } } },
          });
          const totalTrophies = members.reduce((sum, m) => sum + (m.user?.trophies ?? 0), 0);
          await this.prisma.clan.update({
            where: { id: membership.clanId },
            data: { totalTrophies },
          });
        }
      } catch (err) {
        console.error('[EconomyService] Failed to sync clan totalTrophies:', err);
      }
    }

    let newGold = user.gold;
    if (goldEarned > 0) {
      const tx = await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: goldEarned,
        idempotencyKey: `match_reward_${params.matchId}_${user.id}`,
        reason: params.won ? `match_win_${params.mode}` : `match_loss_${params.mode}`,
        metadata: { matchId: params.matchId, mode: params.mode, pveStage: params.pveStage },
      });
      newGold = tx.balanceAfter;
    }

    let newCrystals = user.crystals;
    if (crystalsEarned > 0) {
      const tx = await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'crystals',
        amount: crystalsEarned,
        idempotencyKey: `match_reward_crystals_${params.matchId}_${user.id}`,
        reason: `pve_stage_${params.pveStage}_crystals`,
        metadata: { matchId: params.matchId, mode: params.mode, pveStage: params.pveStage },
      });
      newCrystals = tx.balanceAfter;
    }

    return {
      matchId: params.matchId,
      mode: params.mode,
      won: params.won,
      trophyDelta: newTrophies - user.trophies,
      newTrophies,
      goldEarned,
      newGold,
      pvpGoldCapReached: isRanked && params.won ? pvpGoldCapReached : undefined,
      crystalsEarned,
      newCrystals,
      chestAwarded,
      chestSlotsFull,
      totalMatchesPlayed,
      chestCycleIndex: newChestCycleIndex,
      pveStage: isPve ? params.pveStage : undefined,
      pveMaxStageUnlocked: isPve ? newPveMaxStageUnlocked : undefined,
      pveStageUnlockedNext: isPve ? pveStageUnlockedNext : undefined,
      pveFirstClear: isPve && params.won ? isPveFirstClear : undefined,
      ...(isEarlyForfeitPenalty ? { earlyForfeitPenalty: true } : {}),
      ...(isAbandoned ? { abandonedPenalty: true } : {}),
    };
  }

  private async applyCardDrops(
    tx: Pick<PrismaClient, 'userCharacter'>,
    userId: string,
    drops: GeneratedChestLoot['drops'],
  ): Promise<ChestCardDropDTO[]> {
    const results: ChestCardDropDTO[] = [];

    for (const drop of drops) {
      const existing = await tx.userCharacter.findUnique({
        where: { userId_characterId: { userId, characterId: drop.characterId } },
      });

      if (!existing) {
        const startLevel = CHARACTERS_CATALOG.rarities[drop.rarity].startLevel;
        const extraCards = Math.max(0, drop.cards - 1);
        const created = await tx.userCharacter.create({
          data: {
            userId,
            characterId: drop.characterId,
            level: startLevel,
            cardsCount: extraCards,
          },
        });
        results.push({
          characterId: drop.characterId,
          rarity: drop.rarity,
          cardsAdded: drop.cards,
          isNewUnlock: true,
          newLevel: created.level,
          totalCards: created.cardsCount,
        });
      } else {
        const updated = await tx.userCharacter.update({
          where: { id: existing.id },
          data: { cardsCount: existing.cardsCount + drop.cards },
        });
        results.push({
          characterId: drop.characterId,
          rarity: drop.rarity,
          cardsAdded: drop.cards,
          isNewUnlock: false,
          newLevel: updated.level,
          totalCards: updated.cardsCount,
        });
      }
    }

    return results;
  }
}
