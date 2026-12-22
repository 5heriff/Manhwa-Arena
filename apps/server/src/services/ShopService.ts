import {
  ARENA_THEMES,
  ARENA_THEME_BY_ID,
  AVATAR_FRAMES,
  AVATAR_FRAME_BY_ID,
  BANNERS,
  BANNER_BY_ID,
  CHARACTERS,
  CHAT_STYLES,
  CHAT_STYLE_BY_ID,
  COLLECTOR_AVATARS,
  COLLECTOR_AVATAR_BY_ID,
  DEFAULT_ARENA_THEME_ID,
  DEFAULT_BANNER_ID,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  DEFAULT_FINISHER_VFX_ID,
  DEFAULT_PROFILE_SKIN_ID,
  DEFAULT_SHOWCASE_AURA_ID,
  DEFAULT_TITLE_ID,
  FINISHER_VFXS,
  FINISHER_VFX_BY_ID,
  PROFILE_BADGES,
  PROFILE_BADGE_BY_ID,
  PROFILE_SKINS,
  PROFILE_SKIN_BY_ID,
  SHOWCASE_AURAS,
  SHOWCASE_AURA_BY_ID,
  STICKERS,
  STICKER_BY_ID,
  TITLES,
  TITLE_BY_ID,
  type CosmeticsStateDTO,
  type DailyOfferDTO,
  type DailyOffersResponseDTO,
  type ProfileBadgeDef,
  type TitleDef,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from './EconomyService.js';
import { getEndOfUtcDay } from './QuestService.js';
import { getUtcDateKey } from './AdRewardService.js';

export const DAILY_OFFER_SLOT_COUNT = 4;
export const DAILY_OFFER_FREE_GOLD = 45;
export const DAILY_OFFER_FREE_COMMON_CARDS = 2;
export const DAILY_OFFER_COMMON_PACK_CARDS = 4;
export const DAILY_OFFER_COMMON_PACK_GOLD = 100;
export const DAILY_OFFER_RARE_PACK_CARDS = 2;
export const DAILY_OFFER_RARE_PACK_GOLD = 160;
export const DAILY_OFFER_EPIC_PACK_CARDS = 1;
export const DAILY_OFFER_EPIC_PACK_GOLD = 450;
export const DAILY_OFFER_EPIC_PACK_CRYSTALS = 30;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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
  ownedCharacterIds: readonly string[] = [],
): DailyOfferDTO[] {
  const claimedSet = new Set(claimedSlots);
  const ownedSet = new Set(ownedCharacterIds);

  const commons = CHARACTERS.filter((c) => c.rarity === 'common');
  const rares = CHARACTERS.filter((c) => c.rarity === 'rare');
  const epics = CHARACTERS.filter((c) => c.rarity === 'epic');
  const ownedCommons = commons.filter((c) => ownedSet.has(c.id));

  const slot0Seed = hashString(`${userId}:${dateKey}:slot0`);
  const freeIsGold = ownedCommons.length === 0 || slot0Seed % 2 === 0;
  const freeChar =
    ownedCommons.length > 0
      ? ownedCommons[hashString(`${userId}:${dateKey}:slot0_char`) % ownedCommons.length]!
      : undefined;

  const slot0: DailyOfferDTO =
    freeIsGold || !freeChar
      ? {
          slotIndex: 0,
          kind: 'free_gift',
          titleFa: 'هدیه روزانه سکه',
          descriptionFa: '۴۵ سکه طلای رایگان برای ورود امروز.',
          costCurrency: 'free',
          costAmount: 0,
          rewardGold: DAILY_OFFER_FREE_GOLD,
          claimed: claimedSet.has(0),
        }
      : {
          slotIndex: 0,
          kind: 'free_gift',
          titleFa: `۲ کارت رایگان ${freeChar.nameFa}`,
          descriptionFa: 'هدیه روزانه ورود از قهرمانان معمولی شما.',
          costCurrency: 'free',
          costAmount: 0,
          rewardCharacterId: freeChar.id,
          rewardCards: DAILY_OFFER_FREE_COMMON_CARDS,
          rewardRarity: 'common',
          claimed: claimedSet.has(0),
        };

  const slot1Pool =
    commons.length > 1 && !freeIsGold && freeChar
      ? commons.filter((c) => c.id !== freeChar.id)
      : commons;
  const slot1Char =
    slot1Pool[hashString(`${userId}:${dateKey}:slot1`) % Math.max(1, slot1Pool.length)] ??
    commons[0]!;

  const slot1: DailyOfferDTO = {
    slotIndex: 1,
    kind: 'card_pack',
    titleFa: `بسته ۴ کارتی ${slot1Char.nameFa}`,
    descriptionFa: '۴ کارت معمولی با پیشنهاد روزانه فروشگاه.',
    costCurrency: 'gold',
    costAmount: DAILY_OFFER_COMMON_PACK_GOLD,
    rewardCharacterId: slot1Char.id,
    rewardCards: DAILY_OFFER_COMMON_PACK_CARDS,
    rewardRarity: 'common',
    claimed: claimedSet.has(1),
  };

  const slot2Char =
    rares[hashString(`${userId}:${dateKey}:slot2`) % Math.max(1, rares.length)] ?? rares[0]!;

  const slot2: DailyOfferDTO = {
    slotIndex: 2,
    kind: 'card_pack',
    titleFa: `بسته ۲ کارتی ${slot2Char.nameFa}`,
    descriptionFa: '۲ کارت نادر با پیشنهاد تخفیف‌دار روزانه.',
    costCurrency: 'gold',
    costAmount: DAILY_OFFER_RARE_PACK_GOLD,
    rewardCharacterId: slot2Char.id,
    rewardCards: DAILY_OFFER_RARE_PACK_CARDS,
    rewardRarity: 'rare',
    claimed: claimedSet.has(2),
  };

  const slot3Char =
    epics[hashString(`${userId}:${dateKey}:slot3`) % Math.max(1, epics.length)] ?? epics[0]!;

  const slot3: DailyOfferDTO = {
    slotIndex: 3,
    kind: 'card_pack',
    titleFa: `کارت ویژه ${slot3Char.nameFa}`,
    descriptionFa: 'پیشنهاد ویژه حماسی امروز با کریستال.',
    costCurrency: 'crystals',
    costAmount: DAILY_OFFER_EPIC_PACK_CRYSTALS,
    rewardCharacterId: slot3Char.id,
    rewardCards: DAILY_OFFER_EPIC_PACK_CARDS,
    rewardRarity: 'epic',
    claimed: claimedSet.has(3),
  };

  return [slot0, slot1, slot2, slot3];
}

