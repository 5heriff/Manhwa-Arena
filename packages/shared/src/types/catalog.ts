import type { CharacterDef, FactionId, RarityId } from './combat.js';

export type SynergyStat = 'hp' | 'atk' | 'def' | 'critRate';

export interface FactionSynergyTier {
  stat: SynergyStat;
  bonusPercent: number;
}

export interface FactionDef {
  id: FactionId;
  nameFa: string;
  synergy: {
    twoUnits: FactionSynergyTier;
    threeUnits: FactionSynergyTier;
  };
}

export interface RarityDef {
  nameFa: string;
  startLevel: number;
  maxLevel: number;
}

export interface CharactersCatalog {
  version: string;
  factions: FactionDef[];
  rarities: Record<RarityId, RarityDef>;
  characters: CharacterDef[];
}
