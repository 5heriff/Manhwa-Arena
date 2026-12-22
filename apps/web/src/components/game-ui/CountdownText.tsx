import { memo, useEffect, useState } from 'react';

export interface CountdownTextProps {
  targetIso?: string | null;
  mode?: 'hms' | 'fa_relative';
  intervalMs?: number;
  className?: string;
  dir?: 'ltr' | 'rtl';
}

function formatHms(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatFaRelative(targetIso: string, nowMs: number): string {
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) {
    return `${days.toLocaleString('fa-IR')} روز و ${hours.toLocaleString('fa-IR')} ساعت`;
  }
  return `${hours.toLocaleString('fa-IR')} ساعت و ${minutes.toLocaleString('fa-IR')} دقیقه`;
}

export const CountdownText = memo(function CountdownText({
  targetIso,
  mode = 'hms',
  intervalMs = 1000,
  className = '',
  dir,
}: CountdownTextProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!targetIso) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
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
