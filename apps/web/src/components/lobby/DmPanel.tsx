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
    return { label: 'در نبرد', dotClass: 'bg-[#E6A83A]', textClass: 'text-[#E6A83A]' };
  }
  if (status === 'online') {
    return { label: 'آنلاین', dotClass: 'bg-[#10B981]', textClass: 'text-[#10B981]' };
  }
  return { label: 'آفلاین', dotClass: 'bg-[#647087]', textClass: 'text-[#647087]' };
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
      <div className="flex flex-1 flex-col min-h-0 bg-[#0B0F17]">
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-xs text-[#96A0B5]">
              در حال دریافت لیست دوستان...
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
              <GameIcon name="users" className="h-8 w-8 text-[#647087]" />
              <p className="text-xs font-bold text-[#F1EFEA]">هنوز دوستی برای گفت‌وگو ندارید</p>
              <p className="text-[11px] text-[#96A0B5]">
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
                  className="w-full flex items-center gap-2.5 border border-[#262F42] bg-[#11151E] hover:bg-[#181E2B] hover:border-[#38445C] px-2.5 py-2 text-right transition-colors cursor-pointer"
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
                      className={`absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border border-[#090B10] ${p.dotClass}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-[#F1EFEA]">
                        {conv.friend.username}
                      </span>
                      {conv.friend.clanTag && (
                        <span className="text-[9px] font-bold text-[#96A0B5] latin-code">
                          [{conv.friend.clanTag}]
                        </span>
                      )}
                      <span className={`text-[9px] font-bold mr-auto ${p.textClass}`}>
                        {p.label}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-[#96A0B5] mt-0.5">
                      {conv.lastMessage
                        ? conv.lastMessage.type === 'STICKER'
                          ? `استیکر: ${conv.lastMessage.content}`
                          : conv.lastMessage.content
                        : 'شروع گفت‌وگوی خصوصی...'}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="shrink-0 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-[#E11D48] text-[9.5px] font-bold text-[#FFF1F2] num-live leading-none">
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
    <div className="flex flex-1 flex-col min-h-0 bg-[#0B0F17]">
      {/* Header گفت‌وگوی فعال */}
      <div className="flex items-center gap-2 border-b border-[#262F42] bg-[#0D111A] px-2.5 py-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setActiveFriendId(null);
            setStickerOpen(false);
          }}
          className="inline-flex h-7 w-7 items-center justify-center border border-[#262F42] bg-[#11151E] text-[#96A0B5] hover:border-[#38445C] hover:text-[#F1EFEA] shrink-0 cursor-pointer transition-colors"
          title="بازگشت به لیست مکالمات"
        >
          <GameIcon name="caret_right" className="h-3.5 w-3.5" />
        </button>

        {friend && (
          <button
            type="button"
            onClick={() => openPlayerProfile(friend.userId)}
            className="flex min-w-0 flex-1 items-center gap-2 text-right hover:opacity-90 cursor-pointer"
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
              <div className="truncate text-xs font-bold text-[#F1EFEA]">{friend.username}</div>
              <div className={`text-[9px] font-bold ${isFriendTyping ? 'text-[#38BDF8]' : presence.textClass}`}>
                {isFriendTyping ? 'در حال نوشتن...' : presence.label}
              </div>
            </div>
          </button>
        )}

        <GameButton
          variant="arcane"
          size="xs"
          onClick={handleQuickChallenge}
          disabled={!friend || friend.presenceStatus !== 'online'}
          className="shrink-0 h-[28px]"
          title="نبرد دوستانه سطح ۵"
        >
          <GameIcon name="swords" className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span>چالش</span>
        </GameButton>
      </div>

      {/* لیست پیام‌ها */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2">
        {isLoadingMessages && messages.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-xs text-[#96A0B5]">
            در حال بارگذاری پیام‌ها...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
            <GameIcon name="chat" className="h-7 w-7 text-[#647087]" />
            <p className="text-[11px] text-[#96A0B5]">اولین پیام را ارسال کنید!</p>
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
                  className={`group relative max-w-[82%] rounded-lg px-2.5 py-2 ${
                    isMine
                      ? 'bg-[#1A1D2B] border-r-2 border-r-[#E6A83A] text-[#FFF8E7]'
                      : 'bg-[#121826]/90 text-[#F1EFEA]'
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
                    className={`mt-1 flex items-center gap-1.5 text-[9px] text-[#647087] ${
                      isMine ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <span>{formatTimeFa(msg.createdAt)}</span>
                    {isMine && (
                      <span className={msg.readAt ? 'text-[#38BDF8]' : 'text-[#647087]'}>
                        <GameIcon
                          name={msg.readAt ? 'checks' : 'check'}
                          className={`h-3 w-3 inline ${msg.readAt ? 'text-[#38BDF8]' : 'text-[#647087]'}`}
                        />
                      </span>
                    )}
                    {!isMine && (
                      <button
                        type="button"
                        disabled={reportingMsgId === msg.id}
                        onClick={() => handleReport(msg.id, msg.senderId)}
                        className="opacity-70 hover:opacity-100 text-[#E11D48] cursor-pointer"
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
        <div className="border-t border-[#262F42] bg-[#0D111A] px-2 py-2 grid grid-cols-5 gap-1.5 shrink-0 max-h-32 overflow-y-auto">
          {unlockedStickers.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSendSticker(st.id)}
              className="flex flex-col items-center justify-center border border-[#262F42] bg-[#11151E] hover:border-[#E6A83A] p-1 cursor-pointer transition-colors"
              title={st.labelFa}
            >
              <AnimatedSticker stickerId={st.id} sizeClass="h-8 w-8" hoverOnly />
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="px-2.5 py-1 bg-[#260D15] border-t border-[#E11D48]/45 text-[10px] font-bold text-[#FFE4E6] shrink-0">
          {error}
        </div>
      )}

      {/* نوار ارسال پیام یکپارچه */}
      <div className="shrink-0 bg-[#0D111A] px-2.5 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-[#121826] border border-[#2B354B] focus-within:border-[#E6A83A]/70 px-1.5 py-1 transition-colors">
          <button
            type="button"
            onClick={() => setStickerOpen((v) => !v)}
            className={`inline-flex h-[30px] w-[30px] rounded-md items-center justify-center shrink-0 cursor-pointer transition-colors ${
              stickerOpen
                ? 'bg-[#2A1D0B] text-[#FDE68A]'
                : 'bg-transparent text-[#96A0B5] hover:bg-[#1A2235] hover:text-[#F1EFEA]'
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
            className="flex-1 min-w-0 h-[30px] border-0 bg-transparent px-1.5 text-xs text-[#F1EFEA] placeholder:text-[#647087] focus:outline-none"
          />
          <button
            type="button"
            disabled={sending || !draft.trim()}
            onClick={handleSendText}
            aria-label="ارسال پیام خصوصی"
            className="h-[30px] w-[34px] rounded-md inline-flex items-center justify-center bg-[#A96818] hover:bg-[#C27A1E] text-[#FFF8E7] transition-colors cursor-pointer disabled:bg-[#1E2636] disabled:text-[#647087] disabled:cursor-not-allowed shrink-0"
          >
            <GameIcon name="send" className="h-3.5 w-3.5 text-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
