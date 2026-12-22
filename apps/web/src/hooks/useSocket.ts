import { useCallback, useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AdminChatMonitorEventPayload,
  AdminDmMessageNewPayload,
  ClanDonateCardAckData,
  ClanDonationStateDTO,
  ClanMessageDTO,
  ClientToServerEvents,
  CombatActionInput,
  DirectMessageDTO,
  DmReadReceiptPayload,
  DmReportPayload,
  DmSendPayload,
  EmoteId,
  GlobalChatJoinedPayload,
  GlobalChatMessageDTO,
  GlobalChatReportPayload,
  GlobalChatSendPayload,
  ServerToClientEvents,
  SocketAck,
  TeamMemberSelection,
} from '@manhwa-arena/shared';
import { SERVER_URL } from '../lib/api';
import { useAdminStore } from '../store/adminStore';
import { useBattleStore } from '../store/battleStore';
import { useChatDrawerStore } from '../store/chatDrawerStore';
import { useClanStore } from '../store/clanStore';
import { useDmStore } from '../store/dmStore';
import { useFriendStore } from '../store/friendStore';
import { useGameStore } from '../store/gameStore';
import { useRetentionStore } from '../store/retentionStore';
import { useTournamentStore } from '../store/tournamentStore';

const RESYNC_THROTTLE_MS = 5_000;
let lastResyncAt = 0;

function triggerSilentResync(force = false, options?: { skipGlobalJoin?: boolean }) {
  const token = useGameStore.getState().token;
  if (!token) return;
  const now = Date.now();
  if (!force && now - lastResyncAt < RESYNC_THROTTLE_MS) return;
  lastResyncAt = now;

  void useGameStore.getState().refreshProfile();
  void useFriendStore.getState().fetchFriends({ silent: true });
  void useClanStore.getState().fetchMyClan({ silent: true });
  void useRetentionStore.getState().refreshBadges();

  if (!options?.skipGlobalJoin) {
    const drawer = useChatDrawerStore.getState();
    if (drawer.isOpen && drawer.activeTab === 'global' && sharedSocket?.connected) {
      sharedSocket.emit('global_chat:join', (res) => {
        if (res?.ok && res.data) {
          useChatDrawerStore.getState().setGlobalJoined(res.data);
        }
      });
    }
  }
}

let sharedSocket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let lastToken: string | null = null;

function getSocket(token: string | null): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (!sharedSocket) {
    lastToken = token;
    const socketOptions = {
      path: '/socket.io',
      transports: ['polling', 'websocket'] as Array<'websocket' | 'polling'>,
      upgrade: true,
      autoConnect: Boolean(token),
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: token ? { token } : {},
    };
    sharedSocket = SERVER_URL
      ? io(SERVER_URL, socketOptions)
      : io(socketOptions);
  } else if (lastToken !== token) {
    lastToken = token;
    sharedSocket.auth = token ? { token } : {};
    if (token) {
      sharedSocket.disconnect().connect();
    } else {
      sharedSocket.disconnect();
    }
  } else if (token && !sharedSocket.connected && !sharedSocket.active) {
    sharedSocket.connect();
  }
  return sharedSocket;
}

