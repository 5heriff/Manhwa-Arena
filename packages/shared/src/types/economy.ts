import type { FactionId, RarityId } from './combat.js';
import type { SynergyStat } from './catalog.js';

export type ChestType = 'silver' | 'gold' | 'epic' | 'legendary';
export type ChestStatus = 'locked' | 'unlocking' | 'ready';
export type MatchMode = 'pvp' | 'bot' | 'practice' | 'pve';
export type WalletCurrency = 'gold' | 'crystals' | 'toman_mock';

export interface UserCharacterDTO {
  characterId: string;
  level: number;
  cardsCount: number;
  maxLevel: number;
  upgradeCostGold: number | null;
  upgradeCardsRequired: number | null;
  canUpgrade: boolean;
}

export interface UserChestDTO {
  id: string;
  slotIndex: number; // 0..3
  chestType: ChestType;
  status: ChestStatus;
  unlockStartAt: string | null;
  durationSec: number;
  remainingSec: number;
  instantOpenCrystalCost: number;
}

export interface TeamSynergyDTO {
  factionId: FactionId;
  factionNameFa: string;
  count: number;
  stat: SynergyStat;
  bonusPercent: number;
}

export interface PveStageEnemyDef {
  characterId: string;
  level: number;
}

export interface PveStageRewardDef {
  gold: number;
  crystals?: number;
  chestType?: ChestType;
}

export interface PveStageDef {
  stage: number;
  id: string;
  titleFa: string;
  subtitleFa: string;
  descriptionFa: string;
  enemyNameFa: string;
  enemyLevel: number;
  isBoss: boolean;
  enemies: PveStageEnemyDef[];
  rewards: PveStageRewardDef;
}

export interface PveStagesCatalog {
  version: string;
  stages: PveStageDef[];
}

export interface UserProfileDTO {
  id: string;
  externalId: string;
  username: string;
  trophies: number;
  gold: number;
  crystals: number;
  chestCycleIndex: number;
  totalMatchesPlayed: number;
  pveMaxStageUnlocked: number;
  equippedFrameId?: string;
  equippedStickerIds?: string[];
  characters: UserCharacterDTO[];
  deck: string[]; // 3 characterIds ordered by slotIndex
  chests: UserChestDTO[];
  activeSynergy: TeamSynergyDTO | null;
  teamLevelSum: number;
}

export interface ChestCardDropDTO {
  characterId: string;
  rarity: RarityId;
  cardsAdded: number;
  isNewUnlock: boolean;
  newLevel: number;
  totalCards: number;
}

export interface ChestRewardDTO {
  chestType: ChestType;
  goldEarned: number;
  crystalsSpent: number;
  cards: ChestCardDropDTO[];
}

export interface MatchRewardDTO {
  matchId: string;
  mode: MatchMode;
  won: boolean;
  trophyDelta: number;
  newTrophies: number;
  goldEarned: number;
  newGold: number;
  crystalsEarned?: number;
  newCrystals?: number;
  chestAwarded: {
    slotIndex: number;
    chestType: ChestType;
    durationSec: number;
  } | null;
  chestSlotsFull: boolean;
  totalMatchesPlayed: number;
  chestCycleIndex: number;
  pveStage?: number;
  pveMaxStageUnlocked?: number;
  pveStageUnlockedNext?: boolean;
}

export interface ShopItemDTO {
  id: string;
  category: 'crystals' | 'gold' | 'chest';
  titleFa: string;
  descriptionFa: string;
  icon: string;
  costCurrency: WalletCurrency;
  costAmount: number;
  rewardGold?: number;
  rewardCrystals?: number;
  rewardChestType?: ChestType;
  badgeFa?: string;
}

export interface TransactionDTO {
  id: string;
  idempotencyKey: string;
  type: 'debit' | 'credit';
  currency: WalletCurrency;
  amount: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}
