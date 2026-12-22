import { create } from 'zustand';
import {
  CLAN_CHAT_HISTORY_LIMIT,
  type ClanChallengeUpdatedPayload,
  type ClanDetailDTO,
  type ClanDonationStateDTO,
  type ClanDonationUpdatedPayload,
  type ClanInviteDTO,
  type ClanMessageDTO,
  type ClanPinnedUpdatedPayload,
  type ClanSummaryDTO,
  type UpdateClanSettingsInput,
} from '@manhwa-arena/shared';
import { ApiError, api } from '../lib/api';
import { useGameStore } from './gameStore';

interface ClanStore {
  clan: ClanDetailDTO | null;
  donationState: ClanDonationStateDTO | null;
  searchResults: ClanSummaryDTO[];
  tagSuggestions: string[];
  isLoadingTagSuggestions: boolean;
  invites: ClanInviteDTO[];
  isLoading: boolean;
  isBusy: boolean;
  hasLoaded: boolean;

  fetchMyClan: (options?: { silent?: boolean }) => Promise<void>;
  fetchInvites: (options?: { silent?: boolean }) => Promise<void>;
  respondInvite: (inviteId: string, accept: boolean) => Promise<boolean>;
  searchClans: (query?: string) => Promise<void>;
  fetchTagSuggestions: (opts?: { tag?: string; name?: string }) => Promise<string[]>;
  createClan: (payload: {
    name: string;
    tag: string;
    description?: string;
    badgeId: string;
    minTrophies: number;
    isOpen: boolean;
  }) => Promise<boolean>;
  joinClan: (clanId: string) => Promise<boolean>;
  leaveClan: () => Promise<boolean>;
  updateMemberRole: (targetUserId: string, action: 'promote' | 'demote') => Promise<boolean>;
  kickMember: (targetUserId: string) => Promise<boolean>;
  updateClanSettings: (payload: UpdateClanSettingsInput) => Promise<boolean>;

  appendMessage: (message: ClanMessageDTO) => void;
  removeMessage: (messageId: string) => void;
  applyDonationUpdated: (payload: ClanDonationUpdatedPayload) => void;
  applyPinnedUpdated: (payload: ClanPinnedUpdatedPayload) => void;
  applyChallengeUpdated: (payload: ClanChallengeUpdatedPayload) => void;
  setDonationState: (state: ClanDonationStateDTO) => void;
  clear: () => void;
}

