import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdminDmConversationSummaryDTO,
  AdminDmMessageDTO,
} from '@manhwa-arena/shared';
import { subscribeAdminDmMessages } from '../../../hooks/useSocket';
import { api } from '../../../lib/api';
import { useAdminStore } from '../../../store/adminStore';
import { useGameStore } from '../../../store/gameStore';
import { formatFaNumber } from '../../../utils/format';
import { GameButton, GameIcon } from '../../game-ui';
import { AdminConfirmButton } from './AdminConfirmButton';
import { formatAdminTimeFa } from './adminLabels';

interface AdminDmMonitorSectionProps {
  initialUserId?: string | null;
  refreshKey?: number;
}

export function AdminDmMonitorSection({ initialUserId, refreshKey }: AdminDmMonitorSectionProps) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);
  const setUserChatMute = useAdminStore((s) => s.setUserChatMute);
  const setUserBan = useAdminStore((s) => s.setUserBan);
  const storeBusy = useAdminStore((s) => s.isBusy);

  const [query, setQuery] = useState(initialUserId ?? '');
  const [conversations, setConversations] = useState<AdminDmConversationSummaryDTO[]>([]);
  const [selectedPairKey, setSelectedPairKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<AdminDmMessageDTO[]>([]);
  const [busy, setBusy] = useState(false);
  const isActionBusy = busy || storeBusy;

  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const selectedPairKeyRef = useRef<string | null>(null);
  selectedPairKeyRef.current = selectedPairKey;
  const messagesReqIdRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;

  const selectedConv = conversations.find((c) => c.pairKey === selectedPairKey) ?? null;

  const loadConversations = useCallback(
    async (opts?: { q?: string; userId?: string }) => {
      if (!token) return;
      try {
        const res = await api.getAdminDmConversations(token, opts);
        setConversations(res.conversations);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'خطا در دریافت مکالمات خصوصی.', 'error');
      }
    },
    [token, showToast],
  );

  const loadMessages = useCallback(
    async (pairKey: string) => {
      if (!token) return;
      const reqId = ++messagesReqIdRef.current;
      try {
        const res = await api.getAdminDmMessages(token, pairKey);
        if (reqId !== messagesReqIdRef.current) return;
        setMessages(res.messages);
      } catch (err) {
        if (reqId !== messagesReqIdRef.current) return;
        showToast(err instanceof Error ? err.message : 'خطا در دریافت پیام‌های خصوصی.', 'error');
      }
    },
    [token, showToast],
  );

  useEffect(() => {
    setSelectedPairKey(null);
    setMessages([]);
    if (initialUserId) {
      setQuery(initialUserId);
      void loadConversations({ userId: initialUserId });
    } else {
      void loadConversations();
    }
  }, [initialUserId, loadConversations]);

  useEffect(() => {
    if (!refreshKey) return;
    void loadConversations({ q: queryRef.current.trim() || undefined });
    if (selectedPairKeyRef.current) {
      void loadMessages(selectedPairKeyRef.current);
    }
  }, [refreshKey, loadConversations, loadMessages]);

  const lastMessageId = messages.length > 0 ? (messages[messages.length - 1]?.id ?? null) : null;
  useEffect(() => {
    if (selectedPairKey && lastMessageId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, [selectedPairKey, lastMessageId]);

  // Attach listener once while mounted (uses ref for selectedPairKey)
  useEffect(() => {
    const unsub = subscribeAdminDmMessages((payload) => {
      if (payload.pairKey === selectedPairKeyRef.current) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === payload.message.id)) return prev;
          return [
            ...prev,
            {
              id: payload.message.id,
              pairKey: payload.pairKey,
              senderId: payload.message.senderId,
              senderUsername: payload.senderUsername ?? 'بازیکن',
              receiverId: payload.message.receiverId,
              type: payload.message.type,
              content: payload.message.content,
              stickerId: payload.message.stickerId ?? null,
              readAt: payload.message.readAt,
              createdAt: payload.message.createdAt,
            },
          ].slice(-200);
        });
      }
      const exists = conversationsRef.current.some((c) => c.pairKey === payload.pairKey);
      if (!exists) {
        void loadConversations({ q: queryRef.current.trim() || undefined });
      } else {
        setConversations((prev) => {
          const idx = prev.findIndex((c) => c.pairKey === payload.pairKey);
          const existing = idx >= 0 ? prev[idx] : undefined;
          if (!existing) return prev;
          const updated: AdminDmConversationSummaryDTO = {
            ...existing,
            lastMessage: {
              id: payload.message.id,
              senderId: payload.message.senderId,
              content: payload.message.content,
              type: payload.message.type,
              stickerId: payload.message.stickerId ?? null,
              createdAt: payload.message.createdAt,
            },
            totalMessages: existing.totalMessages + 1,
          };
          return [updated, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
        });
      }
    });
    return unsub;
  }, [loadConversations]);

  const handleSelectConversation = (pairKey: string) => {
    setSelectedPairKey(pairKey);
    void loadMessages(pairKey);
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      await api.deleteAdminDmMessage(token, messageId);
      const pairKey = selectedPairKey;
      const remaining = messagesRef.current.filter((m) => m.id !== messageId);
      const nextLast = remaining.length > 0 ? (remaining[remaining.length - 1] ?? null) : null;
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      if (pairKey) {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.pairKey !== pairKey) return c;
            const isDeletingLast = c.lastMessage?.id === messageId;
            return {
              ...c,
              totalMessages: Math.max(0, c.totalMessages - 1),
              lastMessage: isDeletingLast
                ? nextLast
                  ? {
                      id: nextLast.id,
                      senderId: nextLast.senderId,
                      content: nextLast.content,
                      type: nextLast.type,
                      stickerId: nextLast.stickerId ?? null,
                      createdAt: nextLast.createdAt,
                    }
                  : null
                : c.lastMessage,
            };
          }),
        );
      }
      showToast('پیام خصوصی به‌صورت زنده حذف شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف پیام.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickWarn = async (userId: string, username: string) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      await api.warnAdminUser(
        token,
        userId,
        'اخطار مدیریت به دلیل رفتار نامناسب در چت خصوصی.',
      );
      showToast(`اخطار زنده به ${username} ارسال شد.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال اخطار.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBanUser = async (userId: string, currentBanned: boolean) => {
    const ok = await setUserBan(userId, {
      isBanned: !currentBanned,
      banReason: !currentBanned ? 'تخلف در چت خصوصی' : null,
    });
    if (ok) {
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          userA: c.userA.id === userId ? { ...c.userA, isBanned: !currentBanned } : c.userA,
          userB: c.userB.id === userId ? { ...c.userB, isBanned: !currentBanned } : c.userB,
        })),
      );
    }
  };

  return (
    <div className="flex-1 min-h-0 flex gap-2">
      {/* ستون لیست مکالمات */}
      <div className="w-[36%] min-h-0 flex flex-col gap-1.5 border-l border-white/10 pl-2">
        <div className="flex gap-1">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void loadConversations({ q: query.trim() || undefined });
              }
            }}
            placeholder="نام کاربری یا شناسه..."
            className="flex-1 min-w-0 bg-[#140e24] border border-white/15 rounded px-2 py-1 text-[11px] text-white outline-none focus:border-amber-400"
          />
          <GameButton
            variant="gold"
            size="xs"
            onClick={() => void loadConversations({ q: query.trim() || undefined })}
          >
            <GameIcon name="search" className="h-3.5 w-3.5" />
          </GameButton>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 pl-0.5">
          {conversations.length === 0 ? (
            <div className="text-[11px] text-slate-400 text-center py-6">
              مکالمه خصوصی ثبت‌شده‌ای یافت نشد.
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.pairKey === selectedPairKey;
              return (
                <button
                  key={c.pairKey}
                  type="button"
                  onClick={() => handleSelectConversation(c.pairKey)}
                  className={`w-full text-right rounded p-2 border transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/70'
                      : 'bg-[#120d20] border-white/10 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-100">
                    <span className="truncate">
                      {c.userA.username} — {c.userB.username}
                    </span>
                    <span className="shrink-0 text-[10px] text-amber-300 game-num">
                      {formatFaNumber(c.totalMessages)}
                    </span>
                  </div>
                  {c.lastMessage && (
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {c.lastMessage.type === 'STICKER'
                        ? `[استیکر] ${c.lastMessage.content}`
                        : c.lastMessage.content}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ستون پیام‌ها */}
      <div className="flex-1 min-h-0 flex flex-col gap-1.5">
        {selectedConv ? (
          <>
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 bg-[#140e24] border border-white/10 rounded px-2 py-1.5">
              <div className="text-[11px] font-bold text-amber-200 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1">
                  <span>{selectedConv.userA.username}</span>
                  <span className="text-[10px] text-amber-300 game-num inline-flex items-center gap-0.5">
                    ({formatFaNumber(selectedConv.userA.trophies)}
                    <GameIcon name="trophy" className="h-3 w-3" />)
                  </span>
                </span>
                <span className="text-slate-500">/</span>
                <span className="inline-flex items-center gap-1">
                  <span>{selectedConv.userB.username}</span>
                  <span className="text-[10px] text-amber-300 game-num inline-flex items-center gap-0.5">
                    ({formatFaNumber(selectedConv.userB.trophies)}
                    <GameIcon name="trophy" className="h-3 w-3" />)
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[selectedConv.userA, selectedConv.userB].map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center gap-1 bg-black/30 rounded px-1.5 py-0.5"
                  >
                    <span className="text-[10px] text-slate-200">{u.username}</span>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void handleQuickWarn(u.id, u.username)}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-amber-600/70 text-white hover:bg-amber-500 disabled:opacity-50"
                    >
                      اخطار
                    </button>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void setUserChatMute(u.id, { durationMinutes: 60 })}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-purple-600/70 text-white hover:bg-purple-500 disabled:opacity-50"
                    >
                      میوت
                    </button>
                    {u.isBanned ? (
                      <button
                        type="button"
                        disabled={isActionBusy}
                        onClick={() => void handleToggleBanUser(u.id, true)}
                        className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-700/80 text-white hover:bg-emerald-600 disabled:opacity-50"
                      >
                        آنبن
                      </button>
                    ) : (
                      <AdminConfirmButton
                        label="بن"
                        confirmLabel="تأیید"
                        variant="crimson"
                        size="xs"
                        disabled={isActionBusy}
                        onConfirm={() => handleToggleBanUser(u.id, false)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 pl-1">
              {messages.length === 0 ? (
                <div className="text-[11px] text-slate-400 text-center py-6">
                  پیامی در این مکالمه ثبت نشده است.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-2 bg-[#120d20] border border-white/10 rounded px-2 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="font-bold text-amber-300">{m.senderUsername}</span>
                        <span className="text-slate-500 game-num">
                          {formatAdminTimeFa(m.createdAt)}
                        </span>
                        {m.readAt && (
                          <span className="text-emerald-400 flex items-center gap-0.5">
                            <GameIcon name="check" className="h-2.5 w-2.5" />
                            خوانده‌شده
                          </span>
                        )}
                      </div>
                      <div className="text-slate-100 break-words mt-0.5">
                        {m.type === 'STICKER' ? `[استیکر: ${m.stickerId}] ${m.content}` : m.content}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void handleDeleteMessage(m.id)}
                      className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-rose-900/70 text-rose-200 border border-rose-500/40 hover:bg-rose-800 disabled:opacity-50"
                      title="حذف زنده"
                    >
                      <GameIcon name="trash" className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[11px] text-slate-400">
            یک مکالمه از سمت راست انتخاب کنید تا تا ۲۰۰ پیام آخر نمایش داده شود.
          </div>
        )}
      </div>
    </div>
  );
}
