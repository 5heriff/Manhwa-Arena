import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_EQUIPPED_STICKER_IDS,
  DM_MESSAGE_MAX_LEN,
  STICKERS,
  STICKER_BY_ID,
  type DmConversationDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import {
  emitDmMarkRead,
  emitDmReport,
  emitDmSend,
  emitDmTyping,
  emitFriendChallengeSend,
} from '../../hooks/useSocket';
import { useDmStore } from '../../store/dmStore';
import { useGameStore } from '../../store/gameStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { useShopStore } from '../../store/shopStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AnimatedSticker,
  AvatarFrame,
  GameButton,
  GameIcon,
  SmoothImage,
} from '../game-ui';

interface DmPanelProps {
  profile: UserProfileDTO;
}

function getPresenceMeta(status: 'offline' | 'online' | 'in_match') {
  if (status === 'in_match') {
    return { label: 'در نبرد', dotClass: 'bg-amber-400', textClass: 'text-amber-300' };
  }
  if (status === 'online') {
    return { label: 'آنلاین', dotClass: 'bg-emerald-400', textClass: 'text-emerald-300' };
  }
  return { label: 'آفلاین', dotClass: 'bg-slate-500', textClass: 'text-slate-400' };
}

function formatTimeFa(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function DmPanel({ profile }: DmPanelProps) {
  const conversations = useDmStore((s) => s.conversations);
  const activeFriendId = useDmStore((s) => s.activeFriendId);
  const messagesByFriend = useDmStore((s) => s.messagesByFriend);
  const typingByFriend = useDmStore((s) => s.typingByFriend);
  const isLoadingConversations = useDmStore((s) => s.isLoadingConversations);
  const isLoadingMessages = useDmStore((s) => s.isLoadingMessages);
  const error = useDmStore((s) => s.error);
  const fetchConversations = useDmStore((s) => s.fetchConversations);
  const fetchMessages = useDmStore((s) => s.fetchMessages);
  const setActiveFriendId = useDmStore((s) => s.setActiveFriendId);
  const markConversationReadLocally = useDmStore((s) => s.markConversationReadLocally);
  const clearExpiredTyping = useDmStore((s) => s.clearExpiredTyping);
  const setError = useDmStore((s) => s.setError);
  const showToast = useGameStore((s) => s.showToast);
  const cosmetics = useShopStore((s) => s.cosmetics);
  const loadShopAll = useShopStore((s) => s.loadAll);
  const token = useGameStore((s) => s.token);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastTypingEmitRef = useRef(0);

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (!cosmetics && token) {
      void loadShopAll();
    }
  }, [cosmetics, token, loadShopAll]);

  useEffect(() => {
    if (!activeFriendId) return;
    void fetchMessages(activeFriendId);
    markConversationReadLocally(activeFriendId);
    void emitDmMarkRead(activeFriendId);
  }, [activeFriendId, fetchMessages, markConversationReadLocally]);

  const hasTypingEntries = Object.keys(typingByFriend).length > 0;
  useEffect(() => {
    if (!hasTypingEntries) return;
    const timer = window.setInterval(() => {
      clearExpiredTyping();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasTypingEntries, clearExpiredTyping]);

  const activeConversation: DmConversationDTO | null = useMemo(() => {
    if (!activeFriendId) return null;
    return conversations.find((c) => c.friend.userId === activeFriendId) ?? null;
  }, [conversations, activeFriendId]);

  const messages = useMemo(() => {
    if (!activeFriendId) return [];
    return messagesByFriend[activeFriendId] ?? [];
  }, [messagesByFriend, activeFriendId]);

  const isFriendTyping = useMemo(() => {
    if (!activeFriendId) return false;
    const exp = typingByFriend[activeFriendId];
    return Boolean(exp && exp > Date.now());
  }, [typingByFriend, activeFriendId]);

  const unlockedStickers = useMemo(() => {
    const owned = new Set<string>([
      ...DEFAULT_EQUIPPED_STICKER_IDS,
      ...(profile.equippedStickerIds ?? []),
    ]);
    for (const st of cosmetics?.stickers ?? []) {
      if (st.owned) owned.add(st.id);
    }
    return STICKERS.filter((st) => owned.has(st.id));
  }, [profile.equippedStickerIds, cosmetics?.stickers]);

  const lastMessageId = messages.length > 0 ? (messages[messages.length - 1]?.id ?? null) : null;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [lastMessageId, activeFriendId]);

  const handleSendText = async () => {
    if (!activeFriendId || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSending(true);
    setError(null);
    soundManager.playSfx('ui_click');
    try {
      const res = await emitDmSend({ receiverId: activeFriendId, content: trimmed });
      if (res.ok) {
        setDraft('');
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSendSticker = async (stickerId: string) => {
    if (!activeFriendId || sending) return;
    setSending(true);
    setError(null);
    setStickerOpen(false);
    soundManager.playSfx('ui_click');
    try {
      const res = await emitDmSend({ receiverId: activeFriendId, stickerId });
      if (!res.ok && res.error) {
        setError(res.error);
      }
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (val: string) => {
    setDraft(val);
    if (!activeFriendId) return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current >= 2000) {
      lastTypingEmitRef.current = now;
      emitDmTyping(activeFriendId);
    }
  };

  const handleQuickChallenge = async () => {
    if (!activeConversation) return;
    if (activeConversation.friend.presenceStatus !== 'online') {
      showToast('دوست شما در حال حاضر آماده نبرد نیست.', 'error');
      return;
    }
    soundManager.playSfx('ui_click');
    const res = await emitFriendChallengeSend(activeConversation.friend.userId);
    if (!res.ok && res.error && !/^[A-Z0-9_]+$/.test(res.error)) {
      showToast(res.error, 'error');
    }
  };

  const handleReport = async (messageId: string, reportedUserId: string) => {
    setReportingMsgId(messageId);
    try {
      const res = await emitDmReport({
        messageId,
        reportedUserId,
        reason: 'گزارش از گفت‌وگوی خصوصی',
      });
      if (res.ok) {
        showToast('گزارش پیام برای بررسی مدیریت ثبت شد.', 'success');
      } else {
        showToast(res.error ?? 'خطا در ثبت گزارش.', 'error');
      }
    } finally {
      setReportingMsgId(null);
    }
  };

  if (!activeFriendId) {
    return (
      <div className="flex flex-1 flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1.5">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-400">
              در حال دریافت لیست دوستان...
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
              <GameIcon name="users" className="h-8 w-8 text-slate-500" />
              <p className="text-xs font-bold text-slate-300">هنوز دوستی برای گفت‌وگو ندارید</p>
              <p className="text-[11px] text-slate-400">
                از بخش «دوستان» بازیکن‌های دیگر را اضافه کنید تا بتوانید خصوصی چت کنید.
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const p = getPresenceMeta(conv.friend.presenceStatus);
              const heroId = conv.friend.avatarHeroId || conv.friend.fallbackHeroId || 'sung_jinwoo';
              const portraitUrl = getCharacterPortraitUrl(heroId);
              return (
                <button
                  key={conv.pairKey}
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setActiveFriendId(conv.friend.userId);
                  }}
                  className="w-full flex items-center gap-2.5 rounded-lg border border-slate-700/70 bg-slate-900/90 hover:bg-slate-800/90 px-2.5 py-2 text-right transition-colors"
                >
                  <div className="relative shrink-0">
                    <AvatarFrame
                      frameId={conv.friend.avatarFrameId}
                      collectorAvatarId={conv.friend.collectorAvatarId}
                      sizeClass="h-9 w-9"
                    >
                      <SmoothImage
                        src={portraitUrl}
                        alt={conv.friend.username}
                        className="h-full w-full object-cover"
                      />
                    </AvatarFrame>
                    <span
                      className={`absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border border-slate-950 ${p.dotClass}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-black text-slate-100">
                        {conv.friend.username}
                      </span>
                      {conv.friend.clanTag && (
                        <span className="text-[9px] font-bold text-amber-300/90">
                          [{conv.friend.clanTag}]
                        </span>
                      )}
                      <span className={`text-[9px] font-bold mr-auto ${p.textClass}`}>
                        {p.label}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-slate-400 mt-0.5">
                      {conv.lastMessage
                        ? conv.lastMessage.type === 'STICKER'
                          ? `استیکر: ${conv.lastMessage.content}`
                          : conv.lastMessage.content
                        : 'شروع گفت‌وگوی خصوصی...'}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="shrink-0 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-[10px] font-black text-white">
                      {formatFaNumber(Math.min(99, conv.unreadCount))}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const friend = activeConversation?.friend;
  const presence = getPresenceMeta(friend?.presenceStatus ?? 'offline');
  const heroId = friend?.avatarHeroId || friend?.fallbackHeroId || 'sung_jinwoo';

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Header گفت‌وگوی فعال */}
      <div className="flex items-center gap-2 border-b border-slate-700/80 bg-slate-950/90 px-2 py-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setActiveFriendId(null);
            setStickerOpen(false);
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 shrink-0"
          title="بازگشت به لیست مکالمات"
        >
          <GameIcon name="caret_right" className="h-3.5 w-3.5" />
        </button>

        {friend && (
          <button
            type="button"
            onClick={() => openPlayerProfile(friend.userId)}
            className="flex min-w-0 flex-1 items-center gap-2 text-right hover:opacity-90"
          >
            <AvatarFrame
              frameId={friend.avatarFrameId}
              collectorAvatarId={friend.collectorAvatarId}
              sizeClass="h-7 w-7"
            >
              <SmoothImage
                src={getCharacterPortraitUrl(heroId)}
                alt={friend.username}
                className="h-full w-full object-cover"
              />
            </AvatarFrame>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-black text-slate-100">{friend.username}</div>
              <div className={`text-[9px] font-bold ${presence.textClass}`}>
                {isFriendTyping ? 'در حال نوشتن...' : presence.label}
              </div>
            </div>
          </button>
        )}

        <GameButton
          variant="stone"
          size="sm"
          onClick={handleQuickChallenge}
          disabled={!friend || friend.presenceStatus !== 'online'}
          className="shrink-0 px-2 py-1 text-[10px]"
          title="نبرد دوستانه لول ۵"
        >
          <GameIcon name="swords" className="h-3.5 w-3.5 text-amber-300" />
          <span>نبرد دوستانه</span>
        </GameButton>
      </div>

      {/* لیست پیام‌ها */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2">
        {isLoadingMessages && messages.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-xs text-slate-400">
            در حال بارگذاری پیام‌ها...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
            <GameIcon name="chat" className="h-7 w-7 text-slate-600" />
            <p className="text-[11px] text-slate-400">اولین پیام را ارسال کنید!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === profile.id;
            const stickerDef = msg.stickerId ? STICKER_BY_ID.get(msg.stickerId) : undefined;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`group relative max-w-[82%] rounded-xl px-2.5 py-1.5 border ${
                    isMine
                      ? 'bg-amber-950/80 border-amber-500/40 text-amber-50'
                      : 'bg-slate-800/95 border-slate-700/80 text-slate-100'
                  }`}
                >
                  {msg.type === 'STICKER' && stickerDef ? (
                    <div className="flex items-center justify-center py-0.5">
                      <AnimatedSticker stickerId={stickerDef.id} sizeClass="h-14 w-14" />
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed break-words whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  )}
                  <div
                    className={`mt-1 flex items-center gap-1.5 text-[9px] text-slate-400 ${
                      isMine ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <span>{formatTimeFa(msg.createdAt)}</span>
                    {isMine && (
                      <span className={msg.readAt ? 'text-sky-400' : 'text-slate-500'}>
                        <GameIcon
                          name={msg.readAt ? 'checks' : 'check'}
                          className={`h-3 w-3 inline ${msg.readAt ? 'text-sky-400' : 'text-slate-500'}`}
                        />
                      </span>
                    )}
                    {!isMine && (
                      <button
                        type="button"
                        disabled={reportingMsgId === msg.id}
                        onClick={() => handleReport(msg.id, msg.senderId)}
                        className="opacity-70 hover:opacity-100 text-rose-400 hover:text-rose-300"
                        title="گزارش پیام"
                      >
                        <GameIcon name="flag" className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* پنل استیکر */}
      {stickerOpen && (
        <div className="border-t border-slate-700/80 bg-slate-950 px-2 py-2 grid grid-cols-5 gap-1.5 shrink-0 max-h-32 overflow-y-auto">
          {unlockedStickers.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSendSticker(st.id)}
              className="flex flex-col items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900 hover:bg-slate-800 p-1"
              title={st.labelFa}
            >
              <AnimatedSticker stickerId={st.id} sizeClass="h-8 w-8" hoverOnly />
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="px-2.5 py-1 bg-rose-950/90 border-t border-rose-500/40 text-[10px] font-bold text-rose-200 shrink-0">
          {error}
        </div>
      )}

      {/* نوار ارسال پیام */}
      <div className="flex items-center gap-1.5 border-t border-slate-700/80 bg-slate-950 px-2 py-2 shrink-0">
        <button
          type="button"
          onClick={() => setStickerOpen((v) => !v)}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
            stickerOpen
              ? 'border-amber-400/70 bg-amber-950/80 text-amber-300'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
          title="استیکرها"
        >
          <GameIcon name="emote_badge" className="h-4 w-4" />
        </button>
        <input
          type="text"
          value={draft}
          maxLength={DM_MESSAGE_MAX_LEN}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSendText();
            }
          }}
          placeholder="پیام خصوصی به دوست..."
          className="flex-1 min-w-0 h-8 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
        />
        <GameButton
          variant="gold"
          size="sm"
          disabled={sending || !draft.trim()}
          onClick={handleSendText}
          className="h-8 px-2.5 text-xs shrink-0"
        >
          ارسال
        </GameButton>
      </div>
    </div>
  );
}
