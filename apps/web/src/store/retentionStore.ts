import { create } from 'zustand';
import type {
  DailyQuestsResponseDTO,
  LeaderboardDTO,
  LeagueId,
  LeagueStatusDTO,
  RetentionBadgesDTO,
  SeasonPassProgressDTO,
  SeasonPassTrack,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { soundManager } from '../utils/soundManager';
import { useGameStore } from './gameStore';

export type RetentionModalType = 'quests' | 'battle_pass' | 'leagues' | null;

interface RetentionStore {
  activeModal: RetentionModalType;
  badges: RetentionBadgesDTO;
  questsData: DailyQuestsResponseDTO | null;
  battlePass: SeasonPassProgressDTO | null;
  leagueStatus: LeagueStatusDTO | null;
  leaderboard: LeaderboardDTO | null;
  isLoading: boolean;
  isLoadingQuests: boolean;
  isLoadingBattlePass: boolean;
  isLoadingLeagues: boolean;
  isLoadingLeaderboard: boolean;
  questsError: string | null;
  battlePassError: string | null;
  leaguesError: string | null;
  leaderboardError: string | null;
  isBusy: boolean;

  setActiveModal: (modal: RetentionModalType) => void;
  refreshBadges: () => Promise<void>;
  loadQuests: () => Promise<void>;
  claimQuest: (questId: string) => Promise<void>;
  loadBattlePass: () => Promise<void>;
  claimBattlePassTier: (tier: number, track: SeasonPassTrack) => Promise<void>;
  purchasePremium: () => Promise<void>;
  loadLeagues: () => Promise<void>;
  claimLeagueReward: (leagueId: LeagueId) => Promise<void>;
  loadLeaderboard: () => Promise<void>;
  reset: () => void;
}

const DEFAULT_BADGES: RetentionBadgesDTO = {
  questsClaimable: 0,
  battlePassClaimable: 0,
  leaguesClaimable: 0,
};

export const useRetentionStore = create<RetentionStore>((set, get) => ({
  activeModal: null,
  badges: DEFAULT_BADGES,
  questsData: null,
  battlePass: null,
  leagueStatus: null,
  leaderboard: null,
  isLoading: false,
  isLoadingQuests: false,
  isLoadingBattlePass: false,
  isLoadingLeagues: false,
  isLoadingLeaderboard: false,
  questsError: null,
  battlePassError: null,
  leaguesError: null,
  leaderboardError: null,
  isBusy: false,

  setActiveModal: (modal) => {
    set({ activeModal: modal });
    if (modal === 'quests') void get().loadQuests();
    if (modal === 'battle_pass') void get().loadBattlePass();
    if (modal === 'leagues') {
      void get().loadLeagues();
      void get().loadLeaderboard();
    }
  },

  refreshBadges: async () => {
    const token = useGameStore.getState().token;
    if (!token) {
      set({ badges: DEFAULT_BADGES });
      return;
    }
    try {
      const res = await api.getRetentionBadges(token);
      set({ badges: res.badges });
    } catch {
      // silent refresh
    }
  },

  loadQuests: async () => {
    const token = useGameStore.getState().token;
    if (!token) {
      set({
        isLoading: false,
        isLoadingQuests: false,
        questsError: 'نشست کاربری معتبر نیست. لطفاً دوباره وارد شوید.',
      });
      return;
    }
    set({ isLoading: true, isLoadingQuests: true, questsError: null });
    try {
      const res = await api.getQuests(token);
      set((s) => ({
        questsData: {
          quests: Array.isArray(res.quests) ? res.quests : [],
          expiresAt: res.expiresAt,
          claimableCount: res.claimableCount ?? 0,
        },
        badges: { ...s.badges, questsClaimable: res.claimableCount ?? 0 },
        questsError: null,
        isLoading: false,
        isLoadingQuests: false,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در دریافت مأموریت‌ها.';
      set({ isLoading: false, isLoadingQuests: false, questsError: msg });
      useGameStore.getState().showToast(msg, 'error');
    }
  },

  claimQuest: async (questId) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.claimQuest(token, questId);
      soundManager.playSfx('victory');
      useGameStore.setState({ profile: res.profile });
      set((s) => ({
        questsData: res.quests,
        battlePass: res.battlePassProgress,
        badges: {
          ...s.badges,
          questsClaimable: res.quests.claimableCount,
          battlePassClaimable: res.battlePassProgress.claimableCount,
        },
        isBusy: false,
      }));
      useGameStore
        .getState()
        .showToast(
          `دریافت شد: +${res.goldEarned.toLocaleString('fa-IR')} سکه و +${res.passXpEarned.toLocaleString('fa-IR')} XP`,
          'success',
        );
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت جایزه.', 'error');
    }
  },

  loadBattlePass: async () => {
    const token = useGameStore.getState().token;
    if (!token) {
      set({
        isLoading: false,
        isLoadingBattlePass: false,
        battlePassError: 'نشست کاربری معتبر نیست. لطفاً دوباره وارد شوید.',
      });
      return;
    }
    set({ isLoading: true, isLoadingBattlePass: true, battlePassError: null });
    try {
      const res = await api.getBattlePass(token);
      set((s) => ({
        battlePass: res.progress,
        badges: { ...s.badges, battlePassClaimable: res.progress.claimableCount ?? 0 },
        battlePassError: null,
        isLoading: false,
        isLoadingBattlePass: false,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در دریافت گذرنامه فصل.';
      set({ isLoading: false, isLoadingBattlePass: false, battlePassError: msg });
      useGameStore.getState().showToast(msg, 'error');
    }
  },

  claimBattlePassTier: async (tier, track) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.claimBattlePassTier(token, tier, track);
      if (res.result.chestReward) {
        soundManager.playSfx('chest_open');
        useGameStore.setState({
          profile: res.profile,
          chestRewardModal: res.result.chestReward,
        });
      } else {
        soundManager.playSfx('victory');
        useGameStore.setState({ profile: res.profile });
        useGameStore
          .getState()
          .showToast(`جایزه سطح ${tier.toLocaleString('fa-IR')}: ${res.result.reward.labelFa} دریافت شد!`, 'success');
      }
      set((s) => ({
        battlePass: res.result.progress,
        badges: { ...s.badges, battlePassClaimable: res.result.progress.claimableCount },
        isBusy: false,
      }));
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت جایزه گذرنامه.', 'error');
    }
  },

  purchasePremium: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.purchaseBattlePassPremium(token);
      soundManager.playSfx('victory');
      useGameStore.setState({ profile: res.profile });
      set((s) => ({
        battlePass: res.progress,
        badges: { ...s.badges, battlePassClaimable: res.progress.claimableCount },
        isBusy: false,
      }));
      useGameStore.getState().showToast('گذرنامه طلایی فصل فعال شد!', 'success');
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در فعال‌سازی گذرنامه طلایی.', 'error');
    }
  },

  loadLeagues: async () => {
    const token = useGameStore.getState().token;
    if (!token) {
      set({
        isLoading: false,
        isLoadingLeagues: false,
        leaguesError: 'نشست کاربری معتبر نیست.',
      });
      return;
    }
    set({ isLoading: true, isLoadingLeagues: true, leaguesError: null });
    try {
      const res = await api.getLeagues(token);
      set((s) => ({
        leagueStatus: res.status,
        badges: { ...s.badges, leaguesClaimable: res.status.claimableCount },
        leaguesError: null,
        isLoading: false,
        isLoadingLeagues: false,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در دریافت وضعیت لیگ.';
      set({ isLoading: false, isLoadingLeagues: false, leaguesError: msg });
      useGameStore.getState().showToast(msg, 'error');
    }
  },

  claimLeagueReward: async (leagueId) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isBusy: true });
    try {
      const res = await api.claimLeagueReward(token, leagueId);
      if (res.chestReward) {
        soundManager.playSfx('chest_open');
        useGameStore.setState({
          profile: res.profile,
          chestRewardModal: res.chestReward,
        });
      } else {
        soundManager.playSfx('victory');
        useGameStore.setState({ profile: res.profile });
        useGameStore.getState().showToast('جایزه ارتقای لیگ دریافت شد!', 'success');
      }
      set((s) => ({
        leagueStatus: res.leagueStatus,
        badges: { ...s.badges, leaguesClaimable: res.leagueStatus.claimableCount },
        isBusy: false,
      }));
    } catch (err) {
      set({ isBusy: false });
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در دریافت جایزه لیگ.', 'error');
    }
  },

  loadLeaderboard: async () => {
    const token = useGameStore.getState().token;
    if (!token) {
      set({ isLoadingLeaderboard: false, leaderboardError: 'نشست کاربری معتبر نیست.' });
      return;
    }
    set({ isLoadingLeaderboard: true, leaderboardError: null });
    try {
      const res = await api.getLeaderboard(token);
      set({ leaderboard: res.leaderboard, isLoadingLeaderboard: false, leaderboardError: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در دریافت جدول برترین‌ها.';
      set({ isLoadingLeaderboard: false, leaderboardError: msg });
    }
  },

  reset: () =>
    set({
      activeModal: null,
      badges: DEFAULT_BADGES,
      questsData: null,
      battlePass: null,
      leagueStatus: null,
      leaderboard: null,
      isLoading: false,
      isLoadingQuests: false,
      isLoadingBattlePass: false,
      isLoadingLeagues: false,
      isLoadingLeaderboard: false,
      questsError: null,
      battlePassError: null,
      leaguesError: null,
      leaderboardError: null,
      isBusy: false,
    }),
}));
