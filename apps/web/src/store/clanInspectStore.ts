import { create } from 'zustand';
import type { ClanProfileDTO } from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface ClanInspectStore {
  isOpen: boolean;
  clanId: string | null;
  profile: ClanProfileDTO | null;
  isLoading: boolean;
  error: string | null;

  openClanProfile: (clanId: string) => Promise<void>;
  closeClanProfile: () => void;
  refreshClanProfile: () => Promise<void>;
}

export const useClanInspectStore = create<ClanInspectStore>((set, get) => ({
  isOpen: false,
  clanId: null,
  profile: null,
  isLoading: false,
  error: null,

  openClanProfile: async (clanId) => {
    const token = useGameStore.getState().token;
    if (!token || !clanId) return;

    set({
      isOpen: true,
      clanId,
      profile: get().clanId === clanId ? get().profile : null,
      isLoading: true,
      error: null,
    });

    try {
      const res = await api.getClanProfile(token, clanId);
      if (get().clanId !== clanId) return;
      set({ profile: res.profile, isLoading: false, error: null });
    } catch (err) {
      if (get().clanId !== clanId) return;
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'خطا در دریافت پروفایل کلن.',
      });
    }
  },

  refreshClanProfile: async () => {
    const { clanId, isOpen } = get();
    if (!isOpen || !clanId) return;
    await get().openClanProfile(clanId);
  },

  closeClanProfile: () =>
    set({
      isOpen: false,
      clanId: null,
      profile: null,
      isLoading: false,
      error: null,
    }),
}));

export function openClanProfile(clanId: string): void {
  void useClanInspectStore.getState().openClanProfile(clanId);
}