export function useArenaSocket() {
  const token = useGameStore((s) => s.token);
  const setQueueState = useGameStore((s) => s.setQueueState);
  const refreshProfile = useGameStore((s) => s.refreshProfile);

  const setConnected = useBattleStore((s) => s.setConnected);
  const setMatchState = useBattleStore((s) => s.setMatchState);
  const setMatchReward = useBattleStore((s) => s.setMatchReward);
  const enqueueEventBatch = useBattleStore((s) => s.enqueueEventBatch);
  const pushEmote = useBattleStore((s) => s.pushEmote);
  const showError = useBattleStore((s) => s.showError);

  useEffect(() => {
    const socket = getSocket(token);

    let hasConnectedOnce = socket.connected;

    const onConnect = () => {
      setConnected(true);
      if (hasConnectedOnce) {
        triggerSilentResync(true, { skipGlobalJoin: true });
      }
      hasConnectedOnce = true;
      if (useGameStore.getState().token) {
        socket.emit('global_chat:join', (res) => {
          if (res?.ok && res.data) {
            useChatDrawerStore.getState().setGlobalJoined(res.data);
          }
        });
      }
    };
    const onDisconnect = () => {
      setConnected(false);
      setQueueState(false, null);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSilentResync(false);
      }
    };

    const onQueueStatus = (payload: Parameters<ServerToClientEvents['match:queue_status']>[0]) => {
      if (payload.status === 'searching') {
        setQueueState(true, payload.messageFa ?? 'در حال جستجوی حریف...');
      } else {
        setQueueState(false, null);
      }
    };

    const onMatchState = (payload: Parameters<ServerToClientEvents['match:state']>[0]) => {
      setQueueState(false, null);
      setMatchState({
        matchId: payload.matchId,
        yourSide: payload.yourSide,
        state: payload.state,
        turnDeadline: payload.turnDeadline,
        matchMode: payload.matchMode,
        pveStage: payload.pveStage,
        reconnected: payload.reconnected,
        arenaThemeId: payload.arenaThemeId,
        playerName: payload.playerName,
        playerTrophies: payload.playerTrophies,
        playerAvatarHeroId: payload.playerAvatarHeroId,
        playerFrameId: payload.playerFrameId,
        playerCollectorAvatarId: payload.playerCollectorAvatarId,
        playerBannerId: payload.playerBannerId,
        playerTitleId: payload.playerTitleId,
        playerFinisherVfxId: payload.playerFinisherVfxId,
        playerArenaThemeId: payload.playerArenaThemeId,
        opponentName: payload.opponentName,
        opponentTrophies: payload.opponentTrophies,
        opponentAvatarHeroId: payload.opponentAvatarHeroId,
        opponentFrameId: payload.opponentFrameId,
        opponentCollectorAvatarId: payload.opponentCollectorAvatarId,
        opponentBannerId: payload.opponentBannerId,
        opponentTitleId: payload.opponentTitleId,
        opponentFinisherVfxId: payload.opponentFinisherVfxId,
        opponentArenaThemeId: payload.opponentArenaThemeId,
      });
      if (payload.reconnected) {
        useGameStore.getState().showToast('اتصال دوباره برقرار شد!', 'success');
      }
    };

    const onMatchEvents = (payload: Parameters<ServerToClientEvents['match:events']>[0]) => {
      const currentMatchId = useBattleStore.getState().matchId;
      if (!currentMatchId || payload.matchId !== currentMatchId) return;
      enqueueEventBatch({
        events: payload.events,
        nextState: payload.state,
        nextTurnDeadline: payload.turnDeadline,
      });
    };

    const onMatchReward = (payload: Parameters<ServerToClientEvents['match:reward']>[0]) => {
      if (payload.leaverLockoutSec && payload.leaverLockoutSec > 0) {
        useGameStore.getState().setLeaverLockoutUntil(Date.now() + payload.leaverLockoutSec * 1000);
      }
      if (!useBattleStore.getState().matchId) return;
      setMatchReward(payload);
      void refreshProfile();
    };

    const onMatchEmote = (payload: Parameters<ServerToClientEvents['match:emote']>[0]) => {
      pushEmote(payload.side, payload.emoteId);
    };

    const onMatchError = (payload: Parameters<ServerToClientEvents['match:error']>[0]) => {
      if (payload.lockoutUntil && payload.lockoutUntil > Date.now()) {
        useGameStore.getState().setLeaverLockoutUntil(payload.lockoutUntil);
      }
      showError(payload.messageFa ?? payload.code);
      useGameStore.getState().showToast(payload.messageFa ?? payload.code, 'error');
    };

    const onClanMessageNew = (payload: Parameters<ServerToClientEvents['clan:message_new']>[0]) => {
      const clanStore = useClanStore.getState();
      if (!clanStore.clan || clanStore.clan.id !== payload.clanId) {
        void clanStore.fetchMyClan({ silent: true });
      } else {
        clanStore.appendMessage(payload);
      }
      const myUserId = useGameStore.getState().profile?.id;
      if (!myUserId || payload.userId !== myUserId) {
        useChatDrawerStore.getState().incrementClanUnread();
      }
    };

    const onClanPinnedUpdated = (
      payload: Parameters<ServerToClientEvents['clan:pinned_updated']>[0],
    ) => {
      useClanStore.getState().applyPinnedUpdated(payload);
    };

    const onClanChallengeUpdated = (
      payload: Parameters<ServerToClientEvents['clan:challenge_updated']>[0],
    ) => {
      useClanStore.getState().applyChallengeUpdated(payload);
    };

    const onGlobalChatJoined = (
      payload: Parameters<ServerToClientEvents['global_chat:joined']>[0],
    ) => {
      useChatDrawerStore.getState().setGlobalJoined(payload);
    };

    const onGlobalChatMessageNew = (
      payload: Parameters<ServerToClientEvents['global_chat:message_new']>[0],
    ) => {
      useChatDrawerStore.getState().appendGlobalMessage(payload);
    };

    const onGlobalChatMessageDeleted = (
      payload: Parameters<ServerToClientEvents['global_chat:message_deleted']>[0],
    ) => {
      useChatDrawerStore.getState().removeGlobalMessage(payload.messageId);
    };

    const onGlobalChatRoomUpdated = (
      payload: Parameters<ServerToClientEvents['global_chat:room_updated']>[0],
    ) => {
      useChatDrawerStore.getState().updateGlobalRoomInfo(payload.room);
    };

    const onClanMessageDeleted = (
      payload: Parameters<ServerToClientEvents['clan:message_deleted']>[0],
    ) => {
      useClanStore.getState().removeMessage(payload.messageId);
    };

    const onDmMessageNew = (
      payload: Parameters<ServerToClientEvents['dm:message_new']>[0],
    ) => {
      const myUserId = useGameStore.getState().profile?.id;
      if (!myUserId) return;
      const drawer = useChatDrawerStore.getState();
      const dm = useDmStore.getState();
      const otherUserId = payload.senderId === myUserId ? payload.receiverId : payload.senderId;
      const isViewingChat =
        drawer.isOpen && drawer.activeTab === 'friends' && dm.activeFriendId === otherUserId;
      dm.appendMessage(payload, myUserId, isViewingChat);
      if (isViewingChat && payload.senderId !== myUserId) {
        socket.emit('dm:mark_read', { friendUserId: otherUserId });
      }
    };

    const onDmReadReceipt = (
      payload: Parameters<ServerToClientEvents['dm:read_receipt']>[0],
    ) => {
      const myUserId = useGameStore.getState().profile?.id;
      if (!myUserId) return;
      useDmStore.getState().applyReadReceipt(payload, myUserId);
    };

    const onDmTyping = (
      payload: Parameters<ServerToClientEvents['dm:typing']>[0],
    ) => {
      useDmStore.getState().setFriendTyping(payload.fromUserId);
    };

    const onDmError = (
      payload: Parameters<ServerToClientEvents['dm:error']>[0],
    ) => {
      useDmStore.getState().setError(payload.messageFa);
      useGameStore.getState().showToast(payload.messageFa, 'error');
    };

    const onGlobalChatError = (
      payload: Parameters<ServerToClientEvents['global_chat:error']>[0],
    ) => {
      useChatDrawerStore.getState().setGlobalError(payload.messageFa);
      useGameStore.getState().showToast(payload.messageFa, 'error');
    };

    const onClanDonationUpdated = (
      payload: Parameters<ServerToClientEvents['clan:donation_updated']>[0],
    ) => {
      useClanStore.getState().applyDonationUpdated(payload);
      const myUserId = useGameStore.getState().profile?.id;
      if (myUserId && payload.message.userId === myUserId) {
        void useGameStore.getState().refreshProfile();
      }
    };

    const onClanMemberUpdated = (
      payload: Parameters<ServerToClientEvents['clan:member_updated']>[0],
    ) => {
      const myUserId = useGameStore.getState().profile?.id;
      if (payload.reason === 'kick' && payload.userId === myUserId) {
        useClanStore.setState({ clan: null });
        useGameStore.getState().showToast('شما از کلن اخراج شدید.', 'error');
        void useGameStore.getState().refreshProfile();
        return;
      }
      if (useClanStore.getState().clan?.id === payload.clanId) {
        void useClanStore.getState().fetchMyClan();
      }
    };

    const onClanError = (payload: Parameters<ServerToClientEvents['clan:error']>[0]) => {
      useGameStore.getState().showToast(payload.messageFa ?? payload.code, 'error');
    };

    const onClanSync = (payload: Parameters<ServerToClientEvents['clan:sync']>[0]) => {
      if (payload.reason === 'kicked') {
        useClanStore.setState({ clan: null });
        void useGameStore.getState().refreshProfile();
        return;
      }
      if (payload.reason === 'left') {
        useClanStore.setState({ clan: null });
        void useGameStore.getState().refreshProfile();
        return;
      }
      if (payload.reason === 'invite_received') {
        void useClanStore.getState().fetchInvites({ silent: true });
        useGameStore.getState().showToast('دعوت‌نامه جدیدی برای عضویت در کلن دریافت کردید!', 'info');
        return;
      }
      void useClanStore.getState().fetchMyClan({ silent: true });
    };

    const onFriendsSync = (payload: Parameters<ServerToClientEvents['friends:sync']>[0]) => {
      void useFriendStore.getState().fetchFriends({ silent: true });
      const myUsername = useGameStore.getState().profile?.username;
      const isOtherActor = !payload.actorUsername || payload.actorUsername !== myUsername;
      if (isOtherActor && payload.reason === 'request_received') {
        useGameStore
          .getState()
          .showToast(
            payload.actorUsername
              ? `درخواست دوستی جدید از ${payload.actorUsername} دریافت شد.`
              : 'درخواست دوستی جدیدی دریافت شد.',
            'info',
          );
      } else if (isOtherActor && payload.reason === 'request_accepted') {
        useGameStore
          .getState()
          .showToast(
            payload.actorUsername
              ? `${payload.actorUsername} درخواست دوستی شما را پذیرفت!`
              : 'درخواست دوستی شما پذیرفته شد!',
            'success',
          );
      }
    };

    const onFriendPresence = (payload: Parameters<ServerToClientEvents['friend:presence']>[0]) => {
      useFriendStore.getState().updateFriendPresence(payload.userId, payload.status);
      useDmStore.getState().updateFriendPresence(payload.userId, payload.status);
    };

    const onProfileSync = () => {
      void useGameStore.getState().refreshProfile();
    };

    const onQuestsSync = () => {
      void useRetentionStore.getState().refreshBadges();
      if (useRetentionStore.getState().activeModal === 'quests') {
        void useRetentionStore.getState().loadQuests();
      }
    };

    const onFriendChallengeReceived = (
      payload: Parameters<ServerToClientEvents['friend:challenge_received']>[0],
    ) => {
      useFriendStore.getState().setIncomingChallenge(payload);
    };

    const onFriendChallengeSent = (
      payload: Parameters<ServerToClientEvents['friend:challenge_sent']>[0],
    ) => {
      useFriendStore.getState().setOutgoingChallenge(payload);
      useGameStore
        .getState()
        .showToast(`چالش دوستانه برای ${payload.target.username} ارسال شد.`, 'info');
    };

    const onFriendChallengeResolved = (
      payload: Parameters<ServerToClientEvents['friend:challenge_resolved']>[0],
    ) => {
      useFriendStore.getState().clearChallengeById(payload.challengeId);
      if (payload.status !== 'accepted' && payload.messageFa) {
        useGameStore.getState().showToast(payload.messageFa, 'info');
      }
    };

    const onFriendError = (payload: Parameters<ServerToClientEvents['friend:error']>[0]) => {
      useGameStore.getState().showToast(payload.messageFa ?? payload.code, 'error');
    };

    const onTournamentQueueStatus = (
      payload: Parameters<ServerToClientEvents['tournament:queue_status']>[0],
    ) => {
      if (payload.status === 'searching') {
        useTournamentStore
          .getState()
          .setQueueState(true, payload.messageFa ?? 'در حال جستجوی حریف تورنمنت...');
      } else {
        useTournamentStore.getState().setQueueState(false, null);
      }
    };

    const onTournamentError = (
      payload: Parameters<ServerToClientEvents['tournament:error']>[0],
    ) => {
      useTournamentStore.getState().setQueueState(false, null);
      useGameStore.getState().showToast(payload.messageFa ?? payload.code, 'error');
    };

    const onSystemAnnouncement = (
      payload: Parameters<ServerToClientEvents['system:announcement']>[0],
    ) => {
      useAdminStore.getState().setLiveAnnouncement(payload.message);
    };

    const onDmMessageDeleted = (
      payload: Parameters<ServerToClientEvents['dm:message_deleted']>[0],
    ) => {
      useDmStore.getState().removeMessageById(payload.messageId, payload.pairKey);
    };

    const onSystemWarning = (
      payload: Parameters<ServerToClientEvents['system:warning']>[0],
    ) => {
      useAdminStore.getState().setActiveWarning(payload);
    };

    const onSystemMaintenanceCountdown = (
      payload: Parameters<ServerToClientEvents['system:maintenance_countdown']>[0],
    ) => {
      useAdminStore.getState().setMaintenanceCountdown(payload.scheduledAt, payload.messageFa);
      void useAdminStore.getState().fetchPublicStatus();
    };

    const onSystemGiftAvailable = () => {
      void useAdminStore.getState().fetchPendingGifts();
    };

    const onSystemKicked = (
      payload: Parameters<ServerToClientEvents['system:kicked']>[0],
    ) => {
      useGameStore.getState().showToast(payload.messageFa, 'error');
      useGameStore.getState().logout();
    };

    const onConnectError = (err: Error) => {
      if (err.message?.startsWith('USER_BANNED:')) {
        const reason = err.message.slice('USER_BANNED:'.length).trim();
        useGameStore
          .getState()
          .showToast(
            reason ? `حساب کاربری شما مسدود شده است: ${reason}` : 'حساب کاربری شما مسدود شده است.',
            'error',
          );
        useGameStore.getState().logout();
      }
    };

    setConnected(socket.connected);
    if (socket.connected && useGameStore.getState().token) {
      socket.emit('global_chat:join', (res) => {
        if (res?.ok && res.data) {
          useChatDrawerStore.getState().setGlobalJoined(res.data);
        }
      });
    }
    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
    socket.on('disconnect', onDisconnect);
    socket.on('match:queue_status', onQueueStatus);
    socket.on('match:state', onMatchState);
    socket.on('match:events', onMatchEvents);
    socket.on('match:reward', onMatchReward);
    socket.on('match:emote', onMatchEmote);
    socket.on('match:error', onMatchError);
    socket.on('clan:message_new', onClanMessageNew);
    socket.on('clan:donation_updated', onClanDonationUpdated);
    socket.on('clan:pinned_updated', onClanPinnedUpdated);
    socket.on('clan:challenge_updated', onClanChallengeUpdated);
    socket.on('clan:member_updated', onClanMemberUpdated);
    socket.on('clan:sync', onClanSync);
    socket.on('clan:error', onClanError);
    socket.on('global_chat:joined', onGlobalChatJoined);
    socket.on('global_chat:message_new', onGlobalChatMessageNew);
    socket.on('global_chat:message_deleted', onGlobalChatMessageDeleted);
    socket.on('global_chat:room_updated', onGlobalChatRoomUpdated);
    socket.on('global_chat:error', onGlobalChatError);
    socket.on('clan:message_deleted', onClanMessageDeleted);
    socket.on('dm:message_new', onDmMessageNew);
    socket.on('dm:message_deleted', onDmMessageDeleted);
    socket.on('dm:read_receipt', onDmReadReceipt);
    socket.on('dm:typing', onDmTyping);
    socket.on('dm:error', onDmError);
    socket.on('friend:challenge_received', onFriendChallengeReceived);
    socket.on('friend:challenge_sent', onFriendChallengeSent);
    socket.on('friend:challenge_resolved', onFriendChallengeResolved);
    socket.on('friend:presence', onFriendPresence);
    socket.on('friend:error', onFriendError);
    socket.on('friends:sync', onFriendsSync);
    socket.on('profile:sync', onProfileSync);
    socket.on('quests:sync', onQuestsSync);
    socket.on('tournament:queue_status', onTournamentQueueStatus);
    socket.on('tournament:error', onTournamentError);
    socket.on('system:announcement', onSystemAnnouncement);
    socket.on('system:warning', onSystemWarning);
    socket.on('system:maintenance_countdown', onSystemMaintenanceCountdown);
    socket.on('system:gift_available', onSystemGiftAvailable);
    socket.on('system:kicked', onSystemKicked);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
      socket.off('disconnect', onDisconnect);
      socket.off('match:queue_status', onQueueStatus);
      socket.off('match:state', onMatchState);
      socket.off('match:events', onMatchEvents);
      socket.off('match:reward', onMatchReward);
      socket.off('match:emote', onMatchEmote);
      socket.off('match:error', onMatchError);
      socket.off('clan:message_new', onClanMessageNew);
      socket.off('clan:donation_updated', onClanDonationUpdated);
      socket.off('clan:pinned_updated', onClanPinnedUpdated);
      socket.off('clan:challenge_updated', onClanChallengeUpdated);
      socket.off('clan:member_updated', onClanMemberUpdated);
      socket.off('clan:sync', onClanSync);
      socket.off('clan:error', onClanError);
      socket.off('global_chat:joined', onGlobalChatJoined);
      socket.off('global_chat:message_new', onGlobalChatMessageNew);
      socket.off('global_chat:message_deleted', onGlobalChatMessageDeleted);
      socket.off('global_chat:room_updated', onGlobalChatRoomUpdated);
      socket.off('global_chat:error', onGlobalChatError);
      socket.off('clan:message_deleted', onClanMessageDeleted);
      socket.off('dm:message_new', onDmMessageNew);
      socket.off('dm:message_deleted', onDmMessageDeleted);
      socket.off('dm:read_receipt', onDmReadReceipt);
      socket.off('dm:typing', onDmTyping);
      socket.off('dm:error', onDmError);
      socket.off('friend:challenge_received', onFriendChallengeReceived);
      socket.off('friend:challenge_sent', onFriendChallengeSent);
      socket.off('friend:challenge_resolved', onFriendChallengeResolved);
      socket.off('friend:presence', onFriendPresence);
      socket.off('friend:error', onFriendError);
      socket.off('friends:sync', onFriendsSync);
      socket.off('profile:sync', onProfileSync);
      socket.off('quests:sync', onQuestsSync);
      socket.off('tournament:queue_status', onTournamentQueueStatus);
      socket.off('tournament:error', onTournamentError);
      socket.off('system:announcement', onSystemAnnouncement);
      socket.off('system:warning', onSystemWarning);
      socket.off('system:maintenance_countdown', onSystemMaintenanceCountdown);
      socket.off('system:gift_available', onSystemGiftAvailable);
      socket.off('system:kicked', onSystemKicked);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    token,
    setConnected,
    setMatchState,
    setMatchReward,
    enqueueEventBatch,
    pushEmote,
    showError,
    setQueueState,
    refreshProfile,
  ]);

  const findMatch = useCallback(() => {
    const currentToken = useGameStore.getState().token;
    const socket = getSocket(currentToken);
    socket.emit('match:find', {});
  }, []);

  const cancelFindMatch = useCallback(() => {
    const currentToken = useGameStore.getState().token;
    const socket = getSocket(currentToken);
    socket.emit('match:cancel_find');
  }, []);

  const startBotMatch = useCallback(
    (team?: TeamMemberSelection[], botTeam?: TeamMemberSelection[]) => {
      const currentToken = useGameStore.getState().token;
      const socket = getSocket(currentToken);
      socket.emit('match:start_bot', { team, botTeam });
    },
    [],
  );

  const startPveMatch = useCallback(
    (stage: number, team?: TeamMemberSelection[]) => {
      const currentToken = useGameStore.getState().token;
      const socket = getSocket(currentToken);
      socket.emit('match:start_pve', { stage, team });
    },
    [],
  );

  const sendAction = useCallback((action: Omit<CombatActionInput, 'side'>) => {
    const { matchId, setSelectedAction } = useBattleStore.getState();
    if (!matchId) return;
    const socket = getSocket(useGameStore.getState().token);
    setSelectedAction(null);
    socket.emit('match:action', { matchId, action });
  }, []);

  const endTurn = useCallback(() => {
    const { matchId, setSelectedAction } = useBattleStore.getState();
    if (!matchId) return;
    const socket = getSocket(useGameStore.getState().token);
    setSelectedAction(null);
    socket.emit('match:end_turn', { matchId });
  }, []);

  const sendEmote = useCallback((emoteId: EmoteId) => {
    const { matchId, tryConsumeEmoteCooldown } = useBattleStore.getState();
    if (!matchId) return;
    if (!tryConsumeEmoteCooldown()) return;
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('match:emote', { matchId, emoteId });
  }, []);

  const emitLeaveMatch = useCallback((matchId?: string) => {
    const targetMatchId = matchId ?? useBattleStore.getState().matchId ?? undefined;
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('match:leave', targetMatchId ? { matchId: targetMatchId } : {});
  }, []);

  return {
    findMatch,
    cancelFindMatch,
    startBotMatch,
    startPveMatch,
    emitLeaveMatch,
    sendAction,
    endTurn,
    sendEmote,
  };
}

