import rawCharactersCatalog from '../data/characters.json' with { type: 'json' };
import rawPveStagesCatalog from '../data/pve_stages.json' with { type: 'json' };
import rawSeasonPassCatalog from '../data/season_pass.json' with { type: 'json' };
import rawCosmeticsCatalog from '../data/cosmetics.json' with { type: 'json' };
import type { CharacterDef, FactionId } from './types/combat.js';
import type { CharactersCatalog, FactionDef } from './types/catalog.js';
import type { PveStageDef, PveStagesCatalog } from './types/economy.js';
import type { SeasonPassCatalog } from './types/retention.js';
import type { AvatarFrameDef, CosmeticsCatalog, StickerDef } from './types/shop.js';

export * from './types/index.js';
export * from './constants/index.js';
export * from './constants/leagues.js';
export * from './utils/synergy.js';

export const CHARACTERS_CATALOG: CharactersCatalog =
  rawCharactersCatalog as unknown as CharactersCatalog;

export const CHARACTERS: readonly CharacterDef[] = CHARACTERS_CATALOG.characters;

export const FACTIONS: readonly FactionDef[] = CHARACTERS_CATALOG.factions;

export const CHARACTER_BY_ID: ReadonlyMap<string, CharacterDef> = new Map(
  CHARACTERS.map((character) => [character.id, character]),
);

export const FACTION_BY_ID: ReadonlyMap<FactionId, FactionDef> = new Map(
  FACTIONS.map((faction) => [faction.id, faction]),
);

export const PVE_STAGES_CATALOG: PveStagesCatalog =
  rawPveStagesCatalog as unknown as PveStagesCatalog;

export const PVE_STAGES: readonly PveStageDef[] = PVE_STAGES_CATALOG.stages;

export const PVE_STAGE_BY_NUMBER: ReadonlyMap<number, PveStageDef> = new Map(
  PVE_STAGES.map((stage) => [stage.stage, stage]),
);

export const SEASON_PASS_CATALOG: SeasonPassCatalog =
  rawSeasonPassCatalog as unknown as SeasonPassCatalog;

export const COSMETICS_CATALOG: CosmeticsCatalog =
  rawCosmeticsCatalog as unknown as CosmeticsCatalog;

export const AVATAR_FRAMES: readonly AvatarFrameDef[] = COSMETICS_CATALOG.frames;
export const STICKERS: readonly StickerDef[] = COSMETICS_CATALOG.stickers;

export const AVATAR_FRAME_BY_ID: ReadonlyMap<string, AvatarFrameDef> = new Map(
  AVATAR_FRAMES.map((frame) => [frame.id, frame]),
);

export const STICKER_BY_ID: ReadonlyMap<string, StickerDef> = new Map(
  STICKERS.map((sticker) => [sticker.id, sticker]),
);

export const DEFAULT_EQUIPPED_FRAME_ID = 'frame_default';
export const DEFAULT_EQUIPPED_STICKER_IDS: readonly string[] = [
  'arise',
  'smile',
  'taunt',
  'shock',
  'respect',
  'gg',
];
