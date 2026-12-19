import type {
  ChestRewardDTO,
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
};