function isTitleConditionMet(
  def: TitleDef,
  stats: { trophies: number; tournamentBestWins: number },
): boolean {
  if (!def.unlockCondition) return false;
  if (def.unlockCondition.type === 'trophies') {
    return stats.trophies >= def.unlockCondition.value;
  }
  if (def.unlockCondition.type === 'tournament_wins') {
    return stats.tournamentBestWins >= def.unlockCondition.value;
  }
  return false;
}

function isProfileBadgeConditionMet(
  def: ProfileBadgeDef,
  stats: { tournamentChampionships: number },
): boolean {
  if (!def.unlockCondition) return false;
  if (def.unlockCondition.type === 'tournament_championships') {
    return stats.tournamentChampionships >= def.unlockCondition.value;
  }
  return false;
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
    const [user, ownedRows] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, dailyOfferSeed: true, claimedDailyOfferSlots: true },
      }),
      this.prisma.userCharacter.findMany({
        where: { userId },
        select: { characterId: true },
      }),
    ]);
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

    const ownedCharacterIds = ownedRows.map((r) => r.characterId);

    return {
      dateKey,
      resetsAt: getEndOfUtcDay(now).toISOString(),
      offers: generateDailyOffersForDate(userId, dateKey, claimedSlots, ownedCharacterIds),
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
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= DAILY_OFFER_SLOT_COUNT) {
      throw new Error('INVALID_DAILY_OFFER_SLOT');
    }

    const dateKey = getUtcDateKey(now);

    // قفل اتمیک اسلات داخل تراکنش Prisma برای جلوگیری از دریافت تکراری و Race Condition
    const locked = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('USER_NOT_FOUND');

      const ownedRows = await tx.userCharacter.findMany({
        where: { userId },
        select: { characterId: true },
      });

      const currentClaimed =
        user.dailyOfferSeed === dateKey ? parseNumberArray(user.claimedDailyOfferSlots) : [];
      if (currentClaimed.includes(slotIndex)) {
        throw new Error('DAILY_OFFER_ALREADY_CLAIMED');
      }

      const offers = generateDailyOffersForDate(
        userId,
        dateKey,
        currentClaimed,
        ownedRows.map((r) => r.characterId),
      );
      const offer = offers.find((o) => o.slotIndex === slotIndex);
      if (!offer) throw new Error('INVALID_DAILY_OFFER_SLOT');
      if (offer.claimed) throw new Error('DAILY_OFFER_ALREADY_CLAIMED');

      // پیش‌بررسی موجودی پیش از قفل کردن اسلات
      if (offer.costCurrency === 'gold' && user.gold < offer.costAmount) {
        throw new Error('INSUFFICIENT_GOLD');
      }
      if (offer.costCurrency === 'crystals' && user.crystals < offer.costAmount) {
        throw new Error('INSUFFICIENT_CRYSTALS');
      }

      const nextClaimed = Array.from(new Set([...currentClaimed, slotIndex])).sort((a, b) => a - b);

      const lockResult = await tx.user.updateMany({
        where: {
          id: userId,
          ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
        },
        data: {
          dailyOfferSeed: dateKey,
          claimedDailyOfferSlots: nextClaimed,
        },
      });

      if (lockResult.count === 0) {
        throw new Error('DAILY_OFFER_ALREADY_CLAIMED');
      }

      return { user, offer };
    });

    const { user, offer } = locked;
    const key = idempotencyKey ?? `daily_offer_${userId}_${dateKey}_s${slotIndex}`;

    if (offer.costCurrency !== 'free' && offer.costAmount > 0) {
      try {
        await this.wallet.debit({
          externalUserId: user.externalId,
          currency: offer.costCurrency,
          amount: offer.costAmount,
          idempotencyKey: `${key}:debit`,
          reason: `daily_offer_slot_${slotIndex}_${dateKey}`,
        });
      } catch (err) {
        // در صورت خطای کسر کیف پول، قفل اسلات آزاد می‌شود تا کاربر متضرر نشود
        await this.prisma.$transaction(async (tx) => {
          const fresh = await tx.user.findUnique({
            where: { id: userId },
            select: { dailyOfferSeed: true, claimedDailyOfferSlots: true },
          });
          if (fresh && fresh.dailyOfferSeed === dateKey) {
            const rolledBack = parseNumberArray(fresh.claimedDailyOfferSlots).filter(
              (s) => s !== slotIndex,
            );
            await tx.user.update({
              where: { id: userId },
              data: { claimedDailyOfferSlots: rolledBack },
            });
          }
        });
        throw err;
      }
    }

    if (offer.rewardGold && offer.rewardGold > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: offer.rewardGold,
        idempotencyKey: `${key}:gold`,
        reason: `daily_offer_reward_${dateKey}_s${slotIndex}`,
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
        select: {
          equippedFrameId: true,
          equippedStickerIds: true,
          bannerId: true,
          titleId: true,
          chatStyleId: true,
          finisherVfxId: true,
          arenaThemeId: true,
          collectorAvatarId: true,
          showcaseAuraId: true,
          profileSkinId: true,
          equippedBadges: true,
          trophies: true,
          tournamentBestWins: true,
          tournamentChampionships: true,
        },
      }),
      this.prisma.userCosmetic.findMany({
        where: { userId },
        select: { cosmeticId: true },
      }),
    ]);
    if (!user) throw new Error('USER_NOT_FOUND');

    const stats = {
      trophies: user.trophies ?? 0,
      tournamentBestWins: user.tournamentBestWins ?? 0,
      tournamentChampionships: user.tournamentChampionships ?? 0,
    };

    const ownedSet = new Set<string>(ownedRows.map((r) => r.cosmeticId));
    for (const f of AVATAR_FRAMES) {
      if (f.unlockedByDefault) ownedSet.add(f.id);
    }
    for (const s of STICKERS) {
      if (s.unlockedByDefault) ownedSet.add(s.id);
    }
    for (const b of BANNERS) {
      if (b.unlockedByDefault) ownedSet.add(b.id);
    }
    for (const t of TITLES) {
      if (t.unlockedByDefault || isTitleConditionMet(t, stats)) ownedSet.add(t.id);
    }
    for (const c of CHAT_STYLES) {
      if (c.unlockedByDefault) ownedSet.add(c.id);
    }
    for (const v of FINISHER_VFXS) {
      if (v.unlockedByDefault) ownedSet.add(v.id);
    }
    for (const a of ARENA_THEMES) {
      if (a.unlockedByDefault) ownedSet.add(a.id);
    }
    for (const av of COLLECTOR_AVATARS) {
      if (av.unlockedByDefault) ownedSet.add(av.id);
    }
    for (const au of SHOWCASE_AURAS) {
      if (au.unlockedByDefault) ownedSet.add(au.id);
    }
    for (const bd of PROFILE_BADGES) {
      if (bd.unlockedByDefault || isProfileBadgeConditionMet(bd, stats)) ownedSet.add(bd.id);
    }
    for (const sk of PROFILE_SKINS) {
      if (sk.unlockedByDefault) ownedSet.add(sk.id);
    }

    const equippedFrameId = user.equippedFrameId || DEFAULT_EQUIPPED_FRAME_ID;
    const equippedStickerIds = parseStringArray(
      user.equippedStickerIds,
      DEFAULT_EQUIPPED_STICKER_IDS,
    ).filter((id) => ownedSet.has(id));
    const equippedStickerSet = new Set(equippedStickerIds);
    const bannerId = user.bannerId || DEFAULT_BANNER_ID;
    const titleId = user.titleId || DEFAULT_TITLE_ID;
    const chatStyleId = user.chatStyleId || DEFAULT_CHAT_STYLE_ID;
    const finisherVfxId = user.finisherVfxId || DEFAULT_FINISHER_VFX_ID;
    const arenaThemeId = user.arenaThemeId || DEFAULT_ARENA_THEME_ID;
    const collectorAvatarId = user.collectorAvatarId ?? null;
    const showcaseAuraId = user.showcaseAuraId || DEFAULT_SHOWCASE_AURA_ID;
    const profileSkinId = user.profileSkinId || DEFAULT_PROFILE_SKIN_ID;
    const equippedBadges = Array.isArray(user.equippedBadges)
      ? user.equippedBadges.filter((v): v is string => typeof v === 'string' && v.length > 0)
      : [];
    const equippedBadgeSet = new Set(equippedBadges);

    return {
      equippedFrameId,
      equippedStickerIds,
      bannerId,
      titleId,
      chatStyleId,
      finisherVfxId,
      arenaThemeId,
      collectorAvatarId,
      showcaseAuraId,
      profileSkinId,
      equippedBadges,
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
      banners: BANNERS.map((b) => ({
        ...b,
        owned: ownedSet.has(b.id),
        equipped: b.id === bannerId,
      })),
      titles: TITLES.map((t) => ({
        ...t,
        owned: ownedSet.has(t.id),
        equipped: t.id === titleId,
        unlockMet: t.unlockCondition ? isTitleConditionMet(t, stats) : undefined,
      })),
      chatStyles: CHAT_STYLES.map((c) => ({
        ...c,
        owned: ownedSet.has(c.id),
        equipped: c.id === chatStyleId,
      })),
      finisherVfxs: FINISHER_VFXS.map((v) => ({
        ...v,
        owned: ownedSet.has(v.id),
        equipped: v.id === finisherVfxId,
      })),
      arenaThemes: ARENA_THEMES.map((a) => ({
        ...a,
        owned: ownedSet.has(a.id),
        equipped: a.id === arenaThemeId,
      })),
      collectorAvatars: COLLECTOR_AVATARS.map((av) => ({
        ...av,
        owned: ownedSet.has(av.id),
        equipped: av.id === collectorAvatarId,
      })),
      showcaseAuras: SHOWCASE_AURAS.map((au) => ({
        ...au,
        owned: ownedSet.has(au.id),
        equipped: au.id === showcaseAuraId,
      })),
      profileBadges: PROFILE_BADGES.map((bd) => ({
        ...bd,
        owned: ownedSet.has(bd.id),
        equipped: equippedBadgeSet.has(bd.id),
        unlockMet: bd.unlockCondition ? isProfileBadgeConditionMet(bd, stats) : undefined,
      })),
      profileSkins: PROFILE_SKINS.map((sk) => ({
        ...sk,
        owned: ownedSet.has(sk.id),
        equipped: sk.id === profileSkinId,
      })),
    };
  }

  public async purchaseCosmetic(
    userId: string,
    cosmeticId: string,
    idempotencyKey?: string,
  ): Promise<{ cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }> {
    const def =
      AVATAR_FRAME_BY_ID.get(cosmeticId) ??
      STICKER_BY_ID.get(cosmeticId) ??
      BANNER_BY_ID.get(cosmeticId) ??
      TITLE_BY_ID.get(cosmeticId) ??
      CHAT_STYLE_BY_ID.get(cosmeticId) ??
      FINISHER_VFX_BY_ID.get(cosmeticId) ??
      ARENA_THEME_BY_ID.get(cosmeticId) ??
      COLLECTOR_AVATAR_BY_ID.get(cosmeticId) ??
      SHOWCASE_AURA_BY_ID.get(cosmeticId) ??
      PROFILE_BADGE_BY_ID.get(cosmeticId) ??
      PROFILE_SKIN_BY_ID.get(cosmeticId);
    if (!def) throw new Error('COSMETIC_NOT_FOUND');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    if (def.unlockedByDefault) {
      throw new Error('COSMETIC_ALREADY_OWNED');
    }

    if ('unlockCondition' in def && def.unlockCondition && def.priceCrystals <= 0) {
      throw new Error('COSMETIC_UNLOCK_BY_ACHIEVEMENT_ONLY');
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
