import { useEffect, useState } from 'react';
import { ArenaView } from './components/arena/ArenaView';
import { DevAudioTester } from './components/dev/DevAudioTester';
import { GameFrame } from './components/layout/GameFrame';
import { LobbyShell } from './components/lobby/LobbyShell';
import { LoginView } from './components/lobby/LoginView';
import { useArenaSocket } from './hooks/useSocket';
import { useBattleStore } from './store/battleStore';
import { useGameStore } from './store/gameStore';
import { soundManager } from './utils/soundManager';

export function App() {
  const [showDevAudio, setShowDevAudio] = useState<boolean>(
    () => import.meta.env.DEV && typeof window !== 'undefined' && window.location.pathname === '/dev-audio',
  );
  const initSession = useGameStore((s) => s.initSession);
  const isInitializing = useGameStore((s) => s.isInitializing);
  const profile = useGameStore((s) => s.profile);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const refreshProfile = useGameStore((s) => s.refreshProfile);

  const {
    findMatch,
    cancelFindMatch,
    startBotMatch,
    startPveMatch,
    emitLeaveMatch,
    sendAction,
    endTurn,
    sendEmote,
  } = useArenaSocket();

  const connected = useBattleStore((s) => s.connected);
  const matchId = useBattleStore((s) => s.matchId);
  const matchMode = useBattleStore((s) => s.matchMode);
  const pveStage = useBattleStore((s) => s.pveStage);
  const state = useBattleStore((s) => s.state);
  const leaveMatch = useBattleStore((s) => s.leaveMatch);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  const inBattle = Boolean(profile && matchId && state);
  useEffect(() => {
    if (isInitializing || !profile) return;
    soundManager.playBgm(inBattle ? 'battle' : 'lobby');
  }, [isInitializing, profile, inBattle]);

  const handleBackToLobby = () => {
    const currentMatchId = useBattleStore.getState().matchId;
    if (currentMatchId) {
      emitLeaveMatch(currentMatchId);
    }
    leaveMatch();
    soundManager.playBgm('lobby');
    setActiveTab('battle');
    void refreshProfile();
  };

  const handleRematch = () => {
    if (matchMode === 'practice') {
      startBotMatch();
    } else if (matchMode === 'pve' && pveStage) {
      startPveMatch(pveStage);
    } else {
      const currentMatchId = useBattleStore.getState().matchId;
      if (currentMatchId) {
        emitLeaveMatch(currentMatchId);
      }
      leaveMatch();
      soundManager.playBgm('lobby');
      setActiveTab('battle');
      findMatch();
    }
  };

  return (
    <GameFrame>
      {import.meta.env.DEV && showDevAudio ? (
        <DevAudioTester
          onClose={() => {
            setShowDevAudio(false);
            if (window.location.pathname === '/dev-audio') {
              window.history.replaceState({}, '', '/');
            }
          }}
        />
      ) : isInitializing ? (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 text-neutral-300">
          <div className="h-10 w-10 rounded-full border-4 border-violet-500/30 border-t-amber-400 animate-spin" />
          <span className="text-xs font-bold">در حال بارگذاری مانهوا آرنا...</span>
        </div>
      ) : !profile ? (
        <LoginView />
      ) : matchId && state ? (
        <ArenaView
          onSendAction={sendAction}
          onEndTurn={endTurn}
          onSendEmote={sendEmote}
          onRematch={handleRematch}
          onNextPveStage={(nextStage) => startPveMatch(nextStage)}
          onBackToLobby={handleBackToLobby}
          onUnmountCleanup={(leftMatchId) => {
            emitLeaveMatch(leftMatchId);
          }}
        />
      ) : (
        <LobbyShell
          profile={profile}
          connected={connected}
          onFindMatch={findMatch}
          onCancelFind={cancelFindMatch}
          onStartPractice={() => startBotMatch()}
          onStartPve={(stage) => startPveMatch(stage)}
          onOpenDevAudio={import.meta.env.DEV ? () => setShowDevAudio(true) : undefined}
        />
      )}
    </GameFrame>
  );
}
