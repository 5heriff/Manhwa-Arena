import { memo, useEffect, useRef, useState } from 'react';
import { toFaDigits } from '../../utils/format';

export interface CountdownTextProps {
  targetIso?: string | null;
  mode?: 'hms' | 'fa_relative';
  intervalMs?: number;
  className?: string;
  dir?: 'ltr' | 'rtl';
  onComplete?: () => void;
}

function formatHms(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return toFaDigits(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

function formatFaRelative(targetIso: string, nowMs: number): string {
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) {
    return `${toFaDigits(days.toLocaleString('fa-IR'))} روز و ${toFaDigits(hours.toLocaleString('fa-IR'))} ساعت`;
  }
  return `${toFaDigits(hours.toLocaleString('fa-IR'))} ساعت و ${toFaDigits(minutes.toLocaleString('fa-IR'))} دقیقه`;
}

export const CountdownText = memo(function CountdownText({
  targetIso,
  mode = 'hms',
  intervalMs = 1000,
  className = '',
  dir,
  onComplete,
}: CountdownTextProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!targetIso) return;
    const targetMs = new Date(targetIso).getTime();
    const initialNow = Date.now();
    setNowMs(initialNow);

    if (targetMs <= initialNow) {
      onCompleteRef.current?.();
      return;
    }

    const id = window.setInterval(() => {
      const next = Date.now();
      setNowMs(next);
      if (next >= targetMs) {
        window.clearInterval(id);
        onCompleteRef.current?.();
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [targetIso, intervalMs]);

  if (!targetIso) {
    return <span dir={dir ?? (mode === 'hms' ? 'ltr' : undefined)} className={className}>--:--:--</span>;
  }

  return (
    <span dir={dir ?? (mode === 'hms' ? 'ltr' : undefined)} className={className}>
      {mode === 'fa_relative' ? formatFaRelative(targetIso, nowMs) : formatHms(targetIso, nowMs)}
    </span>
  );
});
