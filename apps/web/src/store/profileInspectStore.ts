import { create } from 'zustand';
import type { PublicPlayerProfileDTO, UpdateProfilePayload } from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface ProfileInspectState {
  isOpen: boolean;
  targetIdentifier: string | null;
  profile: PublicPlayerProfileDTO | null;
  isLoading: boolean;
  isSaving: boolean;
  isInvitingClan: boolean;
  isFriendBusy: boolean;
  error: string | null;

  openPlayerProfile: (userIdOrTag: string) => void;
  closePlayerProfile: () => void;
  refreshCurrentProfile: () => Promise<void>;
  saveOwnProfile: (payload: UpdateProfilePayload) => Promise<boolean>;
  sendClanInviteToCurrent: () => Promise<boolean>;
  sendFriendRequestToCurrent: () => Promise<boolean>;
  acceptFriendRequestFromCurrent: () => Promise<boolean>;
}

let activeRequestId = 0;

export const useProfileInspectStore = create<ProfileInspectState>((set, get) => ({
  isOpen: false,
  targetIdentifier: null,
  profile: null,
  isLoading: false,
  isSaving: false,
  isInvitingClan: false,
  isFriendBusy: false,
  error: null,

  openPlayerProfile: (userIdOrTag) => {
    const clean = typeof userIdOrTag === 'string' ? userIdOrTag.trim() : '';
    if (!clean) {
      set({
        isOpen: true,
        targetIdentifier: null,
        profile: null,
        isLoading: false,
        error: 'شناسه بازیکن نامعتبر است.',
      });
      return;
    }
    set({
      isOpen: true,
      targetIdentifier: clean,
      profile: null,
      isLoading: true,
      error: null,
    });
    void get().refreshCurrentProfile();
  },

  closePlayerProfile: () => {
    activeRequestId += 1;
    set({
      isOpen: false,
      targetIdentifier: null,
      profile: null,
      isLoading: false,
      error: null,
    });
  },

  refreshCurrentProfile: async () => {
    const token = useGameStore.getState().token;
    const identifier = get().targetIdentifier;
    if (!token) {
      set({
        isLoading: false,
        error: 'نشست کاربری معتبر نیست. لطفاً دوباره وارد شوید.',
      });
      return;
    }
    if (!identifier) {
      set({
        isLoading: false,
        error: 'شناسه بازیکن نامعتبر است.',
      });
      return;
    }
    const requestId = ++activeRequestId;
    set({ isLoading: true, error: null });
    try {
      const res = await api.getPublicProfile(token, identifier);
      // اگر در این فاصله کاربر مودال را بسته یا پروفایل دیگری باز کرده است، نادیده بگیر
      if (
        requestId !== activeRequestId ||
        !get().isOpen ||
        get().targetIdentifier !== identifier
      ) {
        return;
      }
      if (!res?.profile || typeof res.profile !== 'object') {
        set({
          profile: null,
          isLoading: false,
          error: 'اطلاعات پروفایل از سرور ناقص دریافت شد.',
        });
        return;
      }
      set({ profile: res.profile, isLoading: false, error: null });
    } catch (err) {
      if (
        requestId !== activeRequestId ||
        !get().isOpen ||
        get().targetIdentifier !== identifier
      ) {
        return;
      }
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'دریافت پروفایل ناموفق بود.',
      });
    }
  },

  saveOwnProfile: async (payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isSaving: true });
    try {
      const res = await api.updateOwnProfile(token, payload);
      useGameStore.setState({ profile: res.profile });
      set({ profile: res.publicProfile, isSaving: false });
      useGameStore.getState().showToast('پروفایل با موفقیت به‌روزرسانی شد.', 'success');
      return true;
    } catch (err) {
      set({ isSaving: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'ذخیره تغییرات پروفایل ناموفق بود.', 'error');
      return false;
    }
  },

  sendClanInviteToCurrent: async () => {
    const token = useGameStore.getState().token;
    const current = get().profile;
    if (!token || !current || current.isSelf || !current.canInviteToClan) return false;
    set({ isInvitingClan: true });
    try {
      await api.sendClanInvite(token, current.userId);
      set({
        isInvitingClan: false,
        profile: { ...current, hasPendingClanInvite: true },
      });
      useGameStore.getState().showToast(`دعوت‌نامه کلن برای ${current.username} ارسال شد.`, 'success');
      return true;
    } catch (err) {
      set({ isInvitingClan: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'ارسال دعوت‌نامه ناموفق بود.', 'error');
      return false;
    }
  },

  sendFriendRequestToCurrent: async () => {
    const token = useGameStore.getState().token;
    const current = get().profile;
    if (!token || !current || current.isSelf) return false;
    set({ isFriendBusy: true });
    try {
      const res = await api.sendFriendRequest(token, current.userId);
      set({
        isFriendBusy: false,
        profile: {
          ...current,
          friendshipStatus: res.autoAccepted ? 'friends' : 'outgoing_pending',
          friendshipRequestId: res.friendshipId,
        },
      });
      useGameStore
        .getState()
        .showToast(
          res.autoAccepted
            ? `شما و ${current.username} اکنون دوست هستید!`
            : `درخواست دوستی برای ${current.username} ارسال شد.`,
          'success',
        );
      return true;
    } catch (err) {
      set({ isFriendBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'ارسال درخواست دوستی ناموفق بود.', 'error');
      return false;
    }
  },

  acceptFriendRequestFromCurrent: async () => {
    const token = useGameStore.getState().token;
    const current = get().profile;
    if (!token || !current || !current.friendshipRequestId) return false;
    set({ isFriendBusy: true });
    try {
      await api.acceptFriendRequest(token, current.friendshipRequestId);
      set({
        isFriendBusy: false,
        profile: {
          ...current,
          friendshipStatus: 'friends',
          friendshipRequestId: undefined,
        },
      });
      useGameStore.getState().showToast(`درخواست دوستی ${current.username} پذیرفته شد.`, 'success');
      return true;
    } catch (err) {
      set({ isFriendBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'پذیرش درخواست ناموفق بود.', 'error');
      return false;
    }
  },
}));

/** اکشن میانبر قابل فراخوانی از هر کامپوننت در کل بازی */
export function openPlayerProfile(userIdOrTag: string): void {
  useProfileInspectStore.getState().openPlayerProfile(userIdOrTag);
}
