import type { RarityId } from './combat.js';
import type { WalletCurrency } from './economy.js';

export type CosmeticCategory =
  | 'frame'
  | 'avatar_frame'
  | 'sticker'
  | 'banner'
  | 'title'
  | 'chat_style'
  | 'finisher_vfx'
  | 'arena_theme'
  | 'collector_avatar'
  | 'showcase_aura'
  | 'profile_badge'
  | 'profile_skin';

export type AvatarFrameTier = 'base' | 'metallic' | 'legendary';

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
  tier?: AvatarFrameTier;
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

export type StickerAnimationPreset =
  | 'smirk'
  | 'shock'
  | 'gg'
  | 'sweat'
  | 'rage'
  | 'respect'
  | 'yawn'
  | 'laugh'
  | 'cry'
  | 'hype';

export interface StickerDef {
  id: string;
  category: 'sticker';
  nameFa: string;
  labelFa: string;
  calloutText: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  imageUrl: string;
  animationPreset: StickerAnimationPreset;
}

export interface BannerDef {
  id: string;
  category: 'banner';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  imageUrl?: string;
  gradientCss: string;
  accentColor: string;
  glowColor: string;
  style: 'default' | 'red_gate' | 'shadow_throne' | 'murim_storm' | 'seoul_night';
}

export interface TitleUnlockCondition {
  type: 'trophies' | 'tournament_wins';
  value: number;
  labelFa: string;
}

export interface TitleDef {
  id: string;
  category: 'title';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  unlockCondition?: TitleUnlockCondition;
  textColor: string;
  glowColor: string;
  badgeBg: string;
}

export interface ChatStyleDef {
  id: string;
  category: 'chat_style';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  nameColor: string;
  nameGlow: string;
  bubbleBg: string;
  bubbleBorder: string;
  style: 'default' | 'imperial_gold' | 'necromancer_violet' | 'frost_crystal' | 'murim_ink';
}

export interface FinisherVfxDef {
  id: string;
  category: 'finisher_vfx';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  style: 'default' | 'golden_slash' | 'abyss_burst' | 'azure_lightning' | 'crimson_seal';
}

export type ArenaWeatherEffect = 'none' | 'rain' | 'snow' | 'embers' | 'bamboo';

export interface ArenaThemeDef {
  id: string;
  category: 'arena_theme';
  tier?: 'weather' | 'luxury';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  backgroundImageUrl?: string;
  weatherEffect?: ArenaWeatherEffect;
  overlayGradient: string;
  ambientColor: string;
  particleColor: string;
  style:
    | 'default'
    | 'weather_rain'
    | 'weather_snow'
    | 'weather_embers'
    | 'frozen_dungeon'
    | 'misty_bamboo'
    | 'stormy_altar';
}

export interface CollectorAvatarDef {
  id: string;
  category: 'collector_avatar';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  imageUrl: string;
  accentColor: string;
  glowColor: string;
}

export interface ShowcaseAuraDef {
  id: string;
  category: 'showcase_aura';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  imageUrl?: string;
  gradientCss: string;
  accentColor: string;
  glowColor: string;
}

export interface ProfileBadgeUnlockCondition {
  type: 'tournament_championships';
  value: number;
  labelFa: string;
}

export interface ProfileBadgeDef {
  id: string;
  category: 'profile_badge';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  unlockCondition?: ProfileBadgeUnlockCondition;
  icon: string;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
}

export interface ProfileSkinDef {
  id: string;
  category: 'profile_skin';
  nameFa: string;
  descriptionFa: string;
  rarity: RarityId;
  priceCrystals: number;
  unlockedByDefault: boolean;
  cssClass: string;
  previewGradient: string;
  borderColor: string;
  accentColor: string;
  glowColor: string;
}

export interface CosmeticsCatalog {
  frames: AvatarFrameDef[];
  stickers: StickerDef[];
  banners: BannerDef[];
  titles: TitleDef[];
  chatStyles: ChatStyleDef[];
  finisherVfxs: FinisherVfxDef[];
  arenaThemes: ArenaThemeDef[];
  collectorAvatars: CollectorAvatarDef[];
  showcaseAuras: ShowcaseAuraDef[];
  profileBadges: ProfileBadgeDef[];
  profileSkins: ProfileSkinDef[];
}

export interface DailyOfferDTO {
  slotIndex: number; // 0, 1, 2, 3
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
  bannerId: string;
  titleId: string;
  chatStyleId: string;
  finisherVfxId: string;
  arenaThemeId: string;
  collectorAvatarId?: string | null;
  showcaseAuraId?: string;
  profileSkinId?: string;
  equippedBadges?: string[];
  ownedCosmeticIds: string[];
  frames: Array<AvatarFrameDef & { owned: boolean; equipped: boolean }>;
  stickers: Array<StickerDef & { owned: boolean; equipped: boolean }>;
  banners: Array<BannerDef & { owned: boolean; equipped: boolean }>;
  titles: Array<TitleDef & { owned: boolean; equipped: boolean; unlockMet?: boolean }>;
  chatStyles: Array<ChatStyleDef & { owned: boolean; equipped: boolean }>;
  finisherVfxs: Array<FinisherVfxDef & { owned: boolean; equipped: boolean }>;
  arenaThemes: Array<ArenaThemeDef & { owned: boolean; equipped: boolean }>;
  collectorAvatars: Array<CollectorAvatarDef & { owned: boolean; equipped: boolean }>;
  showcaseAuras: Array<ShowcaseAuraDef & { owned: boolean; equipped: boolean }>;
  profileBadges: Array<ProfileBadgeDef & { owned: boolean; equipped: boolean; unlockMet?: boolean }>;
  profileSkins: Array<ProfileSkinDef & { owned: boolean; equipped: boolean }>;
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
