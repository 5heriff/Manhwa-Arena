import type { RarityId } from './combat.js';
import type { WalletCurrency } from './economy.js';

export type CosmeticCategory = 'frame' | 'sticker';

export type AvatarFrameStyle =
  | 'stone'
  | 'shadow'
  | 'blossom'
  | 'flame'
  | 'lantern'
  | 'monarch';

export interface AvatarFrameDef {
  id: string;
  category: 'frame';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  style: AvatarFrameStyle;
}

export interface StickerDef {
  id: string;
  category: 'sticker';
  nameFa: string;
  labelFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
}

export interface CosmeticsCatalog {
  frames: AvatarFrameDef[];
  stickers: StickerDef[];
}

export interface DailyOfferDTO {
  slotIndex: number; // 0, 1, 2
  kind: 'free_gift' | 'card_pack';
  titleFa: string;
  descriptionFa: string;
  costCurrency: WalletCurrency | 'free';
  costAmount: number;
  discountPercent?: number;
  rewardGold?: number;
  rewardCharacterId?: string;
  rewardCards?: number;
  rewardRarity?: RarityId;
  claimed: boolean;
}

export interface DailyOffersResponseDTO {
  dateKey: string;
  resetsAt: string;
  offers: DailyOfferDTO[];
}

export interface CosmeticsStateDTO {
  equippedFrameId: string;
  equippedStickerIds: string[];
  ownedCosmeticIds: string[];
  frames: Array<AvatarFrameDef & { owned: boolean; equipped: boolean }>;
  stickers: Array<StickerDef & { owned: boolean; equipped: boolean }>;
}

export interface RewardedAdsConfig {
  enabled: boolean;
  dailyLimit: number;
  cooldownSec: number;
  chestTimeReduceSec: number;
  freeGoldReward: number;
}

export interface AdStatusDTO {
  enabled: boolean;
  dailyLimit: number;
  viewsToday: number;
  remainingToday: number;
  cooldownSec: number;
  cooldownRemainingSec: number;
  canWatch: boolean;
  chestTimeReduceSec: number;
  freeGoldReward: number;
}

export type AdPlacement = 'free_gold' | 'reduce_chest_time';

export interface AdWatchTokenDTO {
  token: string;
  placement: AdPlacement;
  durationSec: number;
  chestSlotIndex?: number;
  expiresAt: string;
}