export function emitClanSendMessage(
  content: string,
): Promise<SocketAck<{ message: ClanMessageDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:send_message', { content }, (res) => {
      resolve(res);
    });
  });
}

export function emitClanRequestCard(
  cardId: string,
): Promise<SocketAck<{ message: ClanMessageDTO; donationState: ClanDonationStateDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:request_card', { cardId }, (res) => {
      resolve(res);
    });
  });
}

export function emitClanDonateCard(
  messageId: string,
): Promise<SocketAck<ClanDonateCardAckData>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:donate_card', { messageId }, (res) => {
      resolve(res);
    });
  });
}

export function emitFriendChallengeSend(
  targetUserId: string,
): Promise<SocketAck<{ challengeId: string; expiresAt: number }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('friend:challenge_send', { targetUserId }, (res) => {
      resolve(res);
    });
  });
}

export function emitFriendChallengeAccept(
  challengeId: string,
): Promise<SocketAck<{ matchId: string }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('friend:challenge_accept', { challengeId }, (res) => {
      resolve(res);
    });
  });
}

export function emitFriendChallengeDecline(challengeId: string): Promise<SocketAck> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('friend:challenge_decline', { challengeId }, (res) => {
      resolve(res);
    });
  });
}

export function emitFriendChallengeCancel(challengeId: string): Promise<SocketAck> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('friend:challenge_cancel', { challengeId }, (res) => {
      resolve(res);
    });
  });
}

