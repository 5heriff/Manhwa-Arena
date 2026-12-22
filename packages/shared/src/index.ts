import rawCharactersCatalog from '../data/characters.json' with { type: 'json' };
import rawPveStagesCatalog from '../data/pve_stages.json' with { type: 'json' };
import rawSeasonPassCatalog from '../data/season_pass.json' with { type: 'json' };
import rawCosmeticsCatalog from '../data/cosmetics.json' with { type: 'json' };
import type { CharacterDef, FactionId } from './types/combat.js';
import type { CharactersCatalog, FactionDef } from './types/catalog.js';
import type { PveStageDef, PveStagesCatalog } from './types/economy.js';
import type { SeasonPassCatalog } from './types/retention.js';
import type {
  ArenaThemeDef,
  AvatarFrameDef,
  BannerDef,
  ChatStyleDef,
  CollectorAvatarDef,
  CosmeticsCatalog,
  FinisherVfxDef,
  ProfileBadgeDef,
  ProfileSkinDef,
  ShowcaseAuraDef,
  StickerDef,
  TitleDef,
} from './types/shop.js';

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
export const BANNERS: readonly BannerDef[] = COSMETICS_CATALOG.banners;
export const TITLES: readonly TitleDef[] = COSMETICS_CATALOG.titles;
export const CHAT_STYLES: readonly ChatStyleDef[] = COSMETICS_CATALOG.chatStyles;
export const FINISHER_VFXS: readonly FinisherVfxDef[] = COSMETICS_CATALOG.finisherVfxs;
export const ARENA_THEMES: readonly ArenaThemeDef[] = COSMETICS_CATALOG.arenaThemes;
export const COLLECTOR_AVATARS: readonly CollectorAvatarDef[] =
  COSMETICS_CATALOG.collectorAvatars ?? [];
export const SHOWCASE_AURAS: readonly ShowcaseAuraDef[] =
  COSMETICS_CATALOG.showcaseAuras ?? [];
export const PROFILE_BADGES: readonly ProfileBadgeDef[] =
  COSMETICS_CATALOG.profileBadges ?? [];
export const PROFILE_SKINS: readonly ProfileSkinDef[] =
  COSMETICS_CATALOG.profileSkins ?? [];

export const AVATAR_FRAME_BY_ID: ReadonlyMap<string, AvatarFrameDef> = new Map(
  AVATAR_FRAMES.map((frame) => [frame.id, frame]),
);

export const STICKER_BY_ID: ReadonlyMap<string, StickerDef> = new Map(
  STICKERS.map((sticker) => [sticker.id, sticker]),
);

export const BANNER_BY_ID: ReadonlyMap<string, BannerDef> = new Map(
  BANNERS.map((item) => [item.id, item]),
);

export const TITLE_BY_ID: ReadonlyMap<string, TitleDef> = new Map(
  TITLES.map((item) => [item.id, item]),
);

export const CHAT_STYLE_BY_ID: ReadonlyMap<string, ChatStyleDef> = new Map(
  CHAT_STYLES.map((item) => [item.id, item]),
);

export const FINISHER_VFX_BY_ID: ReadonlyMap<string, FinisherVfxDef> = new Map(
  FINISHER_VFXS.map((item) => [item.id, item]),
);

export const ARENA_THEME_BY_ID: ReadonlyMap<string, ArenaThemeDef> = new Map(
  ARENA_THEMES.map((item) => [item.id, item]),
);

export const COLLECTOR_AVATAR_BY_ID: ReadonlyMap<string, CollectorAvatarDef> = new Map(
  COLLECTOR_AVATARS.map((item) => [item.id, item]),
);

export const SHOWCASE_AURA_BY_ID: ReadonlyMap<string, ShowcaseAuraDef> = new Map(
  SHOWCASE_AURAS.map((item) => [item.id, item]),
);

export const PROFILE_BADGE_BY_ID: ReadonlyMap<string, ProfileBadgeDef> = new Map(
  PROFILE_BADGES.map((item) => [item.id, item]),
);

export const PROFILE_SKIN_BY_ID: ReadonlyMap<string, ProfileSkinDef> = new Map(
  PROFILE_SKINS.map((item) => [item.id, item]),
);

export const DEFAULT_EQUIPPED_FRAME_ID = 'frame_default';
export const DEFAULT_BANNER_ID = 'banner_default';
export const DEFAULT_TITLE_ID = 'title_rookie';
export const DEFAULT_CHAT_STYLE_ID = 'chat_default';
export const DEFAULT_FINISHER_VFX_ID = 'vfx_default';
export const DEFAULT_ARENA_THEME_ID = 'theme_default';
export const DEFAULT_SHOWCASE_AURA_ID = 'aura_default';
export const DEFAULT_PROFILE_SKIN_ID = 'skin_default';
export const MAX_EQUIPPED_BADGES = 3;
export const DEFAULT_EQUIPPED_STICKER_IDS: readonly string[] = [
  'ez_win',
  'smile',
  'taunt',
  'shock',
  'respect',
  'gg',
];
