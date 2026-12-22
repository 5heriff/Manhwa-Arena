import { useEffect, useState } from 'react';
import { useClanStore } from '../../store/clanStore';
import { soundManager } from '../../utils/soundManager';
import { GameButton, GameIcon } from '../game-ui';

interface ClanCardRequestButtonProps {
  onClick: () => void;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

function formatCountdown(targetIso: string | null, nowMs: number): string {
  if (!targetIso) return '';
  const diffSec = Math.max(0, Math.ceil((new Date(targetIso).getTime() - nowMs) / 1000));
  if (diffSec <= 0) return '';
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ClanCardRequestButton({
  onClick,
  disabled = false,
  size = 'xs',
  className = '',
}: ClanCardRequestButtonProps) {
  const nextCardRequestAt = useClanStore((s) => s.donationState?.nextCardRequestAt ?? null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!nextCardRequestAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [nextCardRequestAt]);

  const countdown = formatCountdown(nextCardRequestAt, nowMs);
  const onCooldown = countdown.length > 0;
  const isDisabled = disabled || onCooldown;

  return (
    <GameButton
      type="button"
      variant={onCooldown ? 'stone' : 'gold'}
      size={size}
      disabled={isDisabled}
      className={className}
      onClick={() => {
        if (isDisabled) return;
        soundManager.playSfx('ui_click');
        onClick();
      }}
      title={onCooldown ? `زمان باقی‌مانده تا درخواست بعدی: ${countdown}` : 'درخواست کارت از کلن'}
    >
      {onCooldown ? (
        <>
          <GameIcon name="hourglass" className="h-3.5 w-3.5" />
          <span dir="ltr" className="tabular-nums font-mono text-[10.5px]">
            {countdown}
          </span>
        </>
      ) : (
        <>
          <GameIcon name="card" className="h-3.5 w-3.5" />
          <span>درخواست کارت</span>
        </>
      )}
    </GameButton>
  );
}