export function emitTournamentJoinQueue(): Promise<SocketAck<{ queued: boolean }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('tournament:join_queue', (res) => {
      resolve(res);
    });
  });
}

export function emitTournamentLeaveQueue(): Promise<SocketAck> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('tournament:leave_queue', (res) => {
      resolve(res);
    });
  });
}

export function emitClanPinMessage(
  content: string | null,
): Promise<SocketAck<{ pinnedMessage: string | null; pinnedByUsername: string | null }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:pin_message', { content }, (res) => {
      resolve(res);
    });
  });
}

export function emitClanChallengePost(): Promise<SocketAck<{ message: ClanMessageDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:challenge_post', (res) => {
      resolve(res);
    });
  });
}

export function emitClanChallengeAccept(
  messageId: string,
): Promise<SocketAck<{ matchId: string }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:challenge_accept', { messageId }, (res) => {
      resolve(res);
    });
  });
}

export function emitClanChallengeCancel(
  messageId: string,
): Promise<SocketAck<{ message: ClanMessageDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('clan:challenge_cancel', { messageId }, (res) => {
      resolve(res);
    });
  });
}

export function emitGlobalChatJoin(): Promise<SocketAck<GlobalChatJoinedPayload>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    if (!socket.connected) {
      resolve({ ok: false, error: 'اتصال با سرور برقرار نیست. لطفاً چند لحظه صبر کنید.' });
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: 'پاسخی از سرور دریافت نشد.' });
    }, 6000);
    socket.emit('global_chat:join', (res) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(res);
    });
  });
}

