import { useCallback, useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  CombatActionInput,
  EmoteId,
  ServerToClientEvents,
  TeamMemberSelection,
} from '@manhwa-arena/shared';
import { SERVER_URL } from '../lib/api';
import { useBattleStore } from '../store/battleStore';
import { useGameStore } from '../store/gameStore';

let sharedSocket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let lastToken: string | null = null;

function getSocket(token: string | null): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (!sharedSocket) {
    lastToken = token;
    sharedSocket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: token ? { token } : {},
    });
  } else if (lastToken !== token) {
    lastToken = token;
    sharedSocket.auth = token ? { token } : {};
    sharedSocket.disconnect().connect();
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

    const onConnect = () => setConnected(true);
    const onDisconnect = () => {
      setConnected(false);
      setQueueState(false, null);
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
        playerName: payload.playerName,
        playerTrophies: payload.playerTrophies,
        opponentName: payload.opponentName,
        opponentTrophies: payload.opponentTrophies,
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
      if (!useBattleStore.getState().matchId) return;
      setMatchReward(payload);
      void refreshProfile();
    };

    const onMatchEmote = (payload: Parameters<ServerToClientEvents['match:emote']>[0]) => {
      pushEmote(payload.side, payload.emoteId);
    };

    const onMatchError = (payload: Parameters<ServerToClientEvents['match:error']>[0]) => {
      showError(payload.messageFa ?? payload.code);
      useGameStore.getState().showToast(payload.messageFa ?? payload.code, 'error');
    };

    setConnected(socket.connected);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('match:queue_status', onQueueStatus);
    socket.on('match:state', onMatchState);
    socket.on('match:events', onMatchEvents);
    socket.on('match:reward', onMatchReward);
    socket.on('match:emote', onMatchEmote);
    socket.on('match:error', onMatchError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('match:queue_status', onQueueStatus);
      socket.off('match:state', onMatchState);
      socket.off('match:events', onMatchEvents);
      socket.off('match:reward', onMatchReward);
      socket.off('match:emote', onMatchEmote);
      socket.off('match:error', onMatchError);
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
