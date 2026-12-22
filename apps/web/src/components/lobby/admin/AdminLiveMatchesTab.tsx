import { useCallback, useEffect, useState } from 'react';
import type { AdminAntiAbuseRadarDTO, AdminLiveMatchDTO } from '@manhwa-arena/shared';
import { api } from '../../../lib/api';
import { useGameStore } from '../../../store/gameStore';
import { formatFaNumber } from '../../../utils/format';
import { GameButton, GameIcon } from '../../game-ui';
import { AdminConfirmButton } from './AdminConfirmButton';
import { formatAdminTimeFa, formatMatchModeFa } from './adminLabels';

export function AdminLiveMatchesTab({ refreshKey }: { refreshKey?: number } = {}) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);

  const [matches, setMatches] = useState<AdminLiveMatchDTO[]>([]);
  const [radar, setRadar] = useState<AdminAntiAbuseRadarDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [mRes, rRes] = await Promise.all([
        api.getAdminLiveMatches(token),
        api.getAdminAntiAbuseRadar(token),
      ]);
      setMatches(mRes.matches);
      setRadar(rRes.radar);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت وضعیت نبردها.', 'error');
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshKey]);

  const handleForceEnd = async (matchId: string) => {
    if (!token || busy) return;
    setBusy(true);
    try {
      await api.forceEndAdminMatch(token, matchId, 'توقف اضطراری نبرد توسط مدیریت');
      setMatches((prev) => prev.filter((m) => m.matchId !== matchId));
      showToast('نبرد با موفقیت متوقف شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در پایان اضطراری نبرد.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pl-1 text-[11px]">
      {/* نبردهای فعال */}
      <div className="bg-[#120d20] border border-white/10 rounded p-2.5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-black text-amber-200 flex items-center gap-1.5">
            <GameIcon name="swords" className="h-4 w-4" />
            <span>نبردهای زنده ({formatFaNumber(matches.length)})</span>
          </h3>
          <GameButton variant="arcane" size="xs" onClick={() => void loadAll()}>
            <GameIcon name="sparkle" className="h-3.5 w-3.5" />
            <span>بروزرسانی</span>
          </GameButton>
        </div>
        {matches.length === 0 ? (
          <div className="text-slate-400 py-3 text-center">
            در حال حاضر نبرد زنده‌ای در اجرا نیست.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {matches.map((m) => (
              <div
                key={m.matchId}
                className="flex items-center justify-between gap-2 bg-black/35 border border-white/10 rounded px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-100 truncate">
                    {m.p1.username} در برابر {m.p2.username} {m.p2.isBot ? '(ربات)' : ''}
                  </div>
                  <div className="text-[10px] text-slate-400 game-num">
                    حالت: {formatMatchModeFa(m.mode)} • راند {formatFaNumber(m.turn)} • مدت:{' '}
                    {formatFaNumber(m.elapsedSec)} ثانیه
                  </div>
                </div>
                <AdminConfirmButton
                  label="پایان اضطراری"
                  confirmLabel="تأیید توقف"
                  variant="crimson"
                  size="xs"
                  icon="ban"
                  disabled={busy}
                  onConfirm={() => handleForceEnd(m.matchId)}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* رادار ضد-تقلب */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <div className="bg-[#120d20] border border-white/10 rounded p-2.5">
          <div className="font-bold text-rose-300 mb-1.5">
            استرایک‌های لفت ({formatFaNumber(radar?.leaverOffenders.length ?? 0)})
          </div>
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
            {radar?.leaverOffenders.length ? (
              radar.leaverOffenders.map((o) => (
                <div
                  key={o.userId}
                  className="bg-black/30 rounded px-2 py-1 text-[10px] flex justify-between gap-2"
                >
                  <span className="truncate">{o.username}</span>
                  <span className="text-rose-300 shrink-0 game-num">
                    {formatFaNumber(o.strikeCount)} استرایک{' '}
                    {o.locked ? `(${formatFaNumber(o.remainingSec)}ث)` : ''}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[10px] text-slate-500">موردی ثبت نشده است.</div>
            )}
          </div>
        </div>

        <div className="bg-[#120d20] border border-white/10 rounded p-2.5">
          <div className="font-bold text-amber-300 mb-1.5">
            تسلیم‌های آنی ۲۴ ساعت اخیر ({formatFaNumber(radar?.earlySurrenders.length ?? 0)})
          </div>
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
            {radar?.earlySurrenders.length ? (
              radar.earlySurrenders.map((s) => (
                <div
                  key={s.userId}
                  className="bg-black/30 rounded px-2 py-1 text-[10px] flex justify-between gap-2"
                >
                  <span className="truncate">{s.username}</span>
                  <span className="text-amber-300 shrink-0 game-num">
                    {formatFaNumber(s.count)} بار
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[10px] text-slate-500">موردی ثبت نشده است.</div>
            )}
          </div>
        </div>

        <div className="bg-[#120d20] border border-white/10 rounded p-2.5">
          <div className="font-bold text-cyan-300 mb-1.5">
            تخطی‌های Rate Limit ({formatFaNumber(radar?.rateLimitViolations.length ?? 0)})
          </div>
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
            {radar?.rateLimitViolations.length ? (
              radar.rateLimitViolations.map((v, idx) => (
                <div key={`${v.socketId}-${idx}`} className="bg-black/30 rounded px-2 py-1 text-[10px]">
                  <div className="font-bold text-slate-200 truncate">
                    {v.username ?? v.socketId.slice(0, 8)} • {v.eventName}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-400">
                    <span className="truncate">{v.errorCode}</span>
                    {v.timestamp && (
                      <span className="shrink-0 game-num">
                        {formatAdminTimeFa(v.timestamp, true)}
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-[10px] text-slate-500">موردی ثبت نشده است.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
