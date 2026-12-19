import rawCharactersCatalog from '../data/characters.json' with { type: 'json' };
import type { CharacterDef, FactionId } from './types/combat.js';
import type { CharactersCatalog, FactionDef } from './types/catalog.js';

export * from './types/index.js';
export * from './constants/index.js';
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
