import { create } from 'zustand';
import type {
  AdminAuditLogDTO,
  AdminBanUserPayload,
  AdminCreateCustomTournamentPayload,
  AdminGrantCurrencyPayload,
  AdminMuteUserPayload,
  AdminOverviewDTO,
  AdminShadowMuteUserPayload,
  AdminUserSummaryDTO,
  GlobalGiftDTO,
  SystemConfigDTO,
  SystemWarningSocketPayload,
  UpdateSystemConfigPayload,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface AdminStore {
  globalAnnouncement: string | null;
  announcementDismissed: boolean;
  maintenanceMode: boolean;
  maintenanceScheduledAt: string | null;
  maintenanceMessageFa: string;
  battlePassXpMultiplier: number;
  pvpWinGoldMultiplier: number;
  activeWarning: SystemWarningSocketPayload | null;
  pendingGifts: GlobalGiftDTO[];
  adsEnabled: boolean;

  overview: AdminOverviewDTO | null;
  config: SystemConfigDTO | null;
  users: AdminUserSummaryDTO[];
  auditLogs: AdminAuditLogDTO[];
  isLoading: boolean;
  isBusy: boolean;

  fetchPublicStatus: () => Promise<void>;
  setLiveAnnouncement: (message: string | null) => void;
  dismissAnnouncement: () => void;
  setMaintenanceCountdown: (scheduledAt: string | null, messageFa: string) => void;
  setActiveWarning: (warning: SystemWarningSocketPayload | null) => void;
  fetchPendingGifts: () => Promise<void>;
  removeClaimedGift: (giftId: string) => void;

  fetchOverview: () => Promise<void>;
  fetchConfig: () => Promise<void>;
  updateConfig: (patch: UpdateSystemConfigPayload) => Promise<boolean>;
  searchUsers: (q?: string) => Promise<void>;
  grantCurrency: (userId: string, payload: AdminGrantCurrencyPayload) => Promise<boolean>;
  setUserBan: (userId: string, payload: AdminBanUserPayload) => Promise<boolean>;
  setUserChatMute: (userId: string, payload: AdminMuteUserPayload) => Promise<boolean>;
  setUserShadowMute: (userId: string, payload: AdminShadowMuteUserPayload) => Promise<boolean>;
  createCustomTournament: (payload: AdminCreateCustomTournamentPayload) => Promise<boolean>;
  fetchAuditLogs: (opts?: { action?: string; q?: string; limit?: number }) => Promise<void>;
  resetAdminTransientState: () => void;
  reset: () => void;
}

export const useAdminStore = create<AdminStore>((set, get) => ({
  globalAnnouncement: null,
  announcementDismissed: false,
  maintenanceMode: false,
  maintenanceScheduledAt: null,
  maintenanceMessageFa: '',
  battlePassXpMultiplier: 1,
  pvpWinGoldMultiplier: 1,
  activeWarning: null,
  pendingGifts: [],
  adsEnabled: true,

  overview: null,
  config: null,
  users: [],
  auditLogs: [],
  isLoading: false,
  isBusy: false,

  fetchPublicStatus: async () => {
    try {
      const res = await api.getSystemStatus();
      const prevMessage = get().globalAnnouncement;
      const nextMessage = res.status.globalAnnouncement ?? null;
      set({
        globalAnnouncement: nextMessage,
        announcementDismissed: prevMessage === nextMessage ? get().announcementDismissed : false,
        maintenanceMode: res.status.maintenanceMode,
        maintenanceScheduledAt: res.status.maintenanceScheduledAt ?? null,
        maintenanceMessageFa: res.status.maintenanceMessage ?? '',
        battlePassXpMultiplier: res.status.battlePassXpMultiplier ?? 1,
        pvpWinGoldMultiplier: res.status.pvpWinGoldMultiplier ?? 1,
        adsEnabled: res.status.adsEnabled,
      });
    } catch {
      // silent
    }
  },

  setLiveAnnouncement: (message) => {
    const cleaned = message && message.trim().length > 0 ? message.trim() : null;
    set({
      globalAnnouncement: cleaned,
      announcementDismissed: false,
    });
  },

  dismissAnnouncement: () => set({ announcementDismissed: true }),

  setMaintenanceCountdown: (scheduledAt, messageFa) =>
    set({
      maintenanceScheduledAt: scheduledAt,
      maintenanceMessageFa: messageFa,
    }),

  setActiveWarning: (warning) => set({ activeWarning: warning }),

  fetchPendingGifts: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const res = await api.getPendingGifts(token);
      set({ pendingGifts: res.gifts });
    } catch {
      // silent
    }
  },

  removeClaimedGift: (giftId) =>
    set((state) => ({
      pendingGifts: state.pendingGifts.filter((g) => g.id !== giftId),
    })),

  fetchOverview: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoading: true });
    try {
      const res = await api.getAdminOverview(token);
      set({ overview: res.overview, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت آمار داشبورد.', 'error');
    }
  },

  fetchConfig: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const res = await api.getAdminConfig(token);
      set({
        config: res.config,
        globalAnnouncement: res.config.globalAnnouncement,
        maintenanceMode: res.config.maintenanceMode,
        maintenanceScheduledAt: res.config.maintenanceScheduledAt ?? null,
        maintenanceMessageFa: res.config.maintenanceMessage ?? '',
        battlePassXpMultiplier: res.config.battlePassXpMultiplier ?? 1,
        pvpWinGoldMultiplier: res.config.pvpWinGoldMultiplier ?? 1,
        adsEnabled: res.config.adsEnabled,
      });
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت تنظیمات سیستم.', 'error');
    }
  },

  updateConfig: async (patch) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.updateAdminConfig(token, patch);
      set({
        config: res.config,
        globalAnnouncement: res.config.globalAnnouncement,
        announcementDismissed:
          patch.globalAnnouncement !== undefined ? false : get().announcementDismissed,
        maintenanceMode: res.config.maintenanceMode,
        maintenanceScheduledAt: res.config.maintenanceScheduledAt ?? null,
        maintenanceMessageFa: res.config.maintenanceMessage ?? '',
        battlePassXpMultiplier: res.config.battlePassXpMultiplier ?? 1,
        pvpWinGoldMultiplier: res.config.pvpWinGoldMultiplier ?? 1,
        adsEnabled: res.config.adsEnabled,
        isBusy: false,
      });
      useGameStore.getState().showToast('تنظیمات سیستم ذخیره شد.', 'success');
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات.', 'error');
      return false;
    }
  },

  searchUsers: async (q) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoading: true });
    try {
      const res = await api.searchAdminUsers(token, q);
      set({ users: res.users, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در جستجوی کاربران.', 'error');
    }
  },

  grantCurrency: async (userId, payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.grantAdminCurrency(token, userId, payload);
      set((state) => ({
        isBusy: false,
        users: state.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                gold: payload.currency === 'gold' ? res.result.balanceAfter : u.gold,
                crystals: payload.currency === 'crystals' ? res.result.balanceAfter : u.crystals,
              }
            : u,
        ),
      }));
      useGameStore.getState().showToast('موجودی کاربر با موفقیت به‌روزرسانی شد.', 'success');
      if (useGameStore.getState().profile?.id === userId) {
        void useGameStore.getState().refreshProfile();
      }
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر موجودی.', 'error');
      return false;
    }
  },

  setUserBan: async (userId, payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.banAdminUser(token, userId, payload);
      set((state) => ({
        isBusy: false,
        users: state.users.map((u) => (u.id === userId ? res.user : u)),
      }));
      useGameStore
        .getState()
        .showToast(
          res.user.isBanned ? 'کاربر با موفقیت مسدود شد.' : 'مسدودیت کاربر برداشته شد.',
          'success',
        );
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت مسدودیت.', 'error');
      return false;
    }
  },

  setUserChatMute: async (userId, payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.muteAdminUser(token, userId, payload);
      set((state) => ({
        isBusy: false,
        users: state.users.map((u) => (u.id === userId ? res.user : u)),
      }));
      useGameStore
        .getState()
        .showToast(
          res.user.chatMutedUntil
            ? 'کاربر از چت سکوت شد.'
            : 'سکوت چت کاربر برداشته شد.',
          'success',
        );
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت سکوت چت.', 'error');
      return false;
    }
  },

  setUserShadowMute: async (userId, payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.shadowMuteAdminUser(token, userId, payload);
      set((state) => ({
        isBusy: false,
        users: state.users.map((u) => (u.id === userId ? res.user : u)),
      }));
      useGameStore
        .getState()
        .showToast(
          res.user.shadowMutedUntil
            ? 'سکوت مخفی روی کاربر فعال شد.'
            : 'سکوت مخفی کاربر برداشته شد.',
          'success',
        );
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در تغییر سکوت مخفی.', 'error');
      return false;
    }
  },

  createCustomTournament: async (payload) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      await api.createAdminCustomTournament(token, payload);
      set({ isBusy: false });
      useGameStore.getState().showToast('تورنمنت سفارشی جدید فعال شد.', 'success');
      void get().fetchOverview();
      void get().fetchAuditLogs();
      return true;
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در ساخت تورنمنت.', 'error');
      return false;
    }
  },

  fetchAuditLogs: async (opts) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoading: true });
    try {
      const res = await api.getAdminAuditLogs(token, {
        action: opts?.action,
        q: opts?.q,
        limit: opts?.limit ?? 200,
      });
      set({ auditLogs: res.logs, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت لاگ اقدامات.', 'error');
    }
  },

  resetAdminTransientState: () =>
    set({
      isLoading: false,
      isBusy: false,
    }),

  reset: () =>
    set({
      activeWarning: null,
      pendingGifts: [],
      overview: null,
      config: null,
      users: [],
      auditLogs: [],
      isLoading: false,
      isBusy: false,
    }),
}));
