import { create } from 'zustand';
import type {
  AdPlacement,
  AdStatusDTO,
  AdWatchTokenDTO,
  CosmeticsStateDTO,
  DailyOffersResponseDTO,
  UpdateProfilePayload,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { soundManager } from '../utils/soundManager';
import { useGameStore } from './gameStore';

interface ShopStore {
  dailyOffers: DailyOffersResponseDTO | null;
  cosmetics: CosmeticsStateDTO | null;
  adStatus: AdStatusDTO | null;
  activeAdWatch: AdWatchTokenDTO | null;
  isBusy: boolean;

  loadAll: () => Promise<void>;
  refreshAdStatus: () => Promise<void>;
  claimDailyOffer: (slotIndex: number) => Promise<void>;
  purchaseCosmetic: (cosmeticId: string) => Promise<void>;
  equipFrame: (frameId: string) => Promise<void>;
  equipCosmetic: (payload: UpdateProfilePayload, successMsg?: string) => Promise<void>;
  toggleSticker: (stickerId: string) => Promise<void>;
  startAd: (placement: AdPlacement, chestSlotIndex?: number) => Promise<void>;
  completeActiveAd: () => Promise<void>;
  cancelActiveAd: () => void;
  reset: () => void;
}

export const useShopStore = create<ShopStore>((set, get) => ({
  dailyOffers: null,
  cosmetics: null,
  adStatus: null,
  activeAdWatch: null,
  isBusy: false,

  loadAll: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const [offersRes, cosmRes, adRes] = await Promise.all([
        api.getDailyOffers(token),
        api.getCosmetics(token),
        api.getAdStatus(token),
      ]);
      set({
        dailyOffers: {
          dateKey: offersRes.dateKey,
          resetsAt: offersRes.resetsAt,
          offers: offersRes.offers,
        },
        cosmetics: cosmRes.cosmetics,
        adStatus: adRes.status,
      });
    } catch {
      // silent
    }
  },

  refreshAdStatus: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const res = await api.getAdStatus(token);
      set({ adStatus: res.status });
    } catch {
      // silent
    }
  },

  claimDailyOffer: async (slotIndex) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.claimDailyOffer(token, slotIndex);
      soundManager.playSfx('victory');
      useGameStore.setState({ profile: res.profile });
      set({ dailyOffers: res.dailyOffers, isBusy: false });
      useGameStore.getState().showToast('پیشنهاد روزانه دریافت شد!', 'success');
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت پیشنهاد.', 'error');
    }
  },

  purchaseCosmetic: async (cosmeticId) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.purchaseCosmetic(token, cosmeticId);
      soundManager.playSfx('victory');
      useGameStore.setState({ profile: res.profile });
      set({ cosmetics: res.cosmetics, isBusy: false });
      useGameStore.getState().showToast('آیتم کازمتیک خریداری شد!', 'success');
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خرید ناموفق بود.', 'error');
    }
  },

  equipFrame: async (frameId) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.equipFrame(token, frameId);
      soundManager.playSfx('ui_click');
      useGameStore.setState({ profile: res.profile });
      set({ cosmetics: res.cosmetics, isBusy: false });
      useGameStore.getState().showToast('قاب پروفایل فعال شد.', 'success');
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر قاب.', 'error');
    }
  },

  equipCosmetic: async (payload, successMsg = 'آیتم کازمتیک تجهیز شد.') => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.updateOwnProfile(token, payload);
      soundManager.playSfx('ui_click');
      useGameStore.setState({ profile: res.profile });
      try {
        const cosmRes = await api.getCosmetics(token);
        set({ cosmetics: cosmRes.cosmetics, isBusy: false });
      } catch {
        set({ isBusy: false });
      }
      useGameStore.getState().showToast(successMsg, 'success');
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تجهیز آیتم.', 'error');
    }
  },

  toggleSticker: async (stickerId) => {
    const token = useGameStore.getState().token;
    const cosm = get().cosmetics;
    if (!token || !cosm) return;

    const current = [...cosm.equippedStickerIds];
    const exists = current.includes(stickerId);
    let next: string[];
    if (exists) {
      if (current.length <= 1) return;
      next = current.filter((id) => id !== stickerId);
    } else {
      next = current.length >= 6 ? [...current.slice(1), stickerId] : [...current, stickerId];
    }

    set({ isBusy: true });
    try {
      const res = await api.equipStickers(token, next);
      soundManager.playSfx('ui_click');
      useGameStore.setState({ profile: res.profile });
      set({ cosmetics: res.cosmetics, isBusy: false });
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر استیکرها.', 'error');
    }
  },

  startAd: async (placement, chestSlotIndex) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.startAd(token, placement, chestSlotIndex);
      set({ activeAdWatch: res.watch, isBusy: false });
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'امکان نمایش تبلیغ وجود ندارد.', 'error');
    }
  },

  completeActiveAd: async () => {
    const token = useGameStore.getState().token;
    const active = get().activeAdWatch;
    if (!token || !active) return;
    set({ isBusy: true });
    try {
      const res = await api.completeAd(token, active.token);
      soundManager.playSfx('victory');
      useGameStore.setState({ profile: res.profile });
      set({ adStatus: res.adStatus, activeAdWatch: null, isBusy: false });
      if (res.goldEarned > 0) {
        useGameStore
          .getState()
          .showToast(`+${res.goldEarned.toLocaleString('fa-IR')} سکه رایگان دریافت شد!`, 'success');
      } else if (res.timeReducedSec > 0) {
        useGameStore
          .getState()
          .showToast(
            `${Math.round(res.timeReducedSec / 60)} دقیقه از زمان صندوقچه کم شد!`,
            'success',
          );
      }
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در ثبت جایزه تبلیغ.', 'error');
    }
  },

  cancelActiveAd: () => set({ activeAdWatch: null }),

  reset: () =>
    set({
      dailyOffers: null,
      cosmetics: null,
      adStatus: null,
      activeAdWatch: null,
      isBusy: false,
    }),
}));
