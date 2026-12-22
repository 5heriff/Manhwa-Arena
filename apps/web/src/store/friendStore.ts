import { create } from 'zustand';
import type {
  FriendChallengeReceivedPayload,
  FriendChallengeSentPayload,
  FriendDTO,
  FriendRequestDTO,
  FriendSearchResultDTO,
  FriendsListResponseDTO,
  UserPresenceStatus,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface FriendStoreState {
  friends: FriendDTO[];
  incoming: FriendRequestDTO[];
  outgoing: FriendRequestDTO[];
  incomingCount: number;
  searchResults: FriendSearchResultDTO[];
  isLoading: boolean;
  isSearching: boolean;
  isBusy: boolean;
  incomingChallenge: FriendChallengeReceivedPayload | null;
  outgoingChallenge: FriendChallengeSentPayload | null;

  applyList: (data: FriendsListResponseDTO) => void;
  updateFriendPresence: (userId: string, status: UserPresenceStatus) => void;
  fetchFriends: (options?: { silent?: boolean }) => Promise<void>;
  searchUsers: (query: string) => Promise<void>;
  clearSearch: () => void;
  sendRequest: (targetUserId: string) => Promise<boolean>;
  acceptRequest: (requestId: string) => Promise<boolean>;
  declineRequest: (requestId: string) => Promise<boolean>;
  cancelRequest: (requestId: string) => Promise<boolean>;
  removeFriend: (friendUserId: string) => Promise<boolean>;

  setIncomingChallenge: (payload: FriendChallengeReceivedPayload | null) => void;
  setOutgoingChallenge: (payload: FriendChallengeSentPayload | null) => void;
  clearChallengeById: (challengeId: string) => void;
  reset: () => void;
}

let outgoingChallengeTimer: ReturnType<typeof setTimeout> | null = null;

function clearOutgoingTimer(): void {
  if (outgoingChallengeTimer !== null) {
    clearTimeout(outgoingChallengeTimer);
    outgoingChallengeTimer = null;
  }
}

export const useFriendStore = create<FriendStoreState>((set, get) => ({
  friends: [],
  incoming: [],
  outgoing: [],
  incomingCount: 0,
  searchResults: [],
  isLoading: false,
  isSearching: false,
  isBusy: false,
  incomingChallenge: null,
  outgoingChallenge: null,

  applyList: (data) => {
    set({
      friends: data.friends,
      incoming: data.incoming,
      outgoing: data.outgoing,
      incomingCount: data.incomingCount,
    });
  },

  updateFriendPresence: (userId, status) => {
    const rankOrder: Record<UserPresenceStatus, number> = {
      online: 0,
      in_match: 1,
      offline: 2,
    };
    const isOnline = status !== 'offline';
    set((state) => {
      const hasFriend = state.friends.some((f) => f.userId === userId);
      const nextFriends = hasFriend
        ? state.friends
            .map((f) =>
              f.userId === userId
                ? { ...f, isOnline, presenceStatus: status }
                : f,
            )
            .sort((a, b) => {
              const aStatus = a.presenceStatus ?? (a.isOnline ? 'online' : 'offline');
              const bStatus = b.presenceStatus ?? (b.isOnline ? 'online' : 'offline');
              if (aStatus !== bStatus) return rankOrder[aStatus] - rankOrder[bStatus];
              return b.trophies - a.trophies;
            })
        : state.friends;

      const hasSearch = state.searchResults.some((u) => u.userId === userId);
      const nextSearchResults = hasSearch
        ? state.searchResults.map((u) =>
            u.userId === userId
              ? { ...u, isOnline, presenceStatus: status }
              : u,
          )
        : state.searchResults;

      if (!hasFriend && !hasSearch) return state;
      return {
        friends: nextFriends,
        searchResults: nextSearchResults,
      };
    });
  },

  fetchFriends: async (options) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    const silent = Boolean(options?.silent);
    if (!silent) set({ isLoading: true });
    try {
      const res = await api.getFriends(token);
      get().applyList(res);
    } catch {
      // ignore silent refresh error
    } finally {
      if (!silent) set({ isLoading: false });
    }
  },

  searchUsers: async (query) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    if (!query.trim()) {
      set({ searchResults: [], isSearching: false });
      return;
    }
    set({ isSearching: true });
    try {
      const res = await api.searchUsers(token, query);
      set({ searchResults: res.results });
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در جستجوی بازیکن.', 'error');
    } finally {
      set({ isSearching: false });
    }
  },

  clearSearch: () => set({ searchResults: [] }),

  sendRequest: async (targetUserId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.sendFriendRequest(token, targetUserId);
      get().applyList(res);
      set((state) => ({
        searchResults: state.searchResults.map((u) =>
          u.userId === targetUserId
            ? {
                ...u,
                relation: res.autoAccepted ? 'friend' : 'outgoing_pending',
                friendshipId: res.friendshipId,
              }
            : u,
        ),
      }));
      useGameStore
        .getState()
        .showToast(
          res.autoAccepted
            ? 'درخواست دوستی به صورت خودکار پذیرفته شد!'
            : 'درخواست دوستی ارسال شد.',
          'success',
        );
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در ارسال درخواست دوستی.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  acceptRequest: async (requestId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.acceptFriendRequest(token, requestId);
      set((state) => {
        const acceptedReq = state.incoming.find((r) => r.id === requestId);
        const nextIncoming = state.incoming.filter((r) => r.id !== requestId);
        const nextFriends = acceptedReq && !state.friends.some((f) => f.userId === acceptedReq.userId)
          ? [
              ...state.friends,
              {
                userId: acceptedReq.userId,
                username: acceptedReq.username,
                trophies: acceptedReq.trophies,
                league: acceptedReq.league,
                avatarFrameId: acceptedReq.avatarFrameId,
                collectorAvatarId: acceptedReq.collectorAvatarId ?? null,
                avatarHeroId: acceptedReq.avatarHeroId ?? null,
                fallbackHeroId: acceptedReq.fallbackHeroId ?? null,
                clanTag: acceptedReq.clanTag,
                isOnline: false,
                presenceStatus: 'offline' as const,
              },
            ]
          : state.friends;
        const nextSearchResults = acceptedReq
          ? state.searchResults.map((u) =>
              u.userId === acceptedReq.userId
                ? { ...u, relation: 'friend' as const, friendshipId: requestId }
                : u,
            )
          : state.searchResults;
        return {
          friends: res.friends ?? nextFriends,
          incoming: res.incoming ?? nextIncoming,
          outgoing: res.outgoing ?? state.outgoing,
          incomingCount: res.incomingCount ?? nextIncoming.length,
          searchResults: nextSearchResults,
        };
      });
      useGameStore.getState().showToast('درخواست دوستی پذیرفته شد.', 'success');
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در پذیرش درخواست.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  declineRequest: async (requestId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.declineFriendRequest(token, requestId);
      set((state) => {
        const declinedReq = state.incoming.find((r) => r.id === requestId);
        const nextIncoming = state.incoming.filter((r) => r.id !== requestId);
        const nextSearchResults = declinedReq
          ? state.searchResults.map((u) =>
              u.userId === declinedReq.userId
                ? { ...u, relation: 'none' as const, friendshipId: undefined }
                : u,
            )
          : state.searchResults;
        return {
          friends: res.friends ?? state.friends,
          incoming: res.incoming ?? nextIncoming,
          outgoing: res.outgoing ?? state.outgoing,
          incomingCount: res.incomingCount ?? nextIncoming.length,
          searchResults: nextSearchResults,
        };
      });
      useGameStore.getState().showToast('درخواست دوستی رد شد.', 'info');
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در رد درخواست.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  cancelRequest: async (requestId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.cancelFriendRequest(token, requestId);
      set((state) => {
        const cancelledReq = state.outgoing.find((r) => r.id === requestId);
        const nextOutgoing = state.outgoing.filter((r) => r.id !== requestId);
        const nextSearchResults = cancelledReq
          ? state.searchResults.map((u) =>
              u.userId === cancelledReq.userId
                ? { ...u, relation: 'none' as const, friendshipId: undefined }
                : u,
            )
          : state.searchResults;
        return {
          friends: res.friends ?? state.friends,
          incoming: res.incoming ?? state.incoming,
          outgoing: res.outgoing ?? nextOutgoing,
          incomingCount: res.incomingCount ?? state.incomingCount,
          searchResults: nextSearchResults,
        };
      });
      useGameStore.getState().showToast('درخواست دوستی لغو شد.', 'info');
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در لغو درخواست.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  removeFriend: async (friendUserId) => {
    const token = useGameStore.getState().token;
    if (!token) return false;
    set({ isBusy: true });
    try {
      const res = await api.removeFriend(token, friendUserId);
      set((state) => {
        const nextFriends = state.friends.filter((f) => f.userId !== friendUserId);
        const nextSearchResults = state.searchResults.map((u) =>
          u.userId === friendUserId
            ? { ...u, relation: 'none' as const, friendshipId: undefined }
            : u,
        );
        return {
          friends: res.friends ?? nextFriends,
          incoming: res.incoming ?? state.incoming,
          outgoing: res.outgoing ?? state.outgoing,
          incomingCount: res.incomingCount ?? state.incomingCount,
          searchResults: nextSearchResults,
        };
      });
      useGameStore.getState().showToast('بازیکن از لیست دوستان حذف شد.', 'info');
      return true;
    } catch (err) {
      useGameStore
        .getState()
        .showToast(err instanceof Error ? err.message : 'خطا در حذف دوست.', 'error');
      return false;
    } finally {
      set({ isBusy: false });
    }
  },

  setIncomingChallenge: (payload) => set({ incomingChallenge: payload }),
  setOutgoingChallenge: (payload) => {
    clearOutgoingTimer();
    set({ outgoingChallenge: payload });
    if (payload) {
      const delayMs = Math.max(0, payload.expiresAt - Date.now());
      outgoingChallengeTimer = setTimeout(() => {
        outgoingChallengeTimer = null;
        set((state) => ({
          outgoingChallenge:
            state.outgoingChallenge?.challengeId === payload.challengeId
              ? null
              : state.outgoingChallenge,
        }));
      }, delayMs);
    }
  },
  clearChallengeById: (challengeId) => {
    if (get().outgoingChallenge?.challengeId === challengeId) {
      clearOutgoingTimer();
    }
    set((state) => ({
      incomingChallenge:
        state.incomingChallenge?.challengeId === challengeId ? null : state.incomingChallenge,
      outgoingChallenge:
        state.outgoingChallenge?.challengeId === challengeId ? null : state.outgoingChallenge,
    }));
  },

  reset: () => {
    clearOutgoingTimer();
    set({
      friends: [],
      incoming: [],
      outgoing: [],
      incomingCount: 0,
      searchResults: [],
      isLoading: false,
      isSearching: false,
      isBusy: false,
      incomingChallenge: null,
      outgoingChallenge: null,
    });
  },
}));
