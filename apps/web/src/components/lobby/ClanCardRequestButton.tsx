import { useEffect, useState } from 'react';
import { useClanStore } from '../../store/clanStore';
import { toFaDigits } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { GameButton, GameIcon } from '../game-ui';

interface ClanCardRequestButtonProps {
  onClick: () => void;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

function formatCountdownFa(remainingSec: number): string {
  const safe = Math.max(0, Math.ceil(remainingSec));
  if (safe <= 0) return '';
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return toFaDigits(
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
  );
}

export function ClanCardRequestButton({
  onClick,
  disabled = false,
  size = 'xs',
  className = '',
}: ClanCardRequestButtonProps) {
  const nextCardRequestAt = useClanStore((s) => s.donationState?.nextCardRequestAt ?? null);
  const requestCooldownRemainingSec = useClanStore(
    (s) => s.donationState?.requestCooldownRemainingSec ?? 0,
  );

  const [targetMs, setTargetMs] = useState<number | null>(() => {
    if (nextCardRequestAt) {
      const parsed = new Date(nextCardRequestAt).getTime();
      if (Number.isFinite(parsed) && parsed > Date.now()) return parsed;
    }
    if (requestCooldownRemainingSec > 0) {
      return Date.now() + requestCooldownRemainingSec * 1000;
    }
    return null;
  });

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const now = Date.now();
    if (nextCardRequestAt) {
      const parsed = new Date(nextCardRequestAt).getTime();
      if (Number.isFinite(parsed) && parsed > now) {
        setTargetMs(parsed);
        setNowMs(now);
        return;
      }
    }
    if (requestCooldownRemainingSec > 0) {
      setTargetMs(now + requestCooldownRemainingSec * 1000);
      setNowMs(now);
      return;
    }
    setTargetMs(null);
    setNowMs(now);
  }, [nextCardRequestAt, requestCooldownRemainingSec]);

  useEffect(() => {
    if (!targetMs) return;
    if (targetMs <= Date.now()) {
      setTargetMs(null);
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (targetMs <= now) {
        setTargetMs(null);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  const remainingSec = targetMs ? Math.max(0, Math.ceil((targetMs - nowMs) / 1000)) : 0;
  const countdown = formatCountdownFa(remainingSec);
  const onCooldown = remainingSec > 0;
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
          <GameIcon name="hourglass" className="h-3.5 w-3.5 text-[#E6A83A]" />
          <span dir="ltr" className="tabular-nums font-bold text-[10.5px] text-[#F1EFEA]">
            {countdown}
          </span>
        </>
      ) : (
        <>
          <GameIcon name="card" className="h-3.5 w-3.5 text-[#FDE68A]" />
          <span>درخواست کارت</span>
        </>
      )}
    </GameButton>
  );
}
