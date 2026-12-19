import { useEffect } from 'react';
import { ArenaView } from './components/arena/ArenaView';
import { GameFrame } from './components/layout/GameFrame';
import { LobbyShell } from './components/lobby/LobbyShell';
import { LoginView } from './components/lobby/LoginView';
import { useArenaSocket } from './hooks/useSocket';
import { useBattleStore } from './store/battleStore';
import { useGameStore } from './store/gameStore';

export function App() {
  const initSession = useGameStore((s) => s.initSession);
  const isInitializing = useGameStore((s) => s.isInitializing);
  const profile = useGameStore((s) => s.profile);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const refreshProfile = useGameStore((s) => s.refreshProfile);

  const {
    findMatch,
    cancelFindMatch,
    startBotMatch,
    sendAction,
    endTurn,
    sendEmote,
  } = useArenaSocket();

  const connected = useBattleStore((s) => s.connected);
  const matchId = useBattleStore((s) => s.matchId);
  const matchMode = useBattleStore((s) => s.matchMode);
  const state = useBattleStore((s) => s.state);
  const leaveMatch = useBattleStore((s) => s.leaveMatch);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  const handleBackToLobby = () => {
    leaveMatch();
    setActiveTab('battle');
    void refreshProfile();
  };

  const handleRematch = () => {
    if (matchMode === 'practice') {
      startBotMatch();
    } else {
      leaveMatch();
      setActiveTab('battle');
      findMatch();
    }
  };

  return (
    <GameFrame>
      {isInitializing ? (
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
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <LobbyShell
          profile={profile}
          connected={connected}
          onFindMatch={findMatch}
          onCancelFind={cancelFindMatch}
          onStartPractice={() => startBotMatch()}
        />
      )}
    </GameFrame>
  );
}
