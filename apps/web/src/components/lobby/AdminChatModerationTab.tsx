import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdminChatMonitorEventPayload,
  AdminClanSummaryDTO,
  AdminReportResolutionAction,
  AutoModLogDTO,
  ChatReportDTO,
  ClanMessageDTO,
  GlobalChatMessageDTO,
  GlobalChatRoomInfoDTO,
} from '@manhwa-arena/shared';
import {
  emitAdminChatMonitorSubscribe,
  emitAdminChatMonitorUnsubscribe,
  subscribeAdminChatMonitorEvents,
} from '../../hooks/useSocket';
import { api } from '../../lib/api';
import { useAdminStore } from '../../store/adminStore';
import { useGameStore } from '../../store/gameStore';
import { formatFaNumber } from '../../utils/format';
import { GameButton, GameIcon } from '../game-ui';
import { AdminConfirmButton } from './admin/AdminConfirmButton';
import { AdminDmMonitorSection } from './admin/AdminDmMonitorSection';
import {
  ADMIN_CHANNEL_LABELS_FA,
  formatAdminTimeFa,
  formatClanMessageTypeFa,
  formatReportActionFa,
  formatReportStatusFa,
  formatStickerTokensFa,
} from './admin/adminLabels';

type SubTab = 'global' | 'clans' | 'dm' | 'reports' | 'automod' | 'words';

