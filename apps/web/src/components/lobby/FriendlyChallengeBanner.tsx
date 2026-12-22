import { useEffect, useRef, useState } from 'react';
import { FRIENDLY_DUEL_TOURNAMENT_LEVEL } from '@manhwa-arena/shared';
import { emitFriendChallengeAccept, emitFriendChallengeDecline } from '../../hooks/useSocket';
import { useFriendStore } from '../../store/friendStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { AvatarFrame, GameButton, GameIcon, GamePanel, SmoothImage } from '../game-ui';

function ChallengeTimer({
  challengeId,
  expiresAt,
  timeoutMs,
  onExpire,
}: {
  challengeId: string;
  expiresAt: number;
  timeoutMs: number;
  onExpire: (id: string) => void;
}) {
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, expiresAt - Date.now()));

  useEffect(() => {
    const update = () => {
      const left = Math.max(0, expiresAt - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        onExpire(challengeId);
      }
    };

    update();
    const interval = window.setInterval(update, 200);
    return () => window.clearInterval(interval);
  }, [challengeId, expiresAt, onExpire]);

  const progressPct = Math.max(0, Math.min(100, (remainingMs / timeoutMs) * 100));
  const remainingSec = Math.ceil(remainingMs / 1000);

  return (
    <>
      <div className="flex items-center justify-between gap-2.5">
        <span className="text-[10px] font-bold text-amber-300/90">
          زمان باقی‌مانده برای پاسخ
        </span>
        <div className="flex items-center gap-1 text-xs font-black text-amber-200 game-num shrink-0 bg-black/50 px-2 py-0.5 rounded border border-amber-400/35">
          <GameIcon name="clock" className="h-3.5 w-3.5" />
          <span>{remainingSec.toLocaleString('fa-IR')}</span>
        </div>
      </div>
      <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden border border-amber-500/25">
        <div
          className="h-full bg-gradient-to-l from-amber-300 via-amber-500 to-rose-500 transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </>
  );
}

export function FriendlyChallengeBanner() {
  const challenge = useFriendStore((s) => s.incomingChallenge);
  const clearChallengeById = useFriendStore((s) => s.clearChallengeById);
  const [busy, setBusy] = useState(false);
  const lastAlertedChallengeIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!challenge) {
      setBusy(false);
      lastAlertedChallengeIdRef.current = null;
      return;
    }

    if (lastAlertedChallengeIdRef.current !== challenge.challengeId) {
      lastAlertedChallengeIdRef.current = challenge.challengeId;
      soundManager.playSfx('turn_start');
    }
  }, [challenge]);

  if (!challenge) return null;

  const handleAccept = async () => {
    if (busy) return;
    setBusy(true);
    soundManager.playSfx('ui_click');
    const res = await emitFriendChallengeAccept(challenge.challengeId);
    if (!res.ok) {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    if (busy) return;
    setBusy(true);
    soundManager.playSfx('ui_click');
    await emitFriendChallengeDecline(challenge.challengeId);
    clearChallengeById(challenge.challengeId);
    setBusy(false);
  };

  const challengerHeroId =
    challenge.challenger.avatarHeroId || challenge.challenger.fallbackHeroId || null;

  return (
    <div className="absolute top-[60px] left-1/2 -translate-x-1/2 z-[80] w-[92%] max-w-[440px] pointer-events-auto">
      <GamePanel
        variant="gold"
        chamfer="md"
        className="shadow-2xl"
        contentClassName="p-3 space-y-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AvatarFrame
            frameId={challenge.challenger.avatarFrameId}
            collectorAvatarId={challenge.challenger.collectorAvatarId}
            sizeClass="h-10 w-10"
          >
            {challengerHeroId ? (
              <SmoothImage
                src={getCharacterPortraitUrl(challengerHeroId)}
                alt={challenge.challenger.username}
                className="h-full w-full object-cover object-top"
                fallback={
                  <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                    <GameIcon name="swords" className="h-5 w-5" />
                  </div>
                }
              />
            ) : (
              <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                <GameIcon name="swords" className="h-5 w-5" />
              </div>
            )}
          </AvatarFrame>
          <div className="min-w-0">
            <div className="text-xs font-black text-amber-100 truncate game-title-stroke">
              چالش نبرد دوستانه از {challenge.challenger.username}
            </div>
            <div className="text-[10px] font-bold text-amber-300/90 flex items-center gap-1.5 mt-0.5">
              <span>لول برابر {FRIENDLY_DUEL_TOURNAMENT_LEVEL}</span>
              <span>•</span>
              <span>بدون تغییر کاپ</span>
            </div>
          </div>
        </div>

        <ChallengeTimer
          challengeId={challenge.challengeId}
          expiresAt={challenge.expiresAt}
          timeoutMs={challenge.timeoutMs}
          onExpire={clearChallengeById}
        />

        <div className="flex items-center gap-2">
          <GameButton
            variant="emerald"
            size="sm"
            fullWidth
            disabled={busy}
            onClick={() => void handleAccept()}
          >
            <GameIcon name="swords" className="h-4 w-4" />
            <span>پذیرش نبرد</span>
          </GameButton>
          <GameButton
            variant="crimson"
            size="sm"
            disabled={busy}
            onClick={() => void handleDecline()}
          >
            <GameIcon name="ban" className="h-4 w-4" />
            <span>رد</span>
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}
