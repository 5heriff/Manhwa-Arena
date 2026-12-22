import { create } from 'zustand';
import {
  DM_HISTORY_LIMIT,
  type DirectMessageDTO,
  type DmConversationDTO,
  type DmReadReceiptPayload,
  type UserPresenceStatus,
} from '@manhwa-arena/shared';
import { api } from '../lib/api';
import { useGameStore } from './gameStore';

interface DmStore {
  conversations: DmConversationDTO[];
  activeFriendId: string | null;
  messagesByFriend: Record<string, DirectMessageDTO[]>;
  typingByFriend: Record<string, number>;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  totalUnreadCount: number;
  error: string | null;

  fetchConversations: () => Promise<void>;
  fetchMessages: (friendUserId: string) => Promise<void>;
  setActiveFriendId: (friendUserId: string | null) => void;
  appendMessage: (message: DirectMessageDTO, myUserId: string, isViewingChat: boolean) => void;
  removeMessageById: (messageId: string, pairKey?: string) => void;
  applyReadReceipt: (receipt: DmReadReceiptPayload, myUserId: string) => void;
  markConversationReadLocally: (friendUserId: string) => void;
  setFriendTyping: (fromUserId: string) => void;
  clearExpiredTyping: () => void;
  updateFriendPresence: (userId: string, status: UserPresenceStatus) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

function computeUnreadTotal(conversations: DmConversationDTO[]): number {
  let sum = 0;
  for (const c of conversations) {
    sum += c.unreadCount;
  }
  return Math.min(99, sum);
}

export const useDmStore = create<DmStore>((set, get) => ({
  conversations: [],
  activeFriendId: null,
  messagesByFriend: {},
  typingByFriend: {},
  isLoadingConversations: false,
  isLoadingMessages: false,
  totalUnreadCount: 0,
  error: null,

  fetchConversations: async () => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoadingConversations: true, error: null });
    try {
      const res = await api.getDmConversations(token);
      set({
        conversations: res.conversations,
        totalUnreadCount: computeUnreadTotal(res.conversations),
        isLoadingConversations: false,
      });
    } catch (err) {
      set({
        isLoadingConversations: false,
        error: err instanceof Error ? err.message : 'خطا در دریافت لیست مکالمات.',
      });
    }
  },

  fetchMessages: async (friendUserId) => {
    const token = useGameStore.getState().token;
    if (!token) return;
    set({ isLoadingMessages: true, error: null });
    try {
      const res = await api.getDmMessages(token, friendUserId, DM_HISTORY_LIMIT);
      set((state) => ({
        messagesByFriend: {
          ...state.messagesByFriend,
          [friendUserId]: res.messages,
        },
        isLoadingMessages: false,
      }));
    } catch (err) {
      set({
        isLoadingMessages: false,
        error: err instanceof Error ? err.message : 'خطا در دریافت پیام‌ها.',
      });
    }
  },

  setActiveFriendId: (friendUserId) => {
    set({ activeFriendId: friendUserId, error: null });
  },

  appendMessage: (message, myUserId, isViewingChat) => {
    const friendId = message.senderId === myUserId ? message.receiverId : message.senderId;
    const isIncoming = message.senderId !== myUserId;

    set((state) => {
      const prevMsgs = state.messagesByFriend[friendId] ?? [];
      if (prevMsgs.some((m) => m.id === message.id)) {
        return state;
      }
      const nextMsgs = [...prevMsgs, message].slice(-DM_HISTORY_LIMIT);

      const exists = state.conversations.some((c) => c.friend.userId === friendId);
      let nextConversations = state.conversations.map((c) => {
        if (c.friend.userId !== friendId) return c;
        const nextUnread =
          isIncoming && !isViewingChat ? c.unreadCount + 1 : c.unreadCount;
        return {
          ...c,
          lastMessage: message,
          unreadCount: nextUnread,
        };
      });

      if (!exists) {
        // Trigger background refresh to get full friend profile metadata
        void get().fetchConversations();
      } else {
        nextConversations = [...nextConversations].sort((a, b) => {
          const ta = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
          const tb = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
          return tb - ta;
        });
      }

      const nextTyping = { ...state.typingByFriend };
      if (isIncoming) {
        delete nextTyping[friendId];
      }

      return {
        messagesByFriend: {
          ...state.messagesByFriend,
          [friendId]: nextMsgs,
        },
        conversations: nextConversations,
        totalUnreadCount: computeUnreadTotal(nextConversations),
        typingByFriend: nextTyping,
      };
    });
  },

  removeMessageById: (messageId) => {
    set((state) => {
      let changed = false;
      const nextByFriend: Record<string, DirectMessageDTO[]> = {};
      for (const [fid, list] of Object.entries(state.messagesByFriend)) {
        const filtered = list.filter((m) => m.id !== messageId);
        if (filtered.length !== list.length) changed = true;
        nextByFriend[fid] = filtered;
      }
      if (!changed) return state;
      return { messagesByFriend: nextByFriend };
    });
  },

  applyReadReceipt: (receipt, myUserId) => {
    const friendId = receipt.friendUserId;
    set((state) => {
      const msgs = state.messagesByFriend[friendId];
      if (!msgs) return state;
      const updated = msgs.map((m) =>
        m.senderId === myUserId && !m.readAt ? { ...m, readAt: receipt.readAt } : m,
      );
      return {
        messagesByFriend: {
          ...state.messagesByFriend,
          [friendId]: updated,
        },
      };
    });
  },

  markConversationReadLocally: (friendUserId) => {
    set((state) => {
      const nextConversations = state.conversations.map((c) =>
        c.friend.userId === friendUserId ? { ...c, unreadCount: 0 } : c,
      );
      return {
        conversations: nextConversations,
        totalUnreadCount: computeUnreadTotal(nextConversations),
      };
    });
  },

  setFriendTyping: (fromUserId) => {
    set((state) => ({
      typingByFriend: {
        ...state.typingByFriend,
        [fromUserId]: Date.now() + 3500,
      },
    }));
  },

  clearExpiredTyping: () => {
    const now = Date.now();
    const current = get().typingByFriend;
    let changed = false;
    const next: Record<string, number> = {};
    for (const [k, exp] of Object.entries(current)) {
      if (exp > now) {
        next[k] = exp;
      } else {
        changed = true;
      }
    }
    if (changed) {
      set({ typingByFriend: next });
    }
  },

  updateFriendPresence: (userId, status) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.friend.userId === userId
          ? { ...c, friend: { ...c.friend, presenceStatus: status } }
          : c,
      ),
    }));
  },

  setError: (error) => set({ error }),

  reset: () =>
    set({
      conversations: [],
      activeFriendId: null,
      messagesByFriend: {},
      typingByFriend: {},
      isLoadingConversations: false,
      isLoadingMessages: false,
      totalUnreadCount: 0,
      error: null,
    }),
}));
