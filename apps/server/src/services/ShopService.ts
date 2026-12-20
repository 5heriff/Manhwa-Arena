import {
  AVATAR_FRAMES,
  AVATAR_FRAME_BY_ID,
  CHARACTERS,
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  STICKERS,
  STICKER_BY_ID,
  type CosmeticsStateDTO,
  type DailyOfferDTO,
  type DailyOffersResponseDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from './EconomyService.js';
import { getEndOfUtcDay } from './QuestService.js';
import { getUtcDateKey } from './AdRewardService.js';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function parseNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is number => typeof v === 'number' && Number.isInteger(v));
}

function parseStringArray(raw: unknown, fallback: readonly string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const filtered = raw.filter((v): v is string => typeof v === 'string' && v.length > 0);
  return filtered.length > 0 ? filtered : [...fallback];
}

export function generateDailyOffersForDate(
  userId: string,
  dateKey: string,
  claimedSlots: number[],
): DailyOfferDTO[] {
  const claimedSet = new Set(claimedSlots);
  const seed = hashString(`${userId}:${dateKey}`);

  const commons = CHARACTERS.filter((c) => c.rarity === 'common');
  const rares = CHARACTERS.filter((c) => c.rarity === 'rare');
  const epics = CHARACTERS.filter((c) => c.rarity === 'epic');

  const freeIsGold = seed % 2 === 0;
  const freeChar = commons[seed % Math.max(1, commons.length)] ?? CHARACTERS[0]!;
  const slot2Char = rares[(seed + 3) % Math.max(1, rares.length)] ?? CHARACTERS[0]!;
  const slot3Char = epics[(seed + 7) % Math.max(1, epics.length)] ?? slot2Char;

  const slot0: DailyOfferDTO = freeIsGold
    ? {
        slotIndex: 0,
        kind: 'free_gift',
        titleFa: 'هدیه روزانه سکه',
        descriptionFa: '۵۰ سکه طلای رایگان برای ورود امروز.',
        costCurrency: 'free',
        costAmount: 0,
        rewardGold: 50,
        claimed: claimedSet.has(0),
      }
    : {
        slotIndex: 0,
        kind: 'free_gift',
        titleFa: `۲ کارت رایگان ${freeChar.nameFa}`,
        descriptionFa: 'هدیه روزانه ورود برای ارتقای قهرمان.',
        costCurrency: 'free',
        costAmount: 0,
        rewardCharacterId: freeChar.id,
        rewardCards: 2,
        rewardRarity: freeChar.rarity,
        claimed: claimedSet.has(0),
      };

  const slot1: DailyOfferDTO = {
    slotIndex: 1,
    kind: 'card_pack',
    titleFa: `بسته ۳ کارتی ${slot2Char.nameFa}`,
    descriptionFa: 'پیشنهاد تخفیف‌دار روزانه با سکه طلا.',
    costCurrency: 'gold',
    costAmount: 240,
    discountPercent: 25,
    rewardCharacterId: slot2Char.id,
    rewardCards: 3,
    rewardRarity: slot2Char.rarity,
    claimed: claimedSet.has(1),
  };

  const slot2: DailyOfferDTO = {
    slotIndex: 2,
    kind: 'card_pack',
    titleFa: `بسته ۲ کارتی ${slot3Char.nameFa}`,
    descriptionFa: 'پیشنهاد ویژه حماسی امروز با کریستال.',
    costCurrency: 'crystals',
    costAmount: 28,
    discountPercent: 30,
    rewardCharacterId: slot3Char.id,
    rewardCards: 2,
    rewardRarity: slot3Char.rarity,
    claimed: claimedSet.has(2),
  };

  return [slot0, slot1, slot2];
}

