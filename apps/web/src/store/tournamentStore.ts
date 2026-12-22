import { create } from 'zustand';
import type {
  TournamentDTO,
  TournamentEntryDTO,
  TournamentLeaderboardDTO,
  TournamentMilestoneDef,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface TournamentStoreState {
  tournament: TournamentDTO | null;
  entry: TournamentEntryDTO | null;
  milestones: readonly TournamentMilestoneDef[];
  leaderboard: TournamentLeaderboardDTO | null;
  isLoading: boolean;
  isBusy: boolean;
  isSearchingQueue: boolean;
  queueMessageFa: string | null;

  fetchCurrent: () => Promise<void>;
  fetchLeaderboard: () => Promise<void>;
  enterTournament: () => Promise<boolean>;
  setQueueState: (searching: boolean, messageFa: string | null) => void;
  reset: () => void;
}

export const useTournamentStore = create<TournamentStoreState>((set) => ({
  tournament: null,
  entry: null,
  milestones: [],
  leaderboard: null,
  isLoading: false,
  isBusy: false,
  isSearchingQueue: false,
  queueMessageFa: null,

  fetchCurrent: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoading: true });
    try {
      const res = await api.getTournamentCurrent(token);
      set({
        tournament: res.tournament,
        entry: res.entry,
        milestones: res.milestones,
      });
    } catch {
      // silent refresh error
    } finally {
      set({ isLoading: false });
    }
  },

  fetchLeaderboard: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    try {
      const res = await api.getTournamentLeaderboard(token);
      set({ leaderboard: res.leaderboard });
    } catch {
      // silent refresh error
    }
  },

  enterTournament: async () => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.enterTournament(token);
      set({ tournament: res.tournament, entry: res.entry });
      useGameStore.setState({ profile: res.profile });
      useGameStore
        .getState()
        .showToast(
          res.wasFree
            ? 'با موفقیت و به صورت رایگان وارد تورنمنت شدید!'
            : `ورود مجدد انجام شد (-${res.crystalsSpent.toLocaleString('fa-IR')} کریستال).`,
          'success',
        );
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در ورود به تورنمنت.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  setQueueState: (searching, messageFa) => {
    set({ isSearchingQueue: searching, queueMessageFa: messageFa });
  },

  reset: () =>
    set({
      tournament: null,
      entry: null,
      milestones: [],
      leaderboard: null,
      isLoading: false,
      isBusy: false,
      isSearchingQueue: false,
      queueMessageFa: null,
    }),
}));