export function AdminChatModerationTab({
  initialDmUserId,
  initialClanId,
  refreshKey,
}: {
  initialDmUserId?: string | null;
  initialClanId?: string | null;
  refreshKey?: number;
} = {}) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);
  const setUserChatMute = useAdminStore((s) => s.setUserChatMute);
  const setUserShadowMute = useAdminStore((s) => s.setUserShadowMute);
  const setUserBan = useAdminStore((s) => s.setUserBan);
  const storeBusy = useAdminStore((s) => s.isBusy);

  const [subTab, setSubTab] = useState<SubTab>(
    initialDmUserId ? 'dm' : initialClanId ? 'clans' : 'global',
  );
  const [busy, setBusy] = useState(false);
  const isActionBusy = busy || storeBusy;

  useEffect(() => {
    if (initialDmUserId) setSubTab('dm');
  }, [initialDmUserId]);

  useEffect(() => {
    if (initialClanId) {
      setSubTab('clans');
      setSelectedClanId(initialClanId);
      void loadClanMessages(initialClanId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialClanId]);

  // Global Chat
  const [rooms, setRooms] = useState<GlobalChatRoomInfoDTO[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('global:1');
  const [globalMessages, setGlobalMessages] = useState<GlobalChatMessageDTO[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');
  const [staffDraft, setStaffDraft] = useState('');

  // Clans
  const [clanQuery, setClanQuery] = useState('');
  const [clans, setClans] = useState<AdminClanSummaryDTO[]>([]);
  const [selectedClanId, setSelectedClanId] = useState<string | null>(null);
  const [clanMessages, setClanMessages] = useState<ClanMessageDTO[]>([]);

  // Reports
  const [reportFilter, setReportFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [reports, setReports] = useState<ChatReportDTO[]>([]);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  // AutoMod
  const [autoModLogs, setAutoModLogs] = useState<AutoModLogDTO[]>([]);

  // Filter Words
  const [blockedWords, setBlockedWords] = useState<string[]>([]);
  const [allowedWords, setAllowedWords] = useState<string[]>([]);
  const [newBlockedWord, setNewBlockedWord] = useState('');
  const [newAllowedWord, setNewAllowedWord] = useState('');

  const globalReqIdRef = useRef(0);
  const clanReqIdRef = useRef(0);

  const loadGlobalChat = async (roomId = selectedRoomId) => {
    if (!token) return;
    const reqId = ++globalReqIdRef.current;
    try {
      const res = await api.getAdminGlobalChat(token, roomId);
      if (reqId !== globalReqIdRef.current) return;
      setRooms(res.rooms);
      setGlobalMessages(res.messages);
    } catch (err) {
      if (reqId !== globalReqIdRef.current) return;
      showToast(err instanceof Error ? err.message : 'خطا در دریافت چت جهانی.', 'error');
    }
  };

  const loadClans = async (q = clanQuery) => {
    if (!token) return;
    try {
      const res = await api.getAdminChatClans(token, q);
      setClans(res.clans);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت لیست کلن‌ها.', 'error');
    }
  };

  const loadClanMessages = async (clanId: string) => {
    if (!token) return;
    const reqId = ++clanReqIdRef.current;
    try {
      const res = await api.getAdminClanMessages(token, clanId);
      if (reqId !== clanReqIdRef.current) return;
      setClanMessages(res.messages);
    } catch (err) {
      if (reqId !== clanReqIdRef.current) return;
      showToast(err instanceof Error ? err.message : 'خطا در دریافت پیام‌های کلن.', 'error');
    }
  };

  const loadReports = async (filter = reportFilter) => {
    if (!token) return;
    try {
      const res = await api.getAdminChatReports(token, filter);
      setReports(res.reports);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت گزارش‌ها.', 'error');
    }
  };

  const loadAutoModLogs = async () => {
    if (!token) return;
    try {
      const res = await api.getAdminAutoModLogs(token);
      setAutoModLogs(res.logs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت لاگ Auto-Mod.', 'error');
    }
  };

  const loadFilterWords = async () => {
    if (!token) return;
    try {
      const res = await api.getAdminFilterWords(token);
      setBlockedWords(res.customBlockedWords);
      setAllowedWords(res.customAllowedWords);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت لیست کلمات.', 'error');
    }
  };

  const selectedRoomIdRef = useRef(selectedRoomId);
  selectedRoomIdRef.current = selectedRoomId;
  const selectedClanIdRef = useRef<string | null>(selectedClanId);
  selectedClanIdRef.current = selectedClanId;

  // Subscribe to live admin chat monitor room ONCE while this tab is mounted
  useEffect(() => {
    emitAdminChatMonitorSubscribe(selectedClanIdRef.current);
    const unsub = subscribeAdminChatMonitorEvents((ev: AdminChatMonitorEventPayload) => {
      if (ev.kind === 'global_message') {
        setGlobalMessages((prev) => {
          if (ev.message.roomId !== selectedRoomIdRef.current) return prev;
          if (prev.some((m) => m.id === ev.message.id)) return prev;
          return [...prev, ev.message].slice(-200);
        });
      } else if (ev.kind === 'global_deleted') {
        setGlobalMessages((prev) => prev.filter((m) => m.id !== ev.messageId));
      } else if (ev.kind === 'global_room_updated') {
        setRooms((prev) =>
          prev.map((r) => (r.roomId === ev.room.roomId ? { ...r, ...ev.room } : r)),
        );
      } else if (ev.kind === 'clan_message') {
        if (ev.clanId === selectedClanIdRef.current) {
          const msg = ev.message as unknown as ClanMessageDTO;
          setClanMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-200),
          );
        }
      } else if (ev.kind === 'clan_deleted') {
        setClanMessages((prev) => prev.filter((m) => m.id !== ev.messageId));
      } else if (ev.kind === 'report_new') {
        setReports((prev) => [ev.report, ...prev]);
      } else if (ev.kind === 'automod_log') {
        setAutoModLogs((prev) => [ev.log, ...prev].slice(0, 200));
      }
    });
    return () => {
      unsub();
      emitAdminChatMonitorUnsubscribe();
    };
  }, []);

  // Load initial data on sub-tab change or header refresh
  useEffect(() => {
    if (subTab === 'global') void loadGlobalChat(selectedRoomId);
    else if (subTab === 'clans') {
      void loadClans(clanQuery);
      if (selectedClanId) void loadClanMessages(selectedClanId);
    } else if (subTab === 'reports') void loadReports(reportFilter);
    else if (subTab === 'automod') void loadAutoModLogs();
    else if (subTab === 'words') void loadFilterWords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, refreshKey]);

  // Also keep pending report count badge fresh on mount
  useEffect(() => {
    void loadReports('PENDING');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentRoom = useMemo(
    () => rooms.find((r) => r.roomId === selectedRoomId),
    [rooms, selectedRoomId],
  );

  const filteredGlobalMessages = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return globalMessages;
    return globalMessages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.sender.username.toLowerCase().includes(q) ||
        m.sender.playerTag.toLowerCase().includes(q),
    );
  }, [globalMessages, globalSearch]);

  const pendingReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'PENDING').length,
    [reports],
  );

  const handleToggleFreeze = async () => {
    if (!token || !currentRoom || isActionBusy) return;
    setBusy(true);
    try {
      const res = await api.updateAdminGlobalRoomSettings(token, selectedRoomId, {
        frozen: !currentRoom.frozen,
      });
      setRooms(res.rooms);
      showToast(
        !currentRoom.frozen ? 'اتاق جهانی قفل شد.' : 'قفل اتاق جهانی برداشته شد.',
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت اتاق.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSlowModeChange = async (seconds: number) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      const res = await api.updateAdminGlobalRoomSettings(token, selectedRoomId, {
        slowModeSec: seconds,
      });
      setRooms(res.rooms);
      showToast(
        seconds === 0 ? 'حالت آهسته روی پیش‌فرض (۳ ثانیه) قرار گرفت.' : `حالت آهسته روی ${formatFaNumber(seconds)} ثانیه تنظیم شد.`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تنظیم حالت آهسته.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendStaffMessage = async () => {
    if (!token || isActionBusy || !staffDraft.trim()) return;
    setBusy(true);
    try {
      const res = await api.sendAdminStaffMessage(token, selectedRoomId, staffDraft.trim());
      setStaffDraft('');
      setGlobalMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message].slice(-200),
      );
      showToast('پیام رسمی مدیریت ارسال شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال پیام مدیریت.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGlobalMessage = async (messageId: string) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      await api.deleteAdminGlobalMessage(token, selectedRoomId, messageId);
      setGlobalMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('پیام به صورت زنده حذف شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف پیام.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClanMessage = async (clanId: string, messageId: string) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      await api.deleteAdminClanMessage(token, clanId, messageId);
      setClanMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('پیام کلن به صورت زنده حذف شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف پیام کلن.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveReport = async (
    reportId: string,
    action: AdminReportResolutionAction,
    durationMinutes?: number,
  ) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      const res = await api.resolveAdminChatReport(token, reportId, {
        action,
        durationMinutes,
      });
      setReports((prev) =>
        reportFilter === 'PENDING'
          ? prev.filter((r) => r.id !== reportId)
          : prev.map((r) => (r.id === reportId ? res.report : r)),
      );
      showToast('گزارش با موفقیت بررسی شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در بررسی گزارش.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveWords = async (nextBlocked: string[], nextAllowed: string[]) => {
    if (!token || isActionBusy) return;
    setBusy(true);
    try {
      const res = await api.updateAdminFilterWords(token, {
        customBlockedWords: nextBlocked,
        customAllowedWords: nextAllowed,
      });
      setBlockedWords(res.customBlockedWords);
      setAllowedWords(res.customAllowedWords);
      showToast('فیلتر کلمات به‌صورت زنده به‌روزرسانی شد.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره فیلتر کلمات.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2.5 h-full min-h-0">
      {/* زیرتب‌های ۵گانه */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <GameButton
          variant={subTab === 'global' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('global')}
        >
          <GameIcon name="chat" className="h-3.5 w-3.5" />
          <span>چت جهانی (۲۰۰)</span>
        </GameButton>
        <GameButton
          variant={subTab === 'clans' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('clans')}
        >
          <GameIcon name="shield" className="h-3.5 w-3.5" />
          <span>چت کلن‌ها (۲۰۰)</span>
        </GameButton>
        <GameButton
          variant={subTab === 'reports' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('reports')}
        >
          <GameIcon name="flag" className="h-3.5 w-3.5" />
          <span>صف گزارش‌ها</span>
          {pendingReportsCount > 0 && (
            <span className="px-1 rounded-full bg-rose-600 text-white text-[9px] font-black">
              {formatFaNumber(pendingReportsCount)}
            </span>
          )}
        </GameButton>
        <GameButton
          variant={subTab === 'automod' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('automod')}
        >
          <GameIcon name="ban" className="h-3.5 w-3.5" />
          <span>لاگ Auto-Mod</span>
        </GameButton>
        <GameButton
          variant={subTab === 'words' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('words')}
        >
          <GameIcon name="settings" className="h-3.5 w-3.5" />
          <span>فیلتر کلمات زنده</span>
        </GameButton>
        <GameButton
          variant={subTab === 'dm' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('dm')}
        >
          <GameIcon name="chat" className="h-3.5 w-3.5" />
          <span>چت خصوصی دوستان (DM)</span>
        </GameButton>
      </div>

      {/* 1. GLOBAL LIVE CHAT */}
      {subTab === 'global' && (
        <div className="flex flex-col gap-2 min-h-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 p-2 shrink-0">
            <select
              value={selectedRoomId}
              onChange={(e) => {
                setSelectedRoomId(e.target.value);
                void loadGlobalChat(e.target.value);
              }}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
            >
              {rooms.length === 0 && <option value="global:1">اتاق ۱</option>}
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>
                  {r.labelFa} ({formatFaNumber(r.onlineCount)})
                </option>
              ))}
            </select>

            <GameButton
              variant={currentRoom?.frozen ? 'emerald' : 'crimson'}
              size="xs"
              disabled={isActionBusy}
              onClick={() => void handleToggleFreeze()}
            >
              <GameIcon name={currentRoom?.frozen ? 'unlock' : 'lock'} className="h-3.5 w-3.5" />
              <span>{currentRoom?.frozen ? 'باز کردن اتاق' : 'قفل اتاق'}</span>
            </GameButton>

            <select
              value={currentRoom?.slowModeSec ?? 0}
              disabled={isActionBusy}
              onChange={(e) => void handleSlowModeChange(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 disabled:opacity-50"
              title="حالت آهسته"
            >
              <option value={0}>عادی (۳ ثانیه)</option>
              <option value={10}>آهسته ۱۰ ثانیه</option>
              <option value={30}>آهسته ۳۰ ثانیه</option>
              <option value={60}>آهسته ۶۰ ثانیه</option>
            </select>

            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="جستجو در ۲۰۰ پیام..."
              className="flex-1 min-w-[130px] rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          {/* پیام مدیریت */}
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="text"
              value={staffDraft}
              onChange={(e) => setStaffDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isActionBusy && staffDraft.trim()) {
                  void handleSendStaffMessage();
                }
              }}
              placeholder="ارسال پیام رسمی با برچسب «مدیریت»..."
              className="flex-1 rounded border border-amber-500/40 bg-slate-950 px-2.5 py-1.5 text-xs text-amber-50 placeholder:text-slate-500"
            />
            <GameButton
              variant="gold"
              size="xs"
              disabled={isActionBusy || !staffDraft.trim()}
              onClick={() => void handleSendStaffMessage()}
            >
              <GameIcon name="megaphone" className="h-3.5 w-3.5" />
              <span>ارسال مدیریت</span>
            </GameButton>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {filteredGlobalMessages.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                پیامی در این اتاق ثبت نشده است.
              </div>
            ) : (
              [...filteredGlobalMessages].reverse().map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                    m.shadowMuted
                      ? 'border-violet-500/50 bg-violet-950/40'
                      : m.isStaff || m.type === 'STAFF'
                        ? 'border-amber-400/60 bg-amber-950/40'
                        : 'border-slate-700/70 bg-slate-900/90'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-black text-slate-100">
                        {m.sender.username}
                      </span>
                      <span className="text-[9px] text-slate-400">#{m.sender.playerTag}</span>
                      {(m.isStaff || m.type === 'STAFF') && (
                        <span className="px-1 py-[1px] rounded bg-amber-500/25 border border-amber-400/60 text-[9px] font-black text-amber-200">
                          مدیریت
                        </span>
                      )}
                      {m.shadowMuted && (
                        <span className="px-1 py-[1px] rounded bg-violet-600/40 border border-violet-400/60 text-[9px] font-black text-violet-100">
                          [سکوت مخفی]
                        </span>
                      )}
                      <span className="text-[9px] text-slate-500 mr-auto">
                        {formatAdminTimeFa(m.createdAt, true)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 break-words mt-0.5">{m.content}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void handleDeleteGlobalMessage(m.id)}
                      className="px-1.5 py-1 rounded border border-rose-500/40 bg-rose-950/60 text-[10px] text-rose-200 hover:bg-rose-900/80 disabled:opacity-50"
                      title="حذف زنده"
                    >
                      <GameIcon name="trash" className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void setUserChatMute(m.sender.userId, { durationMinutes: 15 })}
                      className="px-1.5 py-1 rounded border border-amber-500/40 bg-amber-950/60 text-[9px] font-bold text-amber-200 hover:bg-amber-900/80 disabled:opacity-50"
                      title="میوت ۱۵ دقیقه"
                    >
                      ۱۵د
                    </button>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void setUserChatMute(m.sender.userId, { durationMinutes: 60 })}
                      className="px-1.5 py-1 rounded border border-amber-500/40 bg-amber-950/60 text-[9px] font-bold text-amber-200 hover:bg-amber-900/80 disabled:opacity-50"
                      title="میوت ۱ ساعت"
                    >
                      ۱س
                    </button>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void setUserChatMute(m.sender.userId, { durationMinutes: 1440 })}
                      className="px-1.5 py-1 rounded border border-orange-500/40 bg-orange-950/60 text-[9px] font-bold text-orange-200 hover:bg-orange-900/80 disabled:opacity-50"
                      title="میوت ۲۴ ساعت"
                    >
                      ۲۴س
                    </button>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => void setUserShadowMute(m.sender.userId, { durationMinutes: 120 })}
                      className="px-1.5 py-1 rounded border border-violet-500/40 bg-violet-950/60 text-[10px] text-violet-200 hover:bg-violet-900/80 disabled:opacity-50"
                      title="سکوت مخفی ۲ ساعت"
                    >
                      <GameIcon name="eye_slash" className="h-3 w-3" />
                    </button>
                    <AdminConfirmButton
                      label="بن"
                      confirmLabel="تأیید"
                      variant="crimson"
                      size="xs"
                      disabled={isActionBusy}
                      onConfirm={async () => {
                        await setUserBan(m.sender.userId, {
                          isBanned: true,
                          banReason: 'تخلف در چت جهانی',
                        });
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. CLAN CHATS (200) */}
      {subTab === 'clans' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-h-0 flex-1">
          <div className="flex flex-col gap-1.5 min-h-0">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={clanQuery}
                onChange={(e) => setClanQuery(e.target.value)}
                placeholder="جستجوی کلن..."
                className="flex-1 min-w-0 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              />
              <GameButton variant="stone" size="xs" onClick={() => void loadClans(clanQuery)}>
                <GameIcon name="search" className="h-3.5 w-3.5" />
              </GameButton>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {clans.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedClanId(c.id);
                    void loadClanMessages(c.id);
                  }}
                  className={`w-full text-right rounded-lg border px-2 py-1.5 ${
                    selectedClanId === c.id
                      ? 'border-amber-400/70 bg-amber-950/50 text-amber-100'
                      : 'border-slate-700/70 bg-slate-900/90 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-black truncate">
                    {c.name} <span className="text-[10px] text-amber-300">[{c.tag}]</span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatFaNumber(c.memberCount)}/{formatFaNumber(c.maxMembers)} عضو
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-col gap-1.5 min-h-0 rounded-lg border border-slate-700/80 bg-slate-950/70 p-2">
            {!selectedClanId ? (
              <div className="m-auto text-xs text-slate-400">یک کلن را از لیست انتخاب کنید.</div>
            ) : clanMessages.length === 0 ? (
              <div className="m-auto text-xs text-slate-400">پیامی در این کلن ثبت نشده است.</div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-1.5">
                {[...clanMessages].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-2 rounded border border-slate-700/70 bg-slate-900 px-2 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-black text-slate-100">
                          {m.username ?? 'سیستم'}
                        </span>
                        <span className="text-[9px] text-slate-500">
                          {formatClanMessageTypeFa(m.type)}
                        </span>
                        <span className="text-[9px] text-slate-500 mr-auto">
                          {formatAdminTimeFa(m.createdAt, true)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 break-words">
                        {formatStickerTokensFa(m.content)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isActionBusy}
                        onClick={() => void handleDeleteClanMessage(selectedClanId, m.id)}
                        className="px-1.5 py-1 rounded border border-rose-500/40 bg-rose-950/60 text-rose-200 disabled:opacity-50"
                        title="حذف زنده"
                      >
                        <GameIcon name="trash" className="h-3 w-3" />
                      </button>
                      {m.userId && (
                        <button
                          type="button"
                          disabled={isActionBusy}
                          onClick={() => void setUserChatMute(m.userId!, { durationMinutes: 60 })}
                          className="px-1.5 py-1 rounded border border-amber-500/40 bg-amber-950/60 text-[9px] font-bold text-amber-200 disabled:opacity-50"
                          title="میوت ۱ ساعت"
                        >
                          میوت
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. REPORTS QUEUE */}
      {subTab === 'reports' && (
        <div className="flex flex-col gap-2 min-h-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0">
            <GameButton
              variant={reportFilter === 'PENDING' ? 'gold' : 'stone'}
              size="xs"
              onClick={() => {
                setReportFilter('PENDING');
                void loadReports('PENDING');
              }}
            >
              در انتظار بررسی
            </GameButton>
            <GameButton
              variant={reportFilter === 'ALL' ? 'gold' : 'stone'}
              size="xs"
              onClick={() => {
                setReportFilter('ALL');
                void loadReports('ALL');
              }}
            >
              همه گزارش‌ها
            </GameButton>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2">
            {reports.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">گزارشی یافت نشد.</div>
            ) : (
              reports.map((r) => {
                const expanded = expandedReportId === r.id;
                return (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-700/80 bg-slate-900/95 p-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-black text-amber-300">
                        {ADMIN_CHANNEL_LABELS_FA[r.channel] ?? r.channel}
                      </span>
                      <span className="text-[11px] font-bold text-rose-300">
                        متخلف: {r.reportedUsername ?? r.reportedUserId}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        گزارش‌دهنده: {r.reporterUsername ?? r.reporterUserId}
                      </span>
                      <span className="text-[9px] text-slate-500 mr-auto">
                        {formatAdminTimeFa(r.createdAt, true)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-100 rounded bg-slate-950/90 border border-rose-500/30 px-2 py-1.5">
                      {r.messageContent}
                    </p>
                    <div className="text-[10px] text-slate-400">دلیل: {r.reason}</div>

                    {r.contextMessages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedReportId(expanded ? null : r.id)}
                        className="text-[10px] font-bold text-sky-300 hover:underline"
                      >
                        {expanded ? 'بستن کانتکست پیام‌ها' : `نمایش کانتکست (${formatFaNumber(r.contextMessages.length)} پیام)`}
                      </button>
                    )}

                    {expanded && (
                      <div className="rounded border border-slate-700/70 bg-slate-950 p-2 space-y-1 max-h-40 overflow-y-auto">
                        {r.contextMessages.map((cm) => (
                          <div
                            key={cm.id}
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              cm.isReported
                                ? 'bg-rose-950/80 text-rose-100 font-bold'
                                : 'text-slate-300'
                            }`}
                          >
                            <span className="font-black text-amber-300">{cm.senderName}: </span>
                            <span>{cm.content}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {r.status === 'PENDING' ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GameButton
                          variant="crimson"
                          size="xs"
                          disabled={isActionBusy}
                          onClick={() => void handleResolveReport(r.id, 'delete_message')}
                        >
                          حذف پیام
                        </GameButton>
                        <GameButton
                          variant="stone"
                          size="xs"
                          disabled={isActionBusy}
                          onClick={() => void handleResolveReport(r.id, 'mute', 60)}
                        >
                          میوت ۱س
                        </GameButton>
                        <GameButton
                          variant="arcane"
                          size="xs"
                          disabled={isActionBusy}
                          onClick={() => void handleResolveReport(r.id, 'shadow_mute', 120)}
                        >
                          سکوت مخفی
                        </GameButton>
                        <AdminConfirmButton
                          label="بن"
                          confirmLabel="تأیید بن"
                          variant="crimson"
                          size="xs"
                          disabled={isActionBusy}
                          onConfirm={() => handleResolveReport(r.id, 'ban')}
                        />
                        <GameButton
                          variant="emerald"
                          size="xs"
                          disabled={isActionBusy}
                          onClick={() => void handleResolveReport(r.id, 'dismiss')}
                        >
                          رد گزارش
                        </GameButton>
                      </div>
                    ) : (
                      <div className="text-[10px] font-bold text-emerald-300">
                        وضعیت: {formatReportStatusFa(r.status)}
                        {r.resolutionAction ? ` (${formatReportActionFa(r.resolutionAction)})` : ''}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 4. AUTO-MOD LOGS */}
      {subTab === 'automod' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
          {autoModLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              هنوز پیامی توسط Auto-Mod مسدود نشده است.
            </div>
          ) : (
            autoModLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black text-slate-100">{log.username}</span>
                    <span className="text-[9px] px-1 rounded bg-slate-800 text-amber-300">
                      {ADMIN_CHANNEL_LABELS_FA[log.channel] ?? log.channel}
                    </span>
                    <span className="text-[9px] text-rose-300">{log.reason}</span>
                    <span className="text-[9px] text-slate-500 mr-auto">
                      {formatAdminTimeFa(log.createdAt, true)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 break-words mt-0.5">{log.rawContent}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isActionBusy}
                    onClick={() => void setUserChatMute(log.userId, { durationMinutes: 60 })}
                    className="px-1.5 py-1 rounded border border-amber-500/40 bg-amber-950/60 text-[9px] font-bold text-amber-200 disabled:opacity-50"
                  >
                    میوت ۱س
                  </button>
                  <button
                    type="button"
                    disabled={isActionBusy}
                    onClick={() => void setUserShadowMute(log.userId, { durationMinutes: 120 })}
                    className="px-1.5 py-1 rounded border border-violet-500/40 bg-violet-950/60 text-[10px] text-violet-200 disabled:opacity-50"
                    title="سکوت مخفی"
                  >
                    <GameIcon name="eye_slash" className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. LIVE FILTER WORDS */}
      {subTab === 'words' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto content-start">
          <div className="rounded-lg border border-rose-500/35 bg-slate-900/90 p-2.5 space-y-2">
            <div className="text-xs font-black text-rose-300">لیست سیاه سفارشی (زنده)</div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newBlockedWord}
                onChange={(e) => setNewBlockedWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isActionBusy && newBlockedWord.trim()) {
                    const next = [...new Set([...blockedWords, newBlockedWord.trim()])];
                    setNewBlockedWord('');
                    void saveWords(next, allowedWords);
                  }
                }}
                placeholder="افزودن کلمه ممنوع..."
                className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              />
              <GameButton
                variant="crimson"
                size="xs"
                disabled={isActionBusy || !newBlockedWord.trim()}
                onClick={() => {
                  const next = [...new Set([...blockedWords, newBlockedWord.trim()])];
                  setNewBlockedWord('');
                  void saveWords(next, allowedWords);
                }}
              >
                افزودن
              </GameButton>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blockedWords.length === 0 ? (
                <span className="text-[10px] text-slate-500">کلمه سفارشی ثبت نشده است.</span>
              ) : (
                blockedWords.map((w) => (
                  <span
                    key={w}
                    className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[11px] text-rose-100"
                  >
                    <span>{w}</span>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() =>
                        void saveWords(
                          blockedWords.filter((x) => x !== w),
                          allowedWords,
                        )
                      }
                      className="text-rose-300 hover:text-white disabled:opacity-50"
                    >
                      <GameIcon name="close" className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/35 bg-slate-900/90 p-2.5 space-y-2">
            <div className="text-xs font-black text-emerald-300">لیست سفید سفارشی (زنده)</div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newAllowedWord}
                onChange={(e) => setNewAllowedWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isActionBusy && newAllowedWord.trim()) {
                    const next = [...new Set([...allowedWords, newAllowedWord.trim()])];
                    setNewAllowedWord('');
                    void saveWords(blockedWords, next);
                  }
                }}
                placeholder="افزودن کلمه مجاز..."
                className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              />
              <GameButton
                variant="emerald"
                size="xs"
                disabled={isActionBusy || !newAllowedWord.trim()}
                onClick={() => {
                  const next = [...new Set([...allowedWords, newAllowedWord.trim()])];
                  setNewAllowedWord('');
                  void saveWords(blockedWords, next);
                }}
              >
                افزودن
              </GameButton>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allowedWords.length === 0 ? (
                <span className="text-[10px] text-slate-500">کلمه سفارشی ثبت نشده است.</span>
              ) : (
                allowedWords.map((w) => (
                  <span
                    key={w}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 text-[11px] text-emerald-100"
                  >
                    <span>{w}</span>
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() =>
                        void saveWords(
                          blockedWords,
                          allowedWords.filter((x) => x !== w),
                        )
                      }
                      className="text-emerald-300 hover:text-white disabled:opacity-50"
                    >
                      <GameIcon name="close" className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'dm' && (
        <AdminDmMonitorSection initialUserId={initialDmUserId} refreshKey={refreshKey} />
      )}
    </div>
  );
}