export const useClanStore = create<ClanStore>((set, get) => ({
  clan: null,
  donationState: null,
  searchResults: [],
  tagSuggestions: [],
  isLoadingTagSuggestions: false,
  invites: [],
  isLoading: false,
  isBusy: false,
  hasLoaded: false,

  fetchMyClan: async (options) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    const silent = Boolean(options?.silent);
    if (!silent) set({ isLoading: true });
    try {
      const res = await api.getMyClan(token);
      set({
        clan: res.clan,
        donationState: res.donationState,
        isLoading: false,
        hasLoaded: true,
      });
    } catch (err) {
      if (!silent) {
        set({ isLoading: false, hasLoaded: true });
        useGameStore
          .getState()
          .showToast(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات کلن.', 'error');
      }
    }
  },

  fetchInvites: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const res = await api.getMyClanInvites(token);
      set({ invites: res.invites });
    } catch {
      // ignore silent refresh error
    }
  },

  respondInvite: async (inviteId, accept) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.respondClanInvite(token, inviteId, accept);
      useGameStore.setState({ profile: res.profile });
      set({
        clan: res.clan,
        donationState: res.donationState,
        invites: res.invites,
        isBusy: false,
      });
      useGameStore
        .getState()
        .showToast(
          accept
            ? res.clan
              ? `شما به کلن «${res.clan.name}» پیوستید!`
              : 'دعوت‌نامه کلن پذیرفته شد.'
            : 'دعوت‌نامه کلن رد شد.',
          accept ? 'success' : 'info',
        );
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'پاسخ به دعوت‌نامه ناموفق بود.', 'error');
      return false;
    }
  },

  searchClans: async (query) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoading: true });
    try {
      const res = await api.searchClans(token, query);
      set({ searchResults: res.clans, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در جستجوی کلن‌ها.', 'error');
    }
  },

  fetchTagSuggestions: async (opts) => {
    const token = useGameStore.getState().token;
    if (!token) return [];
    set({ isLoadingTagSuggestions: true });
    try {
      const res = await api.getClanTagSuggestions(token, opts);
      set({ tagSuggestions: res.suggestions, isLoadingTagSuggestions: false });
      return res.suggestions;
    } catch {
      set({ isLoadingTagSuggestions: false });
      return [];
    }
  },

  createClan: async (payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.createClan(token, payload);
      useGameStore.setState({ profile: res.profile });
      set({
        clan: res.clan,
        donationState: res.donationState,
        tagSuggestions: [],
        isBusy: false,
      });
      useGameStore.getState().showToast(`کلن «${res.clan.name}» با موفقیت تأسیس شد!`, 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      if (err instanceof ApiError && err.code === 'CLAN_TAG_TAKEN') {
        if (err.suggestions && err.suggestions.length > 0) {
          set({ tagSuggestions: err.suggestions });
        } else {
          void get().fetchTagSuggestions({ tag: payload.tag, name: payload.name });
        }
      }
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'ساخت کلن ناموفق بود.', 'error');
      return false;
    }
  },

  joinClan: async (clanId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.joinClan(token, clanId);
      useGameStore.setState({ profile: res.profile });
      set({
        clan: res.clan,
        donationState: res.donationState,
        isBusy: false,
      });
      useGameStore.getState().showToast(`به کلن «${res.clan.name}» پیوستید!`, 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'عضویت در کلن ناموفق بود.', 'error');
      return false;
    }
  },

  leaveClan: async () => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.leaveClan(token);
      useGameStore.setState({ profile: res.profile });
      set({ clan: null, isBusy: false });
      useGameStore
        .getState()
        .showToast(res.clanDeleted ? 'کلن منحل شد و خارج شدید.' : 'از کلن خارج شدید.', 'info');
      void get().searchClans();
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خروج از کلن ناموفق بود.', 'error');
      return false;
    }
  },

  updateMemberRole: async (targetUserId, action) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.updateClanMemberRole(token, targetUserId, action);
      set({ clan: res.clan, isBusy: false });
      useGameStore
        .getState()
        .showToast(
          action === 'promote' ? 'عضو به معاون ارتقا یافت.' : 'معاون به عضو تنزل یافت.',
          'success',
        );
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'تغییر رتبه ناموفق بود.', 'error');
      return false;
    }
  },

  kickMember: async (targetUserId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.kickClanMember(token, targetUserId);
      set({ clan: res.clan, isBusy: false });
      useGameStore.getState().showToast('عضو از کلن اخراج شد.', 'info');
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'اخراج عضو ناموفق بود.', 'error');
      return false;
    }
  },

  updateClanSettings: async (payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.updateClanSettings(token, payload);
      set({ clan: res.clan, isBusy: false });
      useGameStore.getState().showToast('تنظیمات کلن با موفقیت ذخیره شد.', 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'ذخیره تنظیمات کلن ناموفق بود.', 'error');
      return false;
    }
  },

  appendMessage: (message) => {
    const current = get().clan;
    if (!current || current.id !== message.clanId) return;
    if (current.messages.some((m) => m.id === message.id)) return;
    const nextMessages = [...current.messages, message].slice(-CLAN_CHAT_HISTORY_LIMIT);
    set({ clan: { ...current, messages: nextMessages } });
  },

  removeMessage: (messageId) => {
    const current = get().clan;
    if (!current) return;
    set({ clan: { ...current, messages: current.messages.filter((m) => m.id !== messageId) } });
  },

  applyDonationUpdated: (payload) => {
    const current = get().clan;
    if (!current || current.id !== payload.clanId) return;
    const nextMessages = current.messages.map((m) =>
      m.id === payload.message.id ? payload.message : m,
    );
    const nextMembers = current.members.map((mem) =>
      mem.userId === payload.donorUserId
        ? { ...mem, donationsThisWeek: payload.donorDonationsThisWeek }
        : mem,
    );
    set({ clan: { ...current, messages: nextMessages, members: nextMembers } });
  },

  applyPinnedUpdated: (payload) => {
    const current = get().clan;
    if (!current || current.id !== payload.clanId) return;
    set({
      clan: {
        ...current,
        pinnedMessage: payload.pinnedMessage,
        pinnedByUsername: payload.pinnedByUsername,
      },
    });
  },

  applyChallengeUpdated: (payload) => {
    const current = get().clan;
    if (!current || current.id !== payload.clanId) return;
    const exists = current.messages.some((m) => m.id === payload.message.id);
    const nextMessages = exists
      ? current.messages.map((m) => (m.id === payload.message.id ? payload.message : m))
      : [...current.messages, payload.message].slice(-CLAN_CHAT_HISTORY_LIMIT);
    set({ clan: { ...current, messages: nextMessages } });
  },

  setDonationState: (donationState) => set({ donationState }),

  clear: () =>
    set({
      clan: null,
      donationState: null,
      searchResults: [],
      tagSuggestions: [],
      isLoadingTagSuggestions: false,
      hasLoaded: false,
    }),
}));
