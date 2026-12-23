import type { ChestType } from '@manhwa-arena/shared';

const ASSETS_BASE = '/assets';

export function getCharacterStandUrl(characterId: string): string {
  return `${ASSETS_BASE}/characters/${characterId}/stand.webp`;
}

export function getCharacterPortraitUrl(characterId: string): string {
  return `${ASSETS_BASE}/characters/${characterId}/portrait.webp`;
}

export function getCharacterUltPanelUrl(characterId: string): string {
  return `${ASSETS_BASE}/characters/${characterId}/ult_panel.webp`;
}

export function getSkillIconUrl(skillId: string): string {
  return `${ASSETS_BASE}/skills/${skillId}.webp`;
}

export function getChestImageUrl(chestType: ChestType | string): string {
  return `${ASSETS_BASE}/ui/chest_${chestType}.webp`;
}

export function getEmoteUrl(emoteId: string): string {
  return `${ASSETS_BASE}/emotes/${emoteId}.webp`;
}

export function getLeagueEmblemUrl(leagueId: string): string {
  return `${ASSETS_BASE}/leagues/${leagueId}.webp`;
}

export type BackgroundName = 'arena_default' | 'lobby_bg';

export function getBackgroundUrl(name: BackgroundName): string {
  return `${ASSETS_BASE}/backgrounds/${name}.webp`;
}

export function getBgmUrl(name: string): string {
  return `${ASSETS_BASE}/audio/bgm/${name}.aud`;
}

export function getSfxUrl(name: string): string {
  return `${ASSETS_BASE}/audio/sfx/${name}.aud`;
}
