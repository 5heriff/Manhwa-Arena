import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TransitionEvent as ReactTransitionEvent,
} from 'react';
import {
  CHAT_STYLE_BY_ID,
  CLAN_MESSAGE_MAX_LEN,
  CLAN_PINNED_MESSAGE_MAX_LEN,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  GLOBAL_CHAT_MESSAGE_MAX_LEN,
  STICKERS,
  STICKER_BY_ID,
  type ClanRole,
  type GlobalChatMessageDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import {
  emitClanChallengeAccept,
  emitClanChallengeCancel,
  emitClanChallengePost,
  emitClanDonateCard,
  emitClanPinMessage,
  emitClanRequestCard,
  emitClanSendMessage,
  emitGlobalChatJoin,
  emitGlobalChatRecruitClan,
  emitGlobalChatReport,
  emitGlobalChatSend,
  emitGlobalChatSwitchRoom,
} from '../../hooks/useSocket';
import { api } from '../../lib/api';
import { useBattleStore } from '../../store/battleStore';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { openClanProfile } from '../../store/clanInspectStore';
import { useClanStore } from '../../store/clanStore';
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
  ClanBadge,
  GameButton,
  GameIcon,
  GamePanel,
  LeagueBadge,
  PlayerTitleBadge,
  SmoothImage,
} from '../game-ui';
import { ClanCardRequestButton } from './ClanCardRequestButton';
import { ClanDonationMessageCard } from './ClanDonationMessageCard';
import { ClanRequestModal } from './ClanRequestModal';
import { DmPanel } from './DmPanel';

const CLAN_STICKER_TOKEN_RE = /^\[\[sticker:([a-z0-9_]+)\]\]$/i;

function renderClanRoleBadge(role?: ClanRole | null) {
  if (!role) return null;
  if (role === 'LEADER') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded border border-amber-400/65 bg-amber-950/90 text-[9px] font-black text-amber-200 leading-none shrink-0">
        <GameIcon name="crown" className="h-2.5 w-2.5 text-amber-300" />
        <span>رهبر</span>
      </span>
    );
  }
  if (role === 'CO_LEADER') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded border border-slate-300/50 bg-gradient-to-l from-violet-950/95 to-slate-800/90 text-[9px] font-black text-violet-100 leading-none shrink-0">
        <GameIcon name="star" className="h-2.5 w-2.5 text-violet-200" />
        <span>معاون</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-[1px] rounded border border-slate-500/35 bg-slate-800/75 text-[9px] font-bold text-slate-300 leading-none shrink-0">
      عضو
    </span>
  );
}

interface ChatDrawerProps {
  profile: UserProfileDTO;
}

const DRAWER_WIDTH = 380;

