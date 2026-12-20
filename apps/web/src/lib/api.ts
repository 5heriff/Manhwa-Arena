import type {
  AdPlacement,
  AdStatusDTO,
  AdWatchTokenDTO,
  ChestRewardDTO,
  CosmeticsStateDTO,
  DailyOfferDTO,
  DailyOffersResponseDTO,
  DailyQuestDTO,
  DailyQuestsResponseDTO,
  LeaderboardDTO,
  LeagueId,
  LeagueStatusDTO,
  RetentionBadgesDTO,
  SeasonPassClaimResultDTO,
  SeasonPassProgressDTO,
  SeasonPassTrack,
  ShopItemDTO,
  UserProfileDTO,
} from '@manhwa-arena/shared';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';

interface ApiErrorShape {
  ok: false;
  error?: string;
  messageFa?: string;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${SERVER_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json()) as T | ApiErrorShape;
  if (!res.ok) {
    const err = data as ApiErrorShape;
    throw new Error(err.messageFa ?? err.error ?? 'خطا در ارتباط با سرور');
  }
  return data as T;
}

export const api = {
  login: (username: string) =>
    request<{ ok: true; token: string; profile: UserProfileDTO }>('/api/auth/login', {
      method: 'POST',
      body: { username },
    }),

  getMe: (token: string) =>
    request<{ ok: true; profile: UserProfileDTO }>('/api/me', { token }),

  updateDeck: (token: string, characterIds: string[]) =>
    request<{ ok: true; profile: UserProfileDTO }>('/api/deck', {
      method: 'PUT',
      token,
      body: { characterIds },
    }),

  upgradeCharacter: (token: string, characterId: string) =>
    request<{ ok: true; profile: UserProfileDTO; newLevel: number }>(
      `/api/characters/${encodeURIComponent(characterId)}/upgrade`,
      {
        method: 'POST',
        token,
        body: {
          idempotencyKey: `upg_${characterId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        },
      },
    ),

  startChestUnlock: (token: string, slotIndex: number) =>
    request<{ ok: true; profile: UserProfileDTO }>(`/api/chests/${slotIndex}/start`, {
      method: 'POST',
      token,
    }),

  openChest: (token: string, slotIndex: number, instant = false) =>
    request<{ ok: true; reward: ChestRewardDTO; profile: UserProfileDTO }>(
      `/api/chests/${slotIndex}/open`,
      {
        method: 'POST',
        token,
        body: {
          instant,
          idempotencyKey: `open_${slotIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        },
      },
    ),

  getShop: () =>
    request<{ ok: true; items: ShopItemDTO[] }>('/api/shop'),

  purchaseShopItem: (token: string, itemId: string, idempotencyKey: string) =>
    request<{
      ok: true;
      profile: UserProfileDTO;
      chestReward: ChestRewardDTO | null;
      transactionId: string;
      replayed: boolean;
    }>('/api/shop/purchase', {
      method: 'POST',
      token,
      body: { itemId, idempotencyKey },
    }),

  getRetentionBadges: (token: string) =>
    request<{ ok: true; badges: RetentionBadgesDTO }>('/api/retention/badges', { token }),

  getQuests: (token: string) =>
    request<{ ok: true } & DailyQuestsResponseDTO>('/api/quests', { token }),

  claimQuest: (token: string, questId: string) =>
    request<{
      ok: true;
      quest: DailyQuestDTO;
      goldEarned: number;
      passXpEarned: number;
      battlePassProgress: SeasonPassProgressDTO;
      quests: DailyQuestsResponseDTO;
      profile: UserProfileDTO;
    }>(`/api/quests/${encodeURIComponent(questId)}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `quest_${questId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getBattlePass: (token: string) =>
    request<{ ok: true; progress: SeasonPassProgressDTO }>('/api/battle-pass', { token }),

  claimBattlePassTier: (token: string, tier: number, track: SeasonPassTrack) =>
    request<{
      ok: true;
      result: SeasonPassClaimResultDTO;
      profile: UserProfileDTO;
    }>('/api/battle-pass/claim', {
      method: 'POST',
      token,
      body: {
        tier,
        track,
        idempotencyKey: `bp_${track}_t${tier}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  purchaseBattlePassPremium: (token: string) =>
    request<{
      ok: true;
      progress: SeasonPassProgressDTO;
      profile: UserProfileDTO;
      replayed: boolean;
    }>('/api/battle-pass/purchase-premium', {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `bp_prem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getLeagues: (token: string) =>
    request<{ ok: true; status: LeagueStatusDTO }>('/api/leagues', { token }),

  claimLeagueReward: (token: string, leagueId: LeagueId) =>
    request<{
      ok: true;
      leagueId: LeagueId;
      goldEarned: number;
      crystalsEarned: number;
      chestReward: ChestRewardDTO | null;
      leagueStatus: LeagueStatusDTO;
      profile: UserProfileDTO;
    }>(`/api/leagues/${encodeURIComponent(leagueId)}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `league_${leagueId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getLeaderboard: (token: string) =>
    request<{ ok: true; leaderboard: LeaderboardDTO }>('/api/leaderboard', { token }),

  getDailyOffers: (token: string) =>
    request<{ ok: true } & DailyOffersResponseDTO>('/api/shop/daily-offers', { token }),

  claimDailyOffer: (token: string, slotIndex: number) =>
    request<{
      ok: true;
      offer: DailyOfferDTO;
      dailyOffers: DailyOffersResponseDTO;
      profile: UserProfileDTO;
    }>(`/api/shop/daily-offers/${slotIndex}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `offer_s${slotIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getCosmetics: (token: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO }>('/api/cosmetics', { token }),

  purchaseCosmetic: (token: string, cosmeticId: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      `/api/cosmetics/${encodeURIComponent(cosmeticId)}/purchase`,
      {
        method: 'POST',
        token,
        body: {
          idempotencyKey: `cosm_${cosmeticId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        },
      },
    ),

  equipFrame: (token: string, frameId: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      '/api/cosmetics/equip-frame',
      { method: 'PUT', token, body: { frameId } },
    ),

  equipStickers: (token: string, stickerIds: string[]) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      '/api/cosmetics/equip-stickers',
      { method: 'PUT', token, body: { stickerIds } },
    ),

  getAdStatus: (token: string) =>
    request<{ ok: true; status: AdStatusDTO }>('/api/ads/status', { token }),

  startAd: (token: string, placement: AdPlacement, chestSlotIndex?: number) =>
    request<{ ok: true; watch: AdWatchTokenDTO }>('/api/ads/start', {
      method: 'POST',
      token,
      body: { placement, chestSlotIndex },
    }),

  completeAd: (token: string, adToken: string) =>
    request<{
      ok: true;
      placement: AdPlacement;
      goldEarned: number;
      timeReducedSec: number;
      adStatus: AdStatusDTO;
      profile: UserProfileDTO;
    }>('/api/ads/complete', {
      method: 'POST',
      token,
      body: { token: adToken },
    }),
};
