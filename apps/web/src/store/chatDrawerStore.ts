import { create } from 'zustand';
import {
  GLOBAL_CHAT_HISTORY_LIMIT,
  type GlobalChatJoinedPayload,
  type GlobalChatMessageDTO,
  type GlobalChatRoomInfoDTO,
} from '@manhwa-arena/shared';

export type ChatDrawerTab = 'global' | 'clan' | 'friends';

const LOCAL_MUTED_STORAGE_KEY = 'manhwa_arena_local_muted_users';
const LOCAL_MUTED_NAMES_STORAGE_KEY = 'manhwa_arena_local_muted_user_names';

function loadLocalMutedUserIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_MUTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveLocalMutedUserIds(ids: string[]): void {
  try {
    localStorage.setItem(LOCAL_MUTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function loadLocalMutedNames(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_MUTED_NAMES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalMutedNames(names: Record<string, string>): void {
  try {
    localStorage.setItem(LOCAL_MUTED_NAMES_STORAGE_KEY, JSON.stringify(names));
  } catch {
    // ignore storage errors
  }
}

interface ChatDrawerStore {
  isOpen: boolean;
  activeTab: ChatDrawerTab;
  currentRoomId: string | null;
  rooms: GlobalChatRoomInfoDTO[];
  globalMessages: GlobalChatMessageDTO[];
  globalUnreadCount: number;
  clanUnreadCount: number;
  localMutedUserIds: string[];
  localMutedUserNames: Record<string, string>;
  globalJoinedOnce: boolean;
  isGlobalLoading: boolean;
  globalError: string | null;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  setActiveTab: (tab: ChatDrawerTab) => void;
  openToTab: (tab: ChatDrawerTab) => void;

  setGlobalJoined: (payload: GlobalChatJoinedPayload) => void;
  appendGlobalMessage: (message: GlobalChatMessageDTO, options?: { skipMuteCheck?: boolean }) => void;
  removeGlobalMessage: (messageId: string) => void;
  updateGlobalRoomInfo: (room: GlobalChatRoomInfoDTO) => void;
  incrementClanUnread: () => void;
  clearClanUnread: () => void;
  setGlobalLoading: (loading: boolean) => void;
  setGlobalError: (error: string | null) => void;

  muteUserLocally: (userId: string, username?: string) => void;
  unmuteUserLocally: (userId: string) => void;
  isUserMutedLocally: (userId: string) => boolean;
  reset: () => void;
}

export const useChatDrawerStore = create<ChatDrawerStore>((set, get) => ({
  isOpen: false,
  activeTab: 'global',
  currentRoomId: null,
  rooms: [],
  globalMessages: [],
  globalUnreadCount: 0,
  clanUnreadCount: 0,
  localMutedUserIds: loadLocalMutedUserIds(),
  localMutedUserNames: loadLocalMutedNames(),
  globalJoinedOnce: false,
  isGlobalLoading: false,
  globalError: null,

  setOpen: (open) => {
    set((state) => ({
      isOpen: open,
      globalUnreadCount: open && state.activeTab === 'global' ? 0 : state.globalUnreadCount,
      clanUnreadCount: open && state.activeTab === 'clan' ? 0 : state.clanUnreadCount,
    }));
  },

  toggleOpen: () => {
    const next = !get().isOpen;
    get().setOpen(next);
  },

  setActiveTab: (tab) => {
    set((state) => ({
      activeTab: tab,
      globalUnreadCount: state.isOpen && tab === 'global' ? 0 : state.globalUnreadCount,
      clanUnreadCount: state.isOpen && tab === 'clan' ? 0 : state.clanUnreadCount,
    }));
  },

  openToTab: (tab) => {
    set((state) => ({
      isOpen: true,
      activeTab: tab,
      globalUnreadCount: tab === 'global' ? 0 : state.globalUnreadCount,
      clanUnreadCount: tab === 'clan' ? 0 : state.clanUnreadCount,
    }));
  },

  setGlobalJoined: (payload) => {
    const state = get();
    let nextMessages: GlobalChatMessageDTO[];
    if (state.currentRoomId && state.currentRoomId === payload.roomId) {
      const byId = new Map<string, GlobalChatMessageDTO>();
      for (const m of state.globalMessages) {
        byId.set(m.id, m);
      }
      for (const m of payload.messages) {
        if (!state.localMutedUserIds.includes(m.sender.userId)) {
          byId.set(m.id, m);
        }
      }
      nextMessages = [...byId.values()]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-GLOBAL_CHAT_HISTORY_LIMIT);
    } else {
      nextMessages = payload.messages
        .filter((m) => !state.localMutedUserIds.includes(m.sender.userId))
        .slice(-GLOBAL_CHAT_HISTORY_LIMIT);
    }
    set({
      currentRoomId: payload.roomId,
      rooms: payload.rooms,
      globalMessages: nextMessages,
      globalJoinedOnce: true,
      isGlobalLoading: false,
      globalError: state.currentRoomId === payload.roomId ? state.globalError : null,
    });
  },

  appendGlobalMessage: (message, options) => {
    const state = get();
    if (!options?.skipMuteCheck && state.localMutedUserIds.includes(message.sender.userId)) return;
    if (state.globalMessages.some((m) => m.id === message.id)) return;
    const nextMessages = [...state.globalMessages, message].slice(-GLOBAL_CHAT_HISTORY_LIMIT);
    set({
      globalMessages: nextMessages,
      globalUnreadCount: 0,
    });
  },

  removeGlobalMessage: (messageId) => {
    set((state) => ({
      globalMessages: state.globalMessages.filter((m) => m.id !== messageId),
    }));
  },

  updateGlobalRoomInfo: (room) => {
    set((state) => ({
      rooms: state.rooms.map((r) => (r.roomId === room.roomId ? { ...r, ...room } : r)),
    }));
  },

  incrementClanUnread: () => {
    const state = get();
    if (state.isOpen && state.activeTab === 'clan') return;
    set({ clanUnreadCount: Math.min(99, state.clanUnreadCount + 1) });
  },

  clearClanUnread: () => set({ clanUnreadCount: 0 }),

  setGlobalLoading: (loading) => set({ isGlobalLoading: loading }),

  setGlobalError: (error) => set({ globalError: error }),

  muteUserLocally: (userId, username) => {
    const current = get().localMutedUserIds;
    if (current.includes(userId)) return;
    const next = [...current, userId];
    const nextNames = { ...get().localMutedUserNames };
    if (username) {
      nextNames[userId] = username;
    }
    saveLocalMutedUserIds(next);
    saveLocalMutedNames(nextNames);
    set((state) => ({
      localMutedUserIds: next,
      localMutedUserNames: nextNames,
      globalMessages: state.globalMessages.filter((m) => m.sender.userId !== userId),
    }));
  },

  unmuteUserLocally: (userId) => {
    const next = get().localMutedUserIds.filter((id) => id !== userId);
    const nextNames = { ...get().localMutedUserNames };
    delete nextNames[userId];
    saveLocalMutedUserIds(next);
    saveLocalMutedNames(nextNames);
    set({ localMutedUserIds: next, localMutedUserNames: nextNames });
  },

  isUserMutedLocally: (userId) => get().localMutedUserIds.includes(userId),

  reset: () =>
    set({
      isOpen: false,
      currentRoomId: null,
      rooms: [],
      globalMessages: [],
      globalUnreadCount: 0,
      clanUnreadCount: 0,
      globalJoinedOnce: false,
      isGlobalLoading: false,
      globalError: null,
    }),
}));