export function ChatDrawer({ profile }: ChatDrawerProps) {
  const isOpen = useChatDrawerStore((s) => s.isOpen);
  const activeTab = useChatDrawerStore((s) => s.activeTab);
  const currentRoomId = useChatDrawerStore((s) => s.currentRoomId);
  const rooms = useChatDrawerStore((s) => s.rooms);
  const globalMessages = useChatDrawerStore((s) => s.globalMessages);
  const clanUnreadCount = useChatDrawerStore((s) => s.clanUnreadCount);
  const dmUnreadCount = useDmStore((s) => s.totalUnreadCount);
  const globalError = useChatDrawerStore((s) => s.globalError);
  const setOpen = useChatDrawerStore((s) => s.setOpen);
  const setActiveTab = useChatDrawerStore((s) => s.setActiveTab);
  const setGlobalJoined = useChatDrawerStore((s) => s.setGlobalJoined);
  const appendGlobalMessage = useChatDrawerStore((s) => s.appendGlobalMessage);
  const setGlobalError = useChatDrawerStore((s) => s.setGlobalError);
  const muteUserLocally = useChatDrawerStore((s) => s.muteUserLocally);

  const clan = useClanStore((s) => s.clan);
  const donationState = useClanStore((s) => s.donationState);
  const fetchMyClan = useClanStore((s) => s.fetchMyClan);
  const joinClan = useClanStore((s) => s.joinClan);
  const appendClanMessage = useClanStore((s) => s.appendMessage);
  const setDonationState = useClanStore((s) => s.setDonationState);
  const applyDonationUpdated = useClanStore((s) => s.applyDonationUpdated);

  const showToast = useGameStore((s) => s.showToast);
  const token = useGameStore((s) => s.token);
  const setActiveLobbyTab = useGameStore((s) => s.setActiveTab);
  const socketConnected = useBattleStore((s) => s.connected);
  const cosmetics = useShopStore((s) => s.cosmetics);
  const loadShopAll = useShopStore((s) => s.loadAll);

  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<GlobalChatMessageDTO | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [pinEditing, setPinEditing] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // وضعیت کشیدن افقی کشو با Pointer Events
  const [dragOffsetPx, setDragOffsetPx] = useState<number | null>(null);
  const [isBodyMounted, setIsBodyMounted] = useState(isOpen);
  const isDragging = dragOffsetPx !== null;
  const unmountTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startOpen: boolean;
    moved: boolean;
    panelWidth: number;
  } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const totalUnread = Math.min(99, clanUnreadCount + dmUnreadCount);
  const canManageClan = clan?.myRole === 'LEADER' || clan?.myRole === 'CO_LEADER';
  const currentRoom = useMemo(
    () => rooms.find((r) => r.roomId === currentRoomId) ?? null,
    [rooms, currentRoomId],
  );
  const isGlobalRoomLockedForUser = Boolean(
    activeTab === 'global' && currentRoom?.frozen && !profile.isAdmin,
  );

  useEffect(() => {
    if (isOpen && !cosmetics && token) {
      void loadShopAll();
    }
  }, [isOpen, cosmetics, token, loadShopAll]);

  const unlockedStickerIdSet = useMemo(() => {
    const ids = new Set<string>(DEFAULT_EQUIPPED_STICKER_IDS);
    for (const id of profile.equippedStickerIds ?? []) {
      if (STICKER_BY_ID.has(id)) ids.add(id);
    }
    for (const st of cosmetics?.stickers ?? []) {
      if (st.owned && STICKER_BY_ID.has(st.id)) ids.add(st.id);
    }
    return ids;
  }, [profile.equippedStickerIds, cosmetics?.stickers]);

  useEffect(() => {
    if (!isOpen) {
      setStickerOpen(false);
      setSelectedMsg(null);
      setPinEditing(false);
    }
  }, [isOpen]);

  const lastGlobalMessageId =
    globalMessages.length > 0 ? globalMessages[globalMessages.length - 1]?.id ?? null : null;
  const lastClanMessageId =
    clan && clan.messages.length > 0
      ? clan.messages[clan.messages.length - 1]?.id ?? null
      : null;

  useEffect(() => {
    if (!isOpen || !socketConnected) return;
    setGlobalError(null);
    if (activeTab === 'global') {
      void emitGlobalChatJoin().then((res) => {
        if (res.ok && res.data) {
          setGlobalJoined(res.data);
          setGlobalError(null);
        } else if (!res.ok && res.error) {
          setGlobalError(res.error);
        }
      });
    } else if (activeTab === 'clan') {
      void fetchMyClan({ silent: true });
    }
  }, [isOpen, activeTab, socketConnected, setGlobalJoined, setGlobalError, fetchMyClan]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, activeTab, lastGlobalMessageId, lastClanMessageId]);

  useEffect(() => {
    if (isOpen || isDragging) {
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
      setIsBodyMounted(true);
      return;
    }

    unmountTimerRef.current = window.setTimeout(() => {
      unmountTimerRef.current = null;
      setIsBodyMounted(false);
    }, 320);

    return () => {
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
    };
  }, [isOpen, isDragging]);

  const handlePanelTransitionEnd = (e: ReactTransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (!isOpen && !isDragging) {
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
      setIsBodyMounted(false);
    }
  };

  const handleTabPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const panelWidth = panelRef.current?.getBoundingClientRect().width || DRAWER_WIDTH;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startOpen: isOpen,
      moved: false,
      panelWidth,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragOffsetPx(isOpen ? 0 : panelWidth);
  };

  const handleTabPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 6) {
      st.moved = true;
    }
    const base = st.startOpen ? 0 : st.panelWidth;
    const next = Math.max(0, Math.min(st.panelWidth, base + dx));
    setDragOffsetPx(next);
  };

  const handleTabPointerEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const dx = e.clientX - st.startX;
    const base = st.startOpen ? 0 : st.panelWidth;
    const finalOffset = Math.max(0, Math.min(st.panelWidth, base + dx));

    soundManager.playSfx('ui_click');
    if (!st.moved) {
      setOpen(!st.startOpen);
    } else if (finalOffset < st.panelWidth * 0.5) {
      setOpen(true);
    } else {
      setOpen(false);
    }

    dragStateRef.current = null;
    setDragOffsetPx(null);
  };

  const handleSendText = async () => {
    const text = inputText.trim();
    if (!text || sending) return;
    setSending(true);
    setGlobalError(null);
    soundManager.playSfx('ui_click');
    try {
      if (activeTab === 'global') {
        const res = await emitGlobalChatSend({ content: text });
        if (res.ok) {
          if (res.data?.message) {
            appendGlobalMessage(res.data.message, { skipMuteCheck: true });
          }
          setInputText('');
          setGlobalError(null);
        } else {
          setGlobalError(res.error ?? 'ارسال پیام ناموفق بود.');
        }
      } else {
        const res = await emitClanSendMessage(text);
        if (res.ok) {
          if (res.data?.message) {
            appendClanMessage(res.data.message);
          }
          setInputText('');
          setGlobalError(null);
        } else {
          setGlobalError(res.error ?? 'ارسال پیام کلن ناموفق بود.');
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleSendSticker = async (stickerId: string) => {
    if (sending) return;
    setStickerOpen(false);
    setSending(true);
    setGlobalError(null);
    soundManager.playSfx('ui_click');
    try {
      if (activeTab === 'global') {
        const res = await emitGlobalChatSend({ stickerId });
        if (res.ok) {
          if (res.data?.message) {
            appendGlobalMessage(res.data.message, { skipMuteCheck: true });
          }
        } else {
          setGlobalError(res.error ?? 'ارسال استیکر ناموفق بود.');
        }
      } else {
        const def = STICKER_BY_ID.get(stickerId);
        if (def) {
          const res = await emitClanSendMessage(`[[sticker:${def.id}]]`);
          if (res.ok) {
            if (res.data?.message) {
              appendClanMessage(res.data.message);
            }
            setGlobalError(null);
          } else {
            setGlobalError(res.error ?? 'ارسال استیکر کلن ناموفق بود.');
          }
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleSwitchRoom = async (roomId: string) => {
    if (roomId === currentRoomId) return;
    soundManager.playSfx('ui_click');
    const res = await emitGlobalChatSwitchRoom(roomId);
    if (res.ok && res.data) setGlobalJoined(res.data);
  };

  const handleRecruitClan = async () => {
    if (!canManageClan || actionBusy) return;
    setActionBusy(true);
    soundManager.playSfx('ui_click');
    try {
      const res = await emitGlobalChatRecruitClan();
      if (res.ok) {
        if (res.data?.message) {
          appendGlobalMessage(res.data.message, { skipMuteCheck: true });
        }
        showToast('کارت جذب عضو در چت جهانی ارسال شد.', 'success');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSavePin = async () => {
    if (!canManageClan || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await emitClanPinMessage(pinDraft.trim() || null);
      if (res.ok) {
        setPinEditing(false);
        showToast(pinDraft.trim() ? 'پیام سنجاق شد.' : 'پیام سنجاق‌شده حذف شد.', 'success');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleDonate = async (messageId: string) => {
    setActionBusy(true);
    try {
      const res = await emitClanDonateCard(messageId);
      if (res.ok && res.data) {
        setDonationState(res.data.donationState);
        applyDonationUpdated({
          clanId: res.data.message.clanId,
          message: res.data.message,
          donorUserId: profile.id,
          donorDonationsThisWeek:
            (clan?.members.find((m) => m.userId === profile.id)?.donationsThisWeek ?? 0) + 1,
        });
        showToast(`اهدا انجام شد! +${formatFaNumber(res.data.reward.gold)} سکه`, 'success');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleRequestCard = async (cardId: string) => {
    setActionBusy(true);
    try {
      const res = await emitClanRequestCard(cardId);
      if (res.ok && res.data) {
        setDonationState(res.data.donationState);
        setRequestModalOpen(false);
        showToast('درخواست کارت در چت کلن ثبت شد.', 'success');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handlePostChallenge = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    soundManager.playSfx('ui_click');
    try {
      const res = await emitClanChallengePost();
      if (res.ok) showToast('چالش دوستانه لول ۵ در چت کلن ارسال شد.', 'success');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAcceptChallenge = async (messageId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await emitClanChallengeAccept(messageId);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelChallenge = async (messageId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await emitClanChallengeCancel(messageId);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddFriend = async (userId: string) => {
    if (!token) return;
    try {
      await api.sendFriendRequest(token, userId);
      showToast('درخواست دوستی ارسال شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال درخواست دوستی.', 'error');
    }
    setSelectedMsg(null);
  };

  const handleInviteToClan = async (userId: string) => {
    if (!token) return;
    try {
      await api.sendClanInvite(token, userId);
      showToast('دعوت‌نامه کلن ارسال شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال دعوت‌نامه.', 'error');
    }
    setSelectedMsg(null);
  };

  const handleReport = async (msg: GlobalChatMessageDTO) => {
    const res = await emitGlobalChatReport({
      messageId: msg.id,
      reportedUserId: msg.sender.userId,
      reason: 'گزارش از کشوی چت جهانی',
    });
    if (res.ok && res.data?.reported) {
      showToast('گزارش شما ثبت شد.', 'info');
    } else {
      showToast(res.error ?? 'ثبت گزارش ناموفق بود.', 'error');
    }
    setSelectedMsg(null);
  };

  const transformValue = isDragging
    ? `translateX(${dragOffsetPx}px)`
    : isOpen
      ? 'translateX(0)'
      : 'translateX(100%)';

  return (
    <>
      {/* کانتینر واحد کشوی چت + زبانه فیزیکی متصل به لبه چپ (شبیه کلش آف کلنز) */}
      <div
        ref={panelRef}
        onTransitionEnd={handlePanelTransitionEnd}
        className={[
          'absolute top-0 bottom-0 right-0 z-[45] w-[380px] max-w-[90%] flex pointer-events-none',
          isDragging ? '' : 'transition-transform duration-300 ease-out',
        ].join(' ')}
        style={{ transform: transformValue }}
      >
        {/* زبانه پخ‌دار متصل‌شده و جوش‌خورده به لبه چپ پنل چت (بدون شکاف) */}
        <button
          type="button"
          onPointerDown={handleTabPointerDown}
          onPointerMove={handleTabPointerMove}
          onPointerUp={handleTabPointerEnd}
          onPointerCancel={handleTabPointerEnd}
          aria-label={isOpen ? 'بستن چت' : 'باز کردن چت'}
          className="group pointer-events-auto absolute top-1/2 right-full -mr-[2px] -translate-y-1/2 z-20 w-[46px] h-[94px] p-[2px] pr-0 cursor-grab active:cursor-grabbing touch-none focus:outline-none transition-[filter] duration-150 hover:brightness-110 active:brightness-125"
          style={{
            clipPath:
              'polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)',
            background:
              'linear-gradient(180deg, #fde68a 0%, #c8922f 52%, #78480f 100%)',
            filter: 'drop-shadow(-4px 4px 10px rgba(0, 0, 0, 0.55))',
          }}
        >
          <span
            className="relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden text-amber-100"
            style={{
              clipPath:
                'polygon(11px 0, 100% 0, 100% 100%, 11px 100%, 0 calc(100% - 11px), 0 11px)',
              background:
                'linear-gradient(180deg, #281d4a 0%, #16102c 56%, #0c0918 100%)',
            }}
          >
            {/* هایلایت براق متالیک لبه بالا */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[38%]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255, 251, 235, 0.24) 0%, rgba(255, 255, 255, 0) 100%)',
              }}
            />
            <GameIcon
              name="chat"
              className="relative z-10 h-6 w-6 text-amber-200 group-hover:text-white transition-colors"
            />
            <span className="relative z-10 text-amber-200 group-hover:text-white transition-colors">
              <GameIcon name={isOpen ? 'caret_right' : 'caret_left'} className="h-4 w-4" />
            </span>
          </span>
          {!isOpen && totalUnread > 0 && (
            <span className="absolute top-1 left-1 z-30 min-w-[19px] h-[19px] px-1 rounded-full bg-gradient-to-b from-rose-500 to-rose-700 border-2 border-[#090910] text-[10px] font-bold text-white flex items-center justify-center shadow-md num-live">
              {formatFaNumber(totalUnread)}
            </span>
          )}
        </button>

        {/* بدنه اصلی کشوی چت: پس از اتمام انیمیشن بسته شدن در DOM آنمانت می‌شود */}
        {(isBodyMounted || isOpen || isDragging) && (
        <div className="relative z-10 h-full w-full py-1.5 pl-0 pr-1.5 pointer-events-auto">
          <GamePanel
            variant="obsidian"
            className="h-full"
            contentClassName="h-full flex flex-col overflow-hidden"
          >
            {/* هدر و تب‌ها */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-2 border-b border-amber-500/25 bg-[#161028]/90">
              <div className="flex items-center gap-1.5 flex-1">
                <GameButton
                  variant={activeTab === 'global' ? 'gold' : 'stone'}
                  size="xs"
                  className="flex-1 justify-center"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setActiveTab('global');
                    setSelectedMsg(null);
                    setStickerOpen(false);
                    setPinEditing(false);
                  }}
                >
                  <GameIcon name="chat" className="h-3.5 w-3.5" />
                  <span>چت جهانی</span>
                </GameButton>
                <GameButton
                  variant={activeTab === 'clan' ? 'gold' : 'stone'}
                  size="xs"
                  className="flex-1 justify-center"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setActiveTab('clan');
                    setSelectedMsg(null);
                    setStickerOpen(false);
                    setPinEditing(false);
                  }}
                >
                  <GameIcon name="shield" className="h-3.5 w-3.5" />
                  <span>کلن</span>
                  {clanUnreadCount > 0 && (
                    <span className="px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold num-live">
                      {formatFaNumber(clanUnreadCount)}
                    </span>
                  )}
                </GameButton>
                <GameButton
                  variant={activeTab === 'friends' ? 'gold' : 'stone'}
                  size="xs"
                  className="flex-1 justify-center"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setActiveTab('friends');
                    setSelectedMsg(null);
                    setStickerOpen(false);
                    setPinEditing(false);
                  }}
                >
                  <GameIcon name="users" className="h-3.5 w-3.5" />
                  <span>دوستان</span>
                  {dmUnreadCount > 0 && (
                    <span className="px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold num-live">
                      {formatFaNumber(dmUnreadCount)}
                    </span>
                  )}
                </GameButton>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setOpen(false);
                }}
                aria-label="بستن چت"
                className="p-1 rounded hover:bg-white/10 text-amber-200 cursor-pointer"
              >
                <GameIcon name="close" className="h-4 w-4" />
              </button>
            </div>

            {!socketConnected && (
              <div className="shrink-0 flex items-center justify-center gap-1.5 border-b border-amber-400/35 bg-amber-950/75 px-2.5 py-1 text-[10px] font-bold text-amber-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
                <span>در حال اتصال مجدد به سرور چت...</span>
              </div>
            )}

            {/* نوار ابزار تب فعال */}
            {activeTab === 'friends' ? (
              <DmPanel profile={profile} />
            ) : (
            <>
            {activeTab === 'global' ? (
              <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/10 bg-black/35">
                <div className="flex items-center gap-1.5 min-w-0">
                  <select
                    value={currentRoomId ?? ''}
                    onChange={(e) => void handleSwitchRoom(e.target.value)}
                    className="rounded bg-[#130f22] border border-amber-500/35 px-2 py-1 text-[11px] font-semibold text-amber-100 focus:outline-none"
                  >
                    {rooms.length === 0 ? (
                      <option value="">در حال اتصال...</option>
                    ) : (
                      rooms.map((r) => (
                        <option key={r.roomId} value={r.roomId}>
                          {r.labelFa} ({formatFaNumber(r.onlineCount)}/{formatFaNumber(r.capacity)})
                        </option>
                      ))
                    )}
                  </select>
                  {currentRoom?.frozen && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded border border-rose-500/50 bg-rose-950/80 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
                      <GameIcon name="lock" className="h-2.5 w-2.5" />
                      <span>قفل</span>
                    </span>
                  )}
                  {currentRoom && (currentRoom.slowModeSec ?? 0) > 0 && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded border border-amber-500/45 bg-amber-950/70 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 game-num">
                      <GameIcon name="clock" className="h-2.5 w-2.5" />
                      <span>{formatFaNumber(currentRoom.slowModeSec ?? 0)}ث</span>
                    </span>
                  )}
                </div>
                {canManageClan && (
                  <GameButton
                    variant="arcane"
                    size="xs"
                    disabled={actionBusy}
                    onClick={() => void handleRecruitClan()}
                  >
                    <GameIcon name="users" className="h-3 w-3" />
                    <span>کارت جذب کلن</span>
                  </GameButton>
                )}
              </div>
            ) : (
              clan && (
                <div className="shrink-0 px-2.5 py-1.5 border-b border-amber-500/20 bg-amber-950/25">
                  {pinEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={CLAN_PINNED_MESSAGE_MAX_LEN}
                        value={pinDraft}
                        onChange={(e) => setPinDraft(e.target.value)}
                        placeholder="متن پیام سنجاق‌شده..."
                        className="flex-1 rounded bg-black/60 border border-amber-400/40 px-2 py-1 text-[11px] text-amber-50 focus:outline-none"
                      />
                      <GameButton
                        variant="emerald"
                        size="xs"
                        disabled={actionBusy}
                        onClick={() => void handleSavePin()}
                      >
                        <GameIcon name="check" className="h-3 w-3" />
                      </GameButton>
                      <GameButton variant="stone" size="xs" onClick={() => setPinEditing(false)}>
                        <GameIcon name="close" className="h-3 w-3" />
                      </GameButton>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5 text-[10px] text-amber-100">
                        <GameIcon name="sparkle" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate font-semibold">
                          {clan.pinnedMessage
                            ? `${clan.pinnedMessage} (${clan.pinnedByUsername ?? 'رهبر'})`
                            : 'پیام سنجاق‌شده‌ای ثبت نشده است.'}
                        </span>
                      </div>
                      {canManageClan && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinDraft(clan.pinnedMessage ?? '');
                            setPinEditing(true);
                          }}
                          className="shrink-0 text-[10px] font-semibold text-amber-300 hover:text-amber-100 px-1.5 py-0.5 rounded border border-amber-400/30 cursor-pointer"
                        >
                          ویرایش
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            )}

            {/* لیست پیام‌ها */}
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2 relative">
              {activeTab === 'global' ? (
                globalMessages.length === 0 ? (
                  <div className="m-auto text-center text-xs text-neutral-400">
                    هنوز پیامی در این اتاق ارسال نشده است.
                  </div>
                ) : (
                  globalMessages.map((msg) => {
                    const styleDef =
                      CHAT_STYLE_BY_ID.get(msg.sender.chatStyleId || DEFAULT_CHAT_STYLE_ID) ??
                      CHAT_STYLE_BY_ID.get(DEFAULT_CHAT_STYLE_ID);
                    const isMine = msg.sender.userId === profile.id;

                    if (msg.type === 'STAFF' || msg.isStaff) {
                      return (
                        <div
                          key={msg.id}
                          className="rounded-lg border border-amber-400/80 bg-gradient-to-l from-amber-950/95 via-rose-950/90 to-[#1a0d1c] p-2.5"
                        >
                          <div className="flex items-center gap-1.5 mb-1">
                            <GameIcon name="megaphone" className="h-3.5 w-3.5 text-amber-300" />
                            <span className="inline-flex items-center px-1.5 py-[1px] rounded border border-amber-400/70 bg-amber-500/20 text-[9px] font-black text-amber-200 leading-none">
                              مدیریت
                            </span>
                            <span className="text-[11px] font-black text-amber-100">
                              {msg.sender.username}
                            </span>
                          </div>
                          <p className="text-xs font-bold leading-relaxed text-amber-50 break-words whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        </div>
                      );
                    }

                    if (msg.type === 'CLAN_RECRUIT' && msg.recruitClan) {
                      const rc = msg.recruitClan;
                      return (
                        <div
                          key={msg.id}
                          className="rounded-lg border border-amber-400/45 bg-gradient-to-l from-[#241645]/95 to-[#120d22]/95 p-2.5 flex items-center gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              openClanProfile(rc.clanId);
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-right cursor-pointer group"
                          >
                            <ClanBadge
                              badgeId={rc.badgeId}
                              sizeClass="h-10 w-10 shrink-0 transition-transform group-hover:scale-105"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-amber-100 group-hover:text-amber-300 truncate transition-colors">
                                  {rc.name}
                                </span>
                                <span className="text-[9px] latin-code text-amber-300/80">
                                  [{rc.tag}]
                                </span>
                              </div>
                              <div className="text-[10px] text-neutral-300 flex items-center gap-2 mt-0.5 num-live">
                                <span>
                                  اعضا: {formatFaNumber(rc.memberCount)}/{formatFaNumber(rc.maxMembers)}
                                </span>
                                <span>حداقل کاپ: {formatFaNumber(rc.minTrophies)}</span>
                              </div>
                            </div>
                          </button>
                          {!clan && rc.isOpen ? (
                            <GameButton
                              variant="emerald"
                              size="xs"
                              onClick={() => void joinClan(rc.clanId)}
                            >
                              عضویت
                            </GameButton>
                          ) : (
                            <GameButton
                              variant="stone"
                              size="xs"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openClanProfile(rc.clanId);
                              }}
                            >
                              مشاهده
                            </GameButton>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={msg.id} className="relative">
                        <div
                          className="w-full text-right rounded-lg border px-2.5 py-1.5 transition-colors hover:brightness-110"
                          style={{
                            backgroundColor: styleDef?.bubbleBg ?? 'rgba(18,14,34,0.88)',
                            borderColor: styleDef?.bubbleBorder ?? 'rgba(255,255,255,0.12)',
                          }}
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {/* کلیک مستقیم روی آواتار فرستنده -> بازکردن پروفایل */}
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openPlayerProfile(msg.sender.userId);
                              }}
                              className="shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none"
                              aria-label={`مشاهده پروفایل ${msg.sender.username}`}
                            >
                              <AvatarFrame
                                frameId={msg.sender.avatarFrameId}
                                collectorAvatarId={msg.sender.collectorAvatarId}
                                sizeClass="h-7 w-7"
                              >
                                {msg.sender.avatarHeroId || msg.sender.fallbackHeroId ? (
                                  <SmoothImage
                                    src={getCharacterPortraitUrl(
                                      (msg.sender.avatarHeroId || msg.sender.fallbackHeroId)!,
                                    )}
                                    alt={msg.sender.username}
                                    className="h-full w-full object-cover object-top"
                                    fallback={
                                      <div className="h-full w-full bg-[#1a1233] flex items-center justify-center">
                                        <span className="text-[10px] font-black text-amber-200">
                                          {msg.sender.username.slice(0, 1)}
                                        </span>
                                      </div>
                                    }
                                  />
                                ) : (
                                  <div className="h-full w-full bg-[#1a1233] flex items-center justify-center">
                                    <span className="text-[10px] font-black text-amber-200">
                                      {msg.sender.username.slice(0, 1)}
                                    </span>
                                  </div>
                                )}
                              </AvatarFrame>
                            </button>

                            {msg.sender.clanBadgeId && (
                              <ClanBadge badgeId={msg.sender.clanBadgeId} sizeClass="h-4 w-4 shrink-0" />
                            )}
                            {msg.sender.clanTag && (
                              <span className="text-[9px] latin-code font-bold text-amber-300/85">
                                [{msg.sender.clanTag}]
                              </span>
                            )}
                            <LeagueBadge trophies={msg.sender.trophies} compact />
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openPlayerProfile(msg.sender.userId);
                              }}
                              className="text-[11px] font-bold truncate max-w-[130px] cursor-pointer hover:underline focus:outline-none"
                              style={{
                                color: styleDef?.nameColor ?? '#fde68a',
                              }}
                            >
                              {msg.sender.username}
                            </button>
                            <PlayerTitleBadge titleId={msg.sender.titleId} compact />
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (isMine) return;
                              setSelectedMsg((prev) => (prev?.id === msg.id ? null : msg));
                            }}
                            className={[
                              'w-full text-right focus:outline-none',
                              isMine ? 'cursor-default' : 'cursor-pointer',
                            ].join(' ')}
                          >
                            {msg.type === 'STICKER' && msg.stickerId ? (
                              <div className="mt-2 py-1 flex justify-start max-w-full">
                                <AnimatedSticker
                                  stickerId={msg.stickerId}
                                  sizeClass="h-20 w-20"
                                  showCallout
                                  calloutVariant="floating"
                                  layout="inline"
                                  bubbleSide="left"
                                  calloutTone={isMine ? 'amber' : 'neutral'}
                                />
                              </div>
                            ) : (
                              <div className="mt-1 text-[11px] text-slate-100 break-words leading-relaxed">
                                {msg.content}
                              </div>
                            )}
                          </button>
                        </div>

                        {selectedMsg?.id === msg.id && (
                          <div className="mt-1 rounded-lg border border-amber-400/45 bg-[#120d22]/98 p-1.5 flex flex-wrap gap-1 shadow-xl">
                            <GameButton
                              variant="stone"
                              size="xs"
                              onClick={() => {
                                openPlayerProfile(msg.sender.userId);
                                setSelectedMsg(null);
                              }}
                            >
                              مشاهده پروفایل
                            </GameButton>
                            <GameButton
                              variant="arcane"
                              size="xs"
                              onClick={() => void handleAddFriend(msg.sender.userId)}
                            >
                              درخواست دوستی
                            </GameButton>
                            {canManageClan && !msg.sender.clanTag && (
                              <GameButton
                                variant="emerald"
                                size="xs"
                                onClick={() => void handleInviteToClan(msg.sender.userId)}
                              >
                                دعوت به کلن
                              </GameButton>
                            )}
                            <GameButton
                              variant="stone"
                              size="xs"
                              onClick={() => {
                                muteUserLocally(msg.sender.userId, msg.sender.username);
                                showToast(`${msg.sender.username} به‌صورت محلی بی‌صدا شد.`, 'info');
                                setSelectedMsg(null);
                              }}
                            >
                              بی‌صدا
                            </GameButton>
                            <GameButton
                              variant="crimson"
                              size="xs"
                              onClick={() => void handleReport(msg)}
                            >
                              گزارش
                            </GameButton>
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : !clan ? (
                <div className="m-auto text-center flex flex-col items-center gap-2 p-4">
                  <GameIcon name="shield" className="h-8 w-8 opacity-60" />
                  <span className="text-xs text-neutral-300">شما هنوز عضو هیچ کلنی نیستید.</span>
                  <GameButton
                    variant="gold"
                    size="xs"
                    onClick={() => {
                      setOpen(false);
                      setActiveLobbyTab('clan');
                    }}
                  >
                    مشاهده و عضویت در کلن‌ها
                  </GameButton>
                </div>
              ) : (
                clan.messages.map((msg) => {
                  if (msg.type === 'DONATION_REQUEST') {
                    return (
                      <ClanDonationMessageCard
                        key={msg.id}
                        message={msg}
                        profile={profile}
                        donationState={donationState}
                        isBusy={actionBusy}
                        onDonate={(id) => void handleDonate(id)}
                      />
                    );
                  }
                  if (msg.type === 'FRIENDLY_CHALLENGE') {
                    const isMine = msg.userId === profile.id;
                    const status = msg.challengeStatus ?? 'OPEN';
                    return (
                      <div
                        key={msg.id}
                        className="rounded-lg border border-sky-400/45 bg-gradient-to-l from-[#10253f]/95 to-[#120d22]/95 p-2.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200">
                            <GameIcon name="swords" className="h-4 w-4" />
                            <span>چالش دوستانه لول ۵</span>
                          </div>
                          {msg.userId ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openPlayerProfile(msg.userId!);
                              }}
                              className="text-[10px] font-semibold text-amber-200 hover:underline cursor-pointer"
                            >
                              {msg.username ?? 'بازیکن'}
                            </button>
                          ) : (
                            <span className="text-[10px] font-semibold text-amber-200">
                              {msg.username ?? 'بازیکن'}
                            </span>
                          )}
                        </div>
                        {status === 'OPEN' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-neutral-300">منتظر حریف هم‌کلنی...</span>
                            {isMine ? (
                              <GameButton
                                variant="crimson"
                                size="xs"
                                disabled={actionBusy}
                                onClick={() => void handleCancelChallenge(msg.id)}
                              >
                                لغو چالش
                              </GameButton>
                            ) : (
                              <GameButton
                                variant="emerald"
                                size="xs"
                                disabled={actionBusy}
                                onClick={() => void handleAcceptChallenge(msg.id)}
                              >
                                پذیرش نبرد لول ۵
                              </GameButton>
                            )}
                          </div>
                        )}
                        {status === 'IN_PROGRESS' && (
                          <div className="text-[10px] font-semibold text-amber-300">
                            در حال نبرد با {msg.challengeOpponentName ?? 'حریف'}...
                          </div>
                        )}
                        {status === 'COMPLETED' && (
                          <div className="text-[10px] font-bold text-emerald-300">
                            برنده: {msg.challengeWinnerName ?? 'نامشخص'}
                          </div>
                        )}
                        {status === 'CANCELLED' && (
                          <div className="text-[10px] text-neutral-400">این چالش لغو شد.</div>
                        )}
                      </div>
                    );
                  }
                  if (msg.type === 'SYSTEM') {
                    return (
                      <div
                        key={msg.id}
                        className="text-center text-[10px] text-amber-200/80 bg-amber-950/25 border border-amber-500/20 rounded px-2 py-1"
                      >
                        {msg.content}
                      </div>
                    );
                  }
                  const memberInfo = msg.userId
                    ? clan.members.find((m) => m.userId === msg.userId)
                    : undefined;
                  const resolvedFrameId =
                    msg.avatarFrameId ??
                    msg.userFrameId ??
                    memberInfo?.avatarFrameId ??
                    memberInfo?.equippedFrameId ??
                    'frame_default';
                  const resolvedCollectorAvatarId =
                    msg.collectorAvatarId ??
                    msg.userCollectorAvatarId ??
                    memberInfo?.collectorAvatarId ??
                    null;
                  const resolvedHeroId =
                    msg.avatarHeroId ??
                    msg.fallbackHeroId ??
                    memberInfo?.avatarHeroId ??
                    memberInfo?.fallbackHeroId ??
                    null;
                  const resolvedRole: ClanRole | null =
                    msg.senderRole ?? msg.userRole ?? memberInfo?.role ?? null;

                  return (
                    <div
                      key={msg.id}
                      className="rounded-lg border border-white/10 bg-[#151326]/90 px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {msg.userId ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openPlayerProfile(msg.userId!);
                              }}
                              className="shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none"
                              aria-label={`مشاهده پروفایل ${msg.username ?? 'عضو کلن'}`}
                            >
                              <AvatarFrame
                                frameId={resolvedFrameId}
                                collectorAvatarId={resolvedCollectorAvatarId}
                                sizeClass="h-7 w-7"
                              >
                                {resolvedHeroId ? (
                                  <SmoothImage
                                    src={getCharacterPortraitUrl(resolvedHeroId)}
                                    alt={msg.username ?? 'عضو کلن'}
                                    className="h-full w-full object-cover object-top"
                                    fallback={
                                      <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#3b1f6e,_#120c24)] flex items-center justify-center">
                                        <GameIcon name="star" className="h-3.5 w-3.5 text-slate-300" />
                                      </div>
                                    }
                                  />
                                ) : (
                                  <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#3b1f6e,_#120c24)] flex items-center justify-center">
                                    <GameIcon name="star" className="h-3.5 w-3.5 text-slate-300" />
                                  </div>
                                )}
                              </AvatarFrame>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                openPlayerProfile(msg.userId!);
                              }}
                              className="text-[11px] font-bold text-amber-200 hover:text-amber-100 hover:underline truncate max-w-[140px] cursor-pointer focus:outline-none"
                            >
                              {msg.username ?? 'عضو کلن'}
                            </button>
                            {renderClanRoleBadge(resolvedRole)}
                          </>
                        ) : (
                          <span className="text-[11px] font-bold text-amber-200 truncate">
                            {msg.username ?? 'عضو کلن'}
                          </span>
                        )}
                      </div>
                      {(() => {
                        const stickerMatch = CLAN_STICKER_TOKEN_RE.exec(msg.content.trim());
                        const clanStickerId = stickerMatch?.[1];
                        if (clanStickerId && STICKER_BY_ID.has(clanStickerId)) {
                          const isMyClanSticker = msg.userId === profile.id;
                          return (
                            <div className="mt-2 py-1 flex justify-start max-w-full">
                              <AnimatedSticker
                                stickerId={clanStickerId}
                                sizeClass="h-20 w-20"
                                showCallout
                                calloutVariant="floating"
                                layout="inline"
                                bubbleSide="left"
                                calloutTone={isMyClanSticker ? 'amber' : 'neutral'}
                              />
                            </div>
                          );
                        }
                        return (
                          <div className="mt-0.5 text-[11px] text-slate-100 break-words leading-relaxed">
                            {msg.content}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* انتخابگر استیکر (هر ۱۰ استیکر برش‌آزاد) */}
            {stickerOpen && (
              <div className="shrink-0 border-t border-amber-500/30 bg-[#120d22]/98 p-2 grid grid-cols-5 gap-1.5 max-h-[220px] overflow-y-auto game-scroll">
                {STICKERS.map((st) => {
                  const unlocked = unlockedStickerIdSet.has(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={!unlocked}
                      title={unlocked ? `${st.nameFa} — ${st.calloutText}` : `${st.nameFa} (از فروشگاه آزاد کنید)`}
                      onClick={() => void handleSendSticker(st.id)}
                      className={[
                        'relative flex flex-col items-center gap-0.5 rounded-md border p-1 transition-colors',
                        unlocked
                          ? 'border-white/10 bg-black/35 hover:border-amber-400/75 hover:bg-amber-950/20 cursor-pointer active:scale-95'
                          : 'border-white/5 bg-black/25 opacity-45 cursor-not-allowed grayscale-[35%]',
                      ].join(' ')}
                    >
                      <AnimatedSticker
                        stickerId={st.id}
                        sizeClass="h-11 w-11"
                        animateEnter={false}
                        hoverOnly
                      />
                      <span className="text-[8px] font-bold text-amber-100/90 leading-tight truncate w-full text-center">
                        {st.nameFa}
                      </span>
                      {!unlocked && (
                        <span className="absolute top-0.5 left-0.5 rounded-full bg-black/75 p-[2px] text-amber-300">
                          <GameIcon name="lock" className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* نوار اکشن‌های سریع کلن */}
            {activeTab === 'clan' && clan && (
              <div className="shrink-0 flex items-center gap-1.5 px-2.5 pt-2 bg-[#120d22]/90">
                <ClanCardRequestButton
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={actionBusy}
                  onClick={() => setRequestModalOpen(true)}
                />
                <GameButton
                  variant="arcane"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={actionBusy}
                  onClick={() => void handlePostChallenge()}
                >
                  <GameIcon name="swords" className="h-3.5 w-3.5" />
                  <span>چالش کلنی</span>
                </GameButton>
              </div>
            )}

            {/* نوار اعلان خطای خوانا داخل کشوی چت */}
            {globalError && (activeTab === 'global' || clan) && (
              <div className="shrink-0 mx-2.5 mt-2 flex items-center justify-between gap-2 rounded-lg border border-rose-400/55 bg-gradient-to-l from-rose-950/90 to-[#240a16]/95 px-2.5 py-1.5 text-[11px] font-semibold text-rose-100 shadow-md">
                <div className="flex items-center gap-1.5 min-w-0">
                  <GameIcon name="ban" className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                  <span className="whitespace-normal break-words leading-snug">{globalError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalError(null)}
                  className="shrink-0 rounded p-0.5 text-rose-200 hover:bg-white/10 cursor-pointer"
                  aria-label="بستن خطا"
                >
                  <GameIcon name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* نوار ارسال پیام پایین */}
            {(activeTab === 'global' || clan) && (
              <div className="shrink-0 flex items-center gap-1.5 p-2.5 border-t border-amber-500/25 bg-[#120d22]/95">
                <button
                  type="button"
                  disabled={isGlobalRoomLockedForUser}
                  onClick={() => setStickerOpen((o) => !o)}
                  className={[
                    'p-1.5 rounded border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                    stickerOpen
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-black/40 text-amber-100 hover:border-amber-400/50',
                  ].join(' ')}
                  aria-label="استیکرهای مانهوایی"
                >
                  <GameIcon name="emote_badge" className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  disabled={isGlobalRoomLockedForUser}
                  maxLength={activeTab === 'global' ? GLOBAL_CHAT_MESSAGE_MAX_LEN : CLAN_MESSAGE_MAX_LEN}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isGlobalRoomLockedForUser) void handleSendText();
                  }}
                  placeholder={
                    isGlobalRoomLockedForUser
                      ? 'این اتاق توسط مدیریت قفل شده است...'
                      : activeTab === 'global'
                        ? 'پیام در چت جهانی...'
                        : 'پیام در چت کلن...'
                  }
                  className="flex-1 min-w-0 rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-xs text-amber-50 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400 disabled:opacity-55"
                />
                <GameButton
                  variant="gold"
                  size="xs"
                  disabled={sending || isGlobalRoomLockedForUser || inputText.trim().length === 0}
                  onClick={() => void handleSendText()}
                >
                  <GameIcon name="send" className="h-3.5 w-3.5" />
                </GameButton>
              </div>
            )}
            </>
            )}
          </GamePanel>
        </div>
        )}
      </div>

      {requestModalOpen && (
        <ClanRequestModal
          profile={profile}
          isBusy={actionBusy}
          onClose={() => setRequestModalOpen(false)}
          onSelect={(cardId: string) => void handleRequestCard(cardId)}
        />
      )}
    </>
  );
}
