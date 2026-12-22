import { create } from 'zustand';
import type {
  ChestRewardDTO,
  ShopItemDTO,
  UserProfileDTO,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { soundManager } from '../utils/soundManager';
import { useAdminStore } from './adminStore';
import { useBattleStore } from './battleStore';
import { useChatDrawerStore } from './chatDrawerStore';
import { useClanStore } from './clanStore';
import { useDmStore } from './dmStore';
import { useFriendStore } from './friendStore';
import { useRetentionStore } from './retentionStore';
import { useShopStore } from './shopStore';
import { useTournamentStore } from './tournamentStore';

export type LobbyTab = 'battle' | 'heroes' | 'shop' | 'clan';

const TOKEN_STORAGE_KEY = 'manhwa_arena_token';
const USERNAME_STORAGE_KEY = 'manhwa_arena_last_username';

interface ToastMessage {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

interface GameStore {
  token: string | null;
  profile: UserProfileDTO | null;
  activeTab: LobbyTab;
  shopItems: ShopItemDTO[];
  isInitializing: boolean;
  isBusy: boolean;
  queueSearching: boolean;
  queueMessageFa: string | null;
  leaverLockoutUntil: number | null;
  chestRewardModal: ChestRewardDTO | null;
  toast: ToastMessage | null;
  lastUsername: string;

  initSession: () => Promise<void>;
  login: (username: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  setActiveTab: (tab: LobbyTab) => void;
  updateDeck: (characterIds: string[]) => Promise<boolean>;
  upgradeCharacter: (characterId: string) => Promise<boolean>;
  startChestUnlock: (slotIndex: number) => Promise<boolean>;
  openChest: (slotIndex: number, instant?: boolean) => Promise<boolean>;
  loadShop: () => Promise<void>;
  purchaseShopItem: (itemId: string) => Promise<boolean>;
  setQueueState: (searching: boolean, messageFa?: string | null) => void;
  setLeaverLockoutUntil: (until: number | null) => void;
  closeChestRewardModal: () => void;
  showToast: (text: string, kind?: ToastMessage['kind']) => void;
}

let toastCounter = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useGameStore = create<GameStore>((set, get) => ({
  token: localStorage.getItem(TOKEN_STORAGE_KEY),
  profile: null,
  activeTab: 'battle',
  shopItems: [],
  isInitializing: true,
  isBusy: false,
  queueSearching: false,
  queueMessageFa: null,
  leaverLockoutUntil: null,
  chestRewardModal: null,
  toast: null,
  lastUsername: localStorage.getItem(USERNAME_STORAGE_KEY) ?? '',

  initSession: async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      set({ isInitializing: false });
      return;
    }
    try {
      const [meRes, shopRes] = await Promise.all([api.getMe(token), api.getShop()]);
      set({
        token,
        profile: meRes.profile,
        shopItems: shopRes.items,
        isInitializing: false,
      });
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      set({ token: null, profile: null, isInitializing: false });
    }
  },

  login: async (username: string) => {
    const cleaned = username.trim();
    if (cleaned.length < 2) {
      get().showToast('نام کاربری باید حداقل ۲ کاراکتر باشد.', 'error');
      return;
    }
    set({ isBusy: true });
    try {
      const res = await api.login(cleaned);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem(USERNAME_STORAGE_KEY, cleaned);
      const shopRes = await api.getShop().catch(() => ({ items: [] as ShopItemDTO[] }));
      set({
        token: res.token,
        profile: res.profile,
        lastUsername: cleaned,
        shopItems: shopRes.items,
        activeTab: 'battle',
        isBusy: false,
      });
      get().showToast(`خوش آمدی، ${res.profile.username}!`, 'success');
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'ورود ناموفق بود.', 'error');
    }
  },

  logout: () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    useBattleStore.getState().resetBattle();
    useClanStore.getState().clear();
    useChatDrawerStore.getState().reset();
    useDmStore.getState().reset();
    useFriendStore.getState().reset();
    useAdminStore.getState().reset();
    useTournamentStore.getState().reset();
    useRetentionStore.getState().reset();
    useShopStore.getState().reset();
    // Dynamic import to avoid circular dependency with gameStore (prevents split store instances under Vite HMR)
    void import('./profileInspectStore').then((m) =>
      m.useProfileInspectStore.getState().closePlayerProfile(),
    );
    void import('./clanInspectStore').then((m) =>
      m.useClanInspectStore.getState().closeClanProfile(),
    );
    set({
      token: null,
      profile: null,
      activeTab: 'battle',
      queueSearching: false,
      queueMessageFa: null,
      leaverLockoutUntil: null,
      chestRewardModal: null,
    });
  },

  refreshProfile: async () => {
    const token = get().token;
    if (!token) return;
    try {
      const res = await api.getMe(token);
      set({ profile: res.profile });
    } catch {
      // silent refresh failure
    }
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  updateDeck: async (characterIds) => {
    const token = get().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.updateDeck(token, characterIds);
      set({ profile: res.profile, isBusy: false });
      get().showToast('تیم فعال ذخیره شد.', 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'ذخیره تیم ناموفق بود.', 'error');
      return false;
    }
  },

  upgradeCharacter: async (characterId) => {
    const token = get().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.upgradeCharacter(token, characterId);
      set({ profile: res.profile, isBusy: false });
      get().showToast(`قهرمان به لول ${res.newLevel} ارتقا یافت!`, 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'ارتقا ناموفق بود.', 'error');
      return false;
    }
  },

  startChestUnlock: async (slotIndex) => {
    const token = get().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.startChestUnlock(token, slotIndex);
      set({ profile: res.profile, isBusy: false });
      get().showToast('شمارش معکوس صندوقچه شروع شد.', 'info');
      return true;
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'خطا در شروع باز کردن صندوقچه.', 'error');
      return false;
    }
  },

  openChest: async (slotIndex, instant = false) => {
    const token = get().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.openChest(token, slotIndex, instant);
      soundManager.playSfx('chest_open');
      set({
        profile: res.profile,
        chestRewardModal: res.reward,
        isBusy: false,
      });
      return true;
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'خطا در باز کردن صندوقچه.', 'error');
      return false;
    }
  },

  loadShop: async () => {
    try {
      const res = await api.getShop();
      set({ shopItems: res.items });
    } catch {
      // ignore
    }
  },

  purchaseShopItem: async (itemId) => {
    const token = get().token;
    if (!token) return false;
    set({ isBusy: true });
    const idempotencyKey = `shop_${itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const res = await api.purchaseShopItem(token, itemId, idempotencyKey);
      if (res.chestReward) {
        soundManager.playSfx('chest_open');
      }
      set({
        profile: res.profile,
        chestRewardModal: res.chestReward ?? null,
        isBusy: false,
      });
      if (!res.chestReward) {
        get().showToast('خرید با موفقیت انجام شد!', 'success');
      }
      return true;
    } catch (err) {
      set({ isBusy: false });
      get().showToast(err instanceof Error ? err.message : 'خرید ناموفق بود.', 'error');
      return false;
    }
  },

  setQueueState: (searching, messageFa = null) =>
    set({ queueSearching: searching, queueMessageFa: messageFa }),

  setLeaverLockoutUntil: (until) => set({ leaverLockoutUntil: until }),

  closeChestRewardModal: () => set({ chestRewardModal: null }),

  showToast: (text, kind = 'info') => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = ++toastCounter;
    set({ toast: { id, text, kind } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3000);
  },
}));
