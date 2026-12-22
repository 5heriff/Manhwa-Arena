import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminClanDetailsDTO } from '@manhwa-arena/shared';
import { api } from '../../../lib/api';
import { useGameStore } from '../../../store/gameStore';
import { formatFaNumber } from '../../../utils/format';
import { GameButton, GameIcon } from '../../game-ui';
import { AdminConfirmButton } from './AdminConfirmButton';
import { formatClanRoleFa } from './adminLabels';

interface AdminClansTabProps {
  onOpenClanChat?: (clanId: string) => void;
  refreshKey?: number;
}

export function AdminClansTab({ onOpenClanChat, refreshKey }: AdminClansTabProps = {}) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [clans, setClans] = useState<AdminClanDetailsDTO[]>([]);
  const [selected, setSelected] = useState<AdminClanDetailsDTO | null>(null);
  const [editName, setEditName] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPin, setEditPin] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const selectReqIdRef = useRef(0);

  const loadClans = useCallback(
    async (q = '') => {
      if (!token) return;
      try {
        const res = await api.getAdminClansDetailed(token, q.trim() || undefined);
        setClans(res.clans);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'خطا در دریافت لیست کلن‌ها.', 'error');
      }
    },
    [token, showToast],
  );

  const selectClan = async (clanId: string) => {
    if (!token) return;
    const reqId = ++selectReqIdRef.current;
    setReason('');
    try {
      const res = await api.getAdminClanDetails(token, clanId);
      if (reqId !== selectReqIdRef.current) return;
      setSelected(res.clan);
      setEditName(res.clan.name);
      setEditTag(res.clan.tag);
      setEditDesc(res.clan.description);
      setEditPin(res.clan.pinnedMessage ?? '');
    } catch (err) {
      if (reqId !== selectReqIdRef.current) return;
      showToast(err instanceof Error ? err.message : 'خطا در دریافت جزئیات کلن.', 'error');
    }
  };

  useEffect(() => {
    void loadClans(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadClans, refreshKey]);

  const handleSave = async () => {
    if (!token || !selected) return;
    setBusy(true);
    try {
      const res = await api.updateAdminClan(token, selected.id, {
        name: editName.trim(),
        tag: editTag.trim(),
        description: editDesc,
        pinnedMessage: editPin.trim() ? editPin.trim() : null,
        reason: reason.trim(),
      });
      setSelected(res.clan);
      setReason('');
      void loadClans(query);
      showToast('تغییرات کلن ذخیره شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ویرایش کلن.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTransferLeader = async (newLeaderUserId: string) => {
    if (!token || !selected) return;
    if (reason.trim().length < 2) {
      showToast('برای انتقال رهبری، نوشتن دلیل (حداقل ۲ کاراکتر) الزامی است.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.transferAdminClanLeader(
        token,
        selected.id,
        newLeaderUserId,
        reason.trim(),
      );
      setSelected(res.clan);
      setReason('');
      showToast('رهبری کلن منتقل شد.', 'success');
      void loadClans(query);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در انتقال رهبری.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisband = async () => {
    if (!token || !selected) return;
    if (reason.trim().length < 2) {
      showToast('برای انحلال کلن، نوشتن دلیل (حداقل ۲ کاراکتر) الزامی است.', 'error');
      return;
    }
    setBusy(true);
    try {
      await api.disbandAdminClan(token, selected.id, reason.trim());
      setSelected(null);
      setReason('');
      showToast('کلن با موفقیت منحل شد.', 'success');
      void loadClans(query);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در انحلال کلن.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex gap-2 text-[11px]">
      {/* لیست کلن‌ها */}
      <div className="w-[36%] min-h-0 flex flex-col gap-1.5 border-l border-white/10 pl-2">
        <div className="flex gap-1">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadClans(query);
            }}
            placeholder="نام یا تگ کلن..."
            className="flex-1 min-w-0 bg-[#140e24] border border-white/15 rounded px-2 py-1 text-white"
          />
          <GameButton variant="gold" size="xs" onClick={() => void loadClans(query)}>
            <GameIcon name="search" className="h-3.5 w-3.5" />
          </GameButton>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 pl-0.5">
          {clans.length === 0 ? (
            <div className="text-center text-slate-400 py-6">کلنی یافت نشد.</div>
          ) : (
            clans.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => void selectClan(c.id)}
                className={`text-right rounded p-2 border ${
                  selected?.id === c.id
                    ? 'bg-amber-500/20 border-amber-400/70'
                    : 'bg-[#120d20] border-white/10 hover:bg-white/5'
                }`}
              >
                <div className="flex justify-between font-bold text-slate-100 gap-1">
                  <span className="truncate">
                    {c.name} <span className="text-amber-300">[{c.tag}]</span>
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0 game-num">
                    {formatFaNumber(c.memberCount)}/{formatFaNumber(c.maxMembers)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                  <span className="truncate">رهبر: {c.leaderUsername ?? '-'}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5 shrink-0 game-num">
                    <GameIcon name="trophy" className="h-3 w-3 text-amber-400" />
                    {formatFaNumber(c.totalTrophies)}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* جزئیات و مدیریت کلن */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pl-1">
        {selected ? (
          <>
            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-amber-200 truncate">
                  ویرایش کلن: {selected.name} [{selected.tag}]
                </div>
                {onOpenClanChat && (
                  <GameButton
                    variant="arcane"
                    size="xs"
                    onClick={() => onOpenClanChat(selected.id)}
                  >
                    <GameIcon name="chat" className="h-3.5 w-3.5" />
                    <span>مشاهده چت کلن</span>
                  </GameButton>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="نام کلن"
                  className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <input
                  type="text"
                  value={editTag}
                  onChange={(e) => setEditTag(e.target.value)}
                  placeholder="تگ کلن"
                  className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
              </div>
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="توضیحات کلن"
                className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
              />
              <input
                type="text"
                value={editPin}
                onChange={(e) => setEditPin(e.target.value)}
                placeholder="پیام پین‌شده (خالی = پاک کردن)"
                className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
              />
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="دلیل اقدام مدیریتی (برای انتقال/انحلال الزامی)"
                className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
              />
              <div className="flex flex-wrap gap-1.5">
                <GameButton variant="gold" size="xs" disabled={busy} onClick={() => void handleSave()}>
                  <GameIcon name="check" className="h-3.5 w-3.5" />
                  <span>ذخیره تغییرات</span>
                </GameButton>
                <AdminConfirmButton
                  label="انحلال کامل کلن"
                  confirmLabel="تأیید انحلال"
                  variant="crimson"
                  size="xs"
                  icon="trash"
                  disabled={busy || reason.trim().length < 2}
                  onConfirm={handleDisband}
                />
              </div>
            </div>

            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1">
              <div className="font-bold text-amber-200">
                اعضا ({formatFaNumber(selected.members?.length ?? 0)})
              </div>
              {selected.members?.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-2 bg-black/30 border border-white/10 rounded px-2 py-1 text-[10px]"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <strong className="text-slate-100 truncate">{m.username}</strong>
                    <span className="text-slate-400">— {formatClanRoleFa(m.role)}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300 game-num">
                      <GameIcon name="trophy" className="h-3 w-3" />
                      {formatFaNumber(m.trophies)}
                    </span>
                  </span>
                  {m.role !== 'LEADER' && (
                    <AdminConfirmButton
                      label="انتقال رهبری"
                      confirmLabel="تأیید انتقال"
                      variant="arcane"
                      size="xs"
                      disabled={busy || reason.trim().length < 2}
                      onConfirm={() => handleTransferLeader(m.userId)}
                    />
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            یک کلن را از لیست سمت راست انتخاب کنید.
          </div>
        )}
      </div>
    </div>
  );
}