export function emitGlobalChatSwitchRoom(
  roomId: string,
): Promise<SocketAck<GlobalChatJoinedPayload>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    if (!socket.connected) {
      resolve({ ok: false, error: 'اتصال با سرور برقرار نیست.' });
      return;
    }
    socket.emit('global_chat:switch_room', { roomId }, (res) => {
      resolve(res);
    });
  });
}

export function emitGlobalChatSend(
  payload: GlobalChatSendPayload,
): Promise<SocketAck<{ message: GlobalChatMessageDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    if (!socket.connected) {
      resolve({ ok: false, error: 'اتصال با سرور برقرار نیست. لطفاً چند لحظه صبر کنید.' });
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: 'ارسال پیام با تاخیر یا خطای اتصال مواجه شد.' });
    }, 6000);
    socket.emit('global_chat:send', payload, (res) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(res);
    });
  });
}

export function emitGlobalChatRecruitClan(): Promise<
  SocketAck<{ message: GlobalChatMessageDTO; lastRecruitAt: string }>
> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('global_chat:recruit_clan', (res) => {
      resolve(res);
    });
  });
}

export function emitGlobalChatReport(
  payload: GlobalChatReportPayload,
): Promise<SocketAck<{ reported: boolean }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('global_chat:report', payload, (res) => {
      resolve(res);
    });
  });
}