export class ShopService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly economyService: EconomyService;

  constructor(prisma: PrismaClient, wallet: IWalletProvider, economyService: EconomyService) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.economyService = economyService;
  }

  public async getDailyOffers(userId: string, now = new Date()): Promise<DailyOffersResponseDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, dailyOfferSeed: true, claimedDailyOfferSlots: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const dateKey = getUtcDateKey(now);
    const claimedSlots =
      user.dailyOfferSeed === dateKey ? parseNumberArray(user.claimedDailyOfferSlots) : [];

    if (user.dailyOfferSeed !== dateKey) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { dailyOfferSeed: dateKey, claimedDailyOfferSlots: [] },
      });
    }

    return {
      dateKey,
      resetsAt: getEndOfUtcDay(now).toISOString(),
      offers: generateDailyOffersForDate(userId, dateKey, claimedSlots),
    };
  }

  public async claimDailyOffer(
    userId: string,
    slotIndex: number,
    idempotencyKey?: string,
    now = new Date(),
  ): Promise<{
    offer: DailyOfferDTO;
    dailyOffers: DailyOffersResponseDTO;
    profile: UserProfileDTO;
  }> {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 2) {
      throw new Error('INVALID_DAILY_OFFER_SLOT');
    }

    const dailyOffers = await this.getDailyOffers(userId, now);
    const offer = dailyOffers.offers.find((o) => o.slotIndex === slotIndex);
    if (!offer) throw new Error('INVALID_DAILY_OFFER_SLOT');
    if (offer.claimed) throw new Error('DAILY_OFFER_ALREADY_CLAIMED');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const key = idempotencyKey ?? `daily_offer_${userId}_${dailyOffers.dateKey}_s${slotIndex}`;
    if (offer.costCurrency !== 'free' && offer.costAmount > 0) {
      await this.wallet.debit({
        externalUserId: user.externalId,
        currency: offer.costCurrency,
        amount: offer.costAmount,
        idempotencyKey: `${key}:debit`,
        reason: `daily_offer_slot_${slotIndex}_${dailyOffers.dateKey}`,
      });
    }

    const currentClaimed =
      user.dailyOfferSeed === dailyOffers.dateKey
        ? parseNumberArray(user.claimedDailyOfferSlots)
        : [];
    const nextClaimed = Array.from(new Set([...currentClaimed, slotIndex])).sort((a, b) => a - b);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        dailyOfferSeed: dailyOffers.dateKey,
        claimedDailyOfferSlots: nextClaimed,
      },
    });

    if (offer.rewardGold && offer.rewardGold > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: offer.rewardGold,
        idempotencyKey: `${key}:gold`,
        reason: `daily_offer_reward_${dailyOffers.dateKey}_s${slotIndex}`,
      });
    }

    if (offer.rewardCharacterId && offer.rewardCards && offer.rewardRarity) {
      await this.economyService.grantCardDrop(
        userId,
        offer.rewardCharacterId,
        offer.rewardRarity,
        offer.rewardCards,
      );
    }

    const [updatedOffers, profile] = await Promise.all([
      this.getDailyOffers(userId, now),
      this.economyService.getUserProfile(userId),
    ]);

    return {
      offer: updatedOffers.offers[slotIndex]!,
      dailyOffers: updatedOffers,
      profile,
    };
  }

  public async getCosmeticsState(userId: string): Promise<CosmeticsStateDTO> {
    const [user, ownedRows] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { equippedFrameId: true, equippedStickerIds: true },
      }),
      this.prisma.userCosmetic.findMany({
        where: { userId },
        select: { cosmeticId: true },
      }),
    ]);
    if (!user) throw new Error('USER_NOT_FOUND');

    const ownedSet = new Set<string>(ownedRows.map((r) => r.cosmeticId));
    for (const f of AVATAR_FRAMES) {
      if (f.unlockedByDefault) ownedSet.add(f.id);
    }
    for (const s of STICKERS) {
      if (s.unlockedByDefault) ownedSet.add(s.id);
    }

    const equippedFrameId = user.equippedFrameId || DEFAULT_EQUIPPED_FRAME_ID;
    const equippedStickerIds = parseStringArray(
      user.equippedStickerIds,
      DEFAULT_EQUIPPED_STICKER_IDS,
    );
    const equippedStickerSet = new Set(equippedStickerIds);

    return {
      equippedFrameId,
      equippedStickerIds,
      ownedCosmeticIds: Array.from(ownedSet),
      frames: AVATAR_FRAMES.map((f) => ({
        ...f,
        owned: ownedSet.has(f.id),
        equipped: f.id === equippedFrameId,
      })),
      stickers: STICKERS.map((s) => ({
        ...s,
        owned: ownedSet.has(s.id),
        equipped: equippedStickerSet.has(s.id),
      })),
    };
  }

  public async purchaseCosmetic(
    userId: string,
    cosmeticId: string,
    idempotencyKey?: string,
  ): Promise<{ cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }> {
    const frameDef = AVATAR_FRAME_BY_ID.get(cosmeticId);
    const stickerDef = STICKER_BY_ID.get(cosmeticId);
    const def = frameDef ?? stickerDef;
    if (!def) throw new Error('COSMETIC_NOT_FOUND');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    if (def.unlockedByDefault) {
      throw new Error('COSMETIC_ALREADY_OWNED');
    }

    const existing = await this.prisma.userCosmetic.findUnique({
      where: { userId_cosmeticId: { userId, cosmeticId } },
    });
    if (existing) {
      throw new Error('COSMETIC_ALREADY_OWNED');
    }

    const key = idempotencyKey ?? `cosmetic_${userId}_${cosmeticId}_${randomUUID().slice(0, 6)}`;
    await this.wallet.debit({
      externalUserId: user.externalId,
      currency: 'crystals',
      amount: def.priceCrystals,
      idempotencyKey: key,
      reason: `purchase_cosmetic_${cosmeticId}`,
      metadata: { cosmeticId, category: def.category },
    });

    await this.prisma.userCosmetic.create({
      data: {
        userId,
        cosmeticId: def.id,
        category: def.category,
      },
    });

    const [cosmetics, profile] = await Promise.all([
      this.getCosmeticsState(userId),
      this.economyService.getUserProfile(userId),
    ]);

    return { cosmetics, profile };
  }

  public async equipFrame(
    userId: string,
    frameId: string,
  ): Promise<{ cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }> {
    const def = AVATAR_FRAME_BY_ID.get(frameId);
    if (!def) throw new Error('COSMETIC_NOT_FOUND');

    if (!def.unlockedByDefault) {
      const owned = await this.prisma.userCosmetic.findUnique({
        where: { userId_cosmeticId: { userId, cosmeticId: frameId } },
      });
      if (!owned) throw new Error('COSMETIC_NOT_OWNED');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { equippedFrameId: frameId },
    });

    const [cosmetics, profile] = await Promise.all([
      this.getCosmeticsState(userId),
      this.economyService.getUserProfile(userId),
    ]);

    return { cosmetics, profile };
  }

  public async equipStickers(
    userId: string,
    stickerIds: string[],
  ): Promise<{ cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }> {
    const unique = Array.from(new Set(stickerIds)).slice(0, 6);
    if (unique.length === 0) throw new Error('INVALID_STICKER_LIST');

    const ownedRows = await this.prisma.userCosmetic.findMany({
      where: { userId, category: 'sticker' },
      select: { cosmeticId: true },
    });
    const ownedSet = new Set(ownedRows.map((r) => r.cosmeticId));

    for (const id of unique) {
      const def = STICKER_BY_ID.get(id);
      if (!def) throw new Error('COSMETIC_NOT_FOUND');
      if (!def.unlockedByDefault && !ownedSet.has(id)) {
        throw new Error('COSMETIC_NOT_OWNED');
      }
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { equippedStickerIds: unique },
    });

    const [cosmetics, profile] = await Promise.all([
      this.getCosmeticsState(userId),
      this.economyService.getUserProfile(userId),
    ]);

    return { cosmetics, profile };
  }
}