export function emitDmSend(
  payload: DmSendPayload,
): Promise<SocketAck<{ message: DirectMessageDTO }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('dm:send', payload, (res) => {
      resolve(res);
    });
  });
}

export function emitDmMarkRead(
  friendUserId: string,
): Promise<SocketAck<DmReadReceiptPayload>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('dm:mark_read', { friendUserId }, (res) => {
      resolve(res);
    });
  });
}

export function emitDmTyping(friendUserId: string): void {
  const socket = getSocket(useGameStore.getState().token);
  socket.emit('dm:typing', { friendUserId });
}

export function emitDmReport(
  payload: DmReportPayload,
): Promise<SocketAck<{ reported: boolean }>> {
  return new Promise((resolve) => {
    const socket = getSocket(useGameStore.getState().token);
    socket.emit('dm:report', payload, (res) => {
      resolve(res);
    });
  });
}

export function emitAdminChatMonitorSubscribe(clanId?: string | null): void {
  const socket = getSocket(useGameStore.getState().token);
  socket.emit('admin:chat_monitor_subscribe', { clanId: clanId ?? null });
}

export function emitAdminChatMonitorUnsubscribe(): void {
  const socket = getSocket(useGameStore.getState().token);
  socket.emit('admin:chat_monitor_unsubscribe');
}

export function subscribeAdminChatMonitorEvents(
  handler: (event: AdminChatMonitorEventPayload) => void,
): () => void {
  const socket = getSocket(useGameStore.getState().token);
  socket.on('admin:chat_monitor_event', handler);
  return () => {
    socket.off('admin:chat_monitor_event', handler);
  };
}

export function subscribeAdminDmMessages(
  handler: (payload: AdminDmMessageNewPayload) => void,
): () => void {
  const socket = getSocket(useGameStore.getState().token);
  socket.on('admin:dm_message_new', handler);
  return () => {
    socket.off('admin:dm_message_new', handler);
  };
}
