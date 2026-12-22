import { useCallback, useEffect, useState } from 'react';
import type { AdminHealthDTO } from '@manhwa-arena/shared';
import { api } from '../../lib/api';
import { useAdminStore } from '../../store/adminStore';
import { useGameStore } from '../../store/gameStore';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { GameButton, GameIcon, GamePanel } from '../game-ui';
import { AdminChatModerationTab } from './AdminChatModerationTab';
import { AdminClansTab } from './admin/AdminClansTab';
import { AdminLiveMatchesTab } from './admin/AdminLiveMatchesTab';
import { AdminLiveOpsTab } from './admin/AdminLiveOpsTab';
import { AdminPlayerInspectorModal } from './admin/AdminPlayerInspectorModal';
import {
  ADMIN_ACTION_LABELS_FA,
  formatAdminDateTimeFa,
  formatRedisStatusFa,
  formatUptimeFa,
} from './admin/adminLabels';

type AdminTab = 'dashboard' | 'users' | 'chat' | 'arena' | 'liveops' | 'audit';
type ArenaSubTab = 'matches' | 'clans';

interface AdminPanelModalProps {
  onClose: () => void;
}

export function AdminPanelModal({ onClose }: AdminPanelModalProps) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [arenaSubTab, setArenaSubTab] = useState<ArenaSubTab>('matches');
  const [refreshKey, setRefreshKey] = useState(0);

  const overview = useAdminStore((s) => s.overview);
  const config = useAdminStore((s) => s.config);
  const users = useAdminStore((s) => s.users);
  const auditLogs = useAdminStore((s) => s.auditLogs);
  const isLoading = useAdminStore((s) => s.isLoading);

  const fetchOverview = useAdminStore((s) => s.fetchOverview);
  const fetchConfig = useAdminStore((s) => s.fetchConfig);
  const searchUsers = useAdminStore((s) => s.searchUsers);
  const fetchAuditLogs = useAdminStore((s) => s.fetchAuditLogs);
  const resetAdminTransientState = useAdminStore((s) => s.resetAdminTransientState);

  // Dashboard health snapshot
  const [health, setHealth] = useState<AdminHealthDTO | null>(null);

  // Users tab state
  const [userQuery, setUserQuery] = useState('');
  const [inspectorUserId, setInspectorUserId] = useState<string | null>(null);

  // Deep-jump targets into Chat tab
  const [dmTargetUserId, setDmTargetUserId] = useState<string | null>(null);
  const [clanTargetChatId, setClanTargetChatId] = useState<string | null>(null);

  // Audit log filters
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditQuery, setAuditQuery] = useState('');

  const loadHealth = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getAdminHealth(token);
      setHealth(res.health);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت وضعیت سلامت سرور.', 'error');
    }
  }, [token, showToast]);

  const loadAuditFiltered = useCallback(
    (action = auditActionFilter, q = auditQuery) => {
      void fetchAuditLogs({
        action: action.trim() || undefined,
        q: q.trim() || undefined,
        limit: 200,
      });
    },
    [fetchAuditLogs, auditActionFilter, auditQuery],
  );

  useEffect(() => {
    void fetchConfig();
    return () => {
      resetAdminTransientState();
    };
  }, [fetchConfig, resetAdminTransientState]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      void fetchOverview();
      void loadHealth();
    } else if (activeTab === 'users') {
      void searchUsers(userQuery);
    } else if (activeTab === 'audit') {
      loadAuditFiltered();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleClose = () => {
    soundManager.playSfx('ui_click');
    setInspectorUserId(null);
    setDmTargetUserId(null);
    setClanTargetChatId(null);
    resetAdminTransientState();
    onClose();
  };

  const handleSwitchTab = (tab: AdminTab) => {
    soundManager.playSfx('ui_click');
    if (tab !== 'chat') {
      setDmTargetUserId(null);
      setClanTargetChatId(null);
    }
    setActiveTab(tab);
  };

  const handleRefreshActiveTab = () => {
    soundManager.playSfx('ui_click');
    if (activeTab === 'dashboard') {
      void fetchOverview();
      void fetchConfig();
      void loadHealth();
    } else if (activeTab === 'users') {
      void searchUsers(userQuery);
    } else if (activeTab === 'chat' || activeTab === 'arena') {
      setRefreshKey((k) => k + 1);
    } else if (activeTab === 'audit') {
      loadAuditFiltered();
    } else if (activeTab === 'liveops') {
      void fetchConfig();
    }
  };

  const handleJumpToUserDm = (uid: string) => {
    soundManager.playSfx('ui_click');
    setInspectorUserId(null);
    setClanTargetChatId(null);
    setDmTargetUserId(uid);
    setActiveTab('chat');
  };

  const handleJumpToClanChat = (clanId: string) => {
    soundManager.playSfx('ui_click');
    setDmTargetUserId(null);
    setClanTargetChatId(clanId);
    setActiveTab('chat');
  };

  const exportAuditJson = () => {
    const blob = new Blob([JSON.stringify(auditLogs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manhwa-arena-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAuditCsv = () => {
    const csvCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = 'id,createdAt,adminUsername,action,targetId,details';
    const rows = auditLogs.map((l) =>
      [
        csvCell(l.id),
        csvCell(l.createdAt),
        csvCell(l.adminUsername),
        csvCell(ADMIN_ACTION_LABELS_FA[l.action] ?? l.action),
        csvCell(l.targetId ?? ''),
        csvCell(JSON.stringify(l.details)),
      ].join(','),
    );
    const blob = new Blob([`\uFEFF${[header, ...rows].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manhwa-arena-audit-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: string }> = [
    { id: 'dashboard', label: 'داشبورد و سلامت', icon: 'sparkle' },
    { id: 'users', label: 'کاربران', icon: 'users' },
    { id: 'chat', label: 'مدیریت چت', icon: 'chat' },
    { id: 'arena', label: 'نبردها و کلن‌ها', icon: 'swords' },
    { id: 'liveops', label: 'رویدادها و تنظیمات', icon: 'settings' },
    { id: 'audit', label: 'گزارش اقدامات', icon: 'scroll' },
  ];

  const maintenanceStatusLabel = config?.maintenanceMode
    ? 'تعمیرات فوری فعال'
    : config?.maintenanceScheduledAt
      ? `شمارش تا ${new Date(config.maintenanceScheduledAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`
      : 'سرور عادی';

  const maintenanceStatusClass = config?.maintenanceMode
    ? 'bg-rose-950/70 border-rose-500/50 text-rose-200'
    : config?.maintenanceScheduledAt
      ? 'bg-amber-950/70 border-amber-500/50 text-amber-200'
      : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200';

  return (
    <div
      className="ui-backdrop-in absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-3"
      onClick={handleClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="ui-modal-pop w-full h-full max-w-[1060px] max-h-[590px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* هدر مودال */}
        <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-amber-500/25">
          <div className="flex items-center gap-2 min-w-0">
            <GameIcon name="crown" className="h-5 w-5 shrink-0" />
            <h2 className="text-sm font-black text-amber-200 game-title-stroke truncate">
              پنل مدیریت زنده و عملیات سرور
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <GameButton
              variant="stone"
              size="xs"
              onClick={handleRefreshActiveTab}
              disabled={isLoading}
            >
              <GameIcon name="sparkle" className="h-3.5 w-3.5" />
              <span>به‌روزرسانی</span>
            </GameButton>
            <GameButton variant="crimson" size="xs" onClick={handleClose}>
              <GameIcon name="close" className="h-3.5 w-3.5" />
              <span>بستن</span>
            </GameButton>
          </div>
        </div>

        {/* نوار دقیقاً ۶ تب اصلی (بدون اسکرول افقی یا شکستن خط در 1120×630) */}
        <div className="shrink-0 grid grid-cols-6 gap-1.5 mb-2.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <GameButton
                key={tab.id}
                variant={active ? 'gold' : 'stone'}
                size="xs"
                onClick={() => handleSwitchTab(tab.id)}
                className="justify-center whitespace-nowrap px-2"
              >
                <GameIcon name={tab.icon} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </GameButton>
            );
          })}
        </div>

        {/* محتوای تب فعال */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* تب ۱: داشبورد و سلامت */}
          {activeTab === 'dashboard' && (
            <div className="h-full flex flex-col gap-3 overflow-y-auto pl-1">
              {/* آمارهای اصلی اقتصاد و بازی */}
              <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
                <StatCard label="کل کاربران" value={overview?.totalUsers ?? 0} icon="users" tone="violet" />
                <StatCard label="آنلاین فعلی" value={overview?.onlineUsers ?? 0} icon="sparkle" tone="emerald" />
                <StatCard label="نبردهای فعال" value={overview?.activeMatches ?? 0} icon="swords" tone="rose" />
                <StatCard label="کلن‌ها" value={overview?.totalClans ?? 0} icon="shield" tone="sky" />
                <StatCard label="سکه در گردش" value={overview?.totalGoldInCirculation ?? 0} icon="gold" tone="amber" />
                <StatCard label="کریستال در گردش" value={overview?.totalCrystalsInCirculation ?? 0} icon="crystal" tone="cyan" />
              </div>

              {/* وضعیت تورنمنت فعال و وضعیت سرور */}
              <div className="rounded-md border border-amber-500/20 bg-black/35 px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <GameIcon name="trophy" className="h-4 w-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-amber-200 truncate">
                      {overview?.activeTournament?.title ?? 'تورنمنت فعالی ثبت نشده است'}
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      شرکت‌کنندگان:{' '}
                      <span className="text-amber-300 font-bold game-num">
                        {formatFaNumber(overview?.activeTournamentParticipants ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black border shrink-0 ${maintenanceStatusClass}`}>
                  {maintenanceStatusLabel}
                </span>
              </div>

              {/* آمار رشد ۲۴ ساعت اخیر */}
              <div className="rounded-md border border-amber-500/20 bg-[#120d20] p-3">
                <div className="text-xs font-black text-amber-200 mb-2 flex items-center gap-1.5">
                  <GameIcon name="trophy" className="h-4 w-4" />
                  <span>آمار رشد ۲۴ ساعت اخیر</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                  <HealthMetric label="کاربران جدید امروز" value={health ? formatFaNumber(health.growth.newUsersToday) : '—'} tone="text-amber-300" />
                  <HealthMetric label="بازیکنان فعال ۲۴ ساعت" value={health ? formatFaNumber(health.growth.activeUsers24h) : '—'} tone="text-emerald-300" />
                  <HealthMetric label="نبردهای ۲۴ ساعت اخیر" value={health ? formatFaNumber(health.growth.matchesLast24h) : '—'} tone="text-rose-300" />
                  <HealthMetric label="کل پیام‌های خصوصی (DM)" value={health ? formatFaNumber(health.growth.totalDmMessages) : '—'} tone="text-sky-300" />
                </div>
              </div>

              {/* سلامت فنی سرور */}
              <div className="rounded-md border border-emerald-500/25 bg-[#120d20] p-3">
                <div className="text-xs font-black text-emerald-200 mb-2 flex items-center gap-1.5">
                  <GameIcon name="shield" className="h-4 w-4" />
                  <span>سلامت فنی سرور</span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
                  <HealthMetric
                    label="حافظه RAM (RSS / Heap)"
                    value={
                      health
                        ? `${formatFaNumber(health.memoryMb.rss)} / ${formatFaNumber(health.memoryMb.heapUsed)} MB`
                        : '—'
                    }
                    tone="text-amber-200"
                  />
                  <HealthMetric
                    label="آپتایم سرور"
                    value={health ? formatUptimeFa(health.uptimeSec) : '—'}
                    tone="text-slate-100"
                  />
                  <HealthMetric
                    label="اتصالات سوکت"
                    value={health ? formatFaNumber(health.socketConnections) : '—'}
                    tone="text-cyan-200"
                  />
                  <HealthMetric
                    label="پینگ دیتابیس (DB)"
                    value={health ? `${formatFaNumber(health.dbLatencyMs)} ms` : '—'}
                    tone="text-emerald-200"
                  />
                  <HealthMetric
                    label="وضعیت Redis"
                    value={health ? formatRedisStatusFa(health.redisStatus) : '—'}
                    tone={health?.redisStatus === 'connected' ? 'text-emerald-300' : 'text-amber-300'}
                  />
                </div>
              </div>
            </div>
          )}

          {/* تب ۲: کاربران (لیست خلوت + انتقال تمام فرم‌های دقیق به پرونده کامل) */}
          {activeTab === 'users' && (
            <div className="h-full flex flex-col min-h-0 gap-2">
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      soundManager.playSfx('ui_click');
                      void searchUsers(userQuery);
                    }
                  }}
                  placeholder="جستجو با نام کاربری یا شناسه..."
                  className="flex-1 rounded bg-black/50 border border-amber-500/25 px-3 py-1.5 text-xs text-amber-50 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
                />
                <GameButton
                  variant="arcane"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    void searchUsers(userQuery);
                  }}
                  disabled={isLoading}
                >
                  <GameIcon name="search" className="h-3.5 w-3.5" />
                  <span>جستجو</span>
                </GameButton>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pl-1">
                {users.length === 0 ? (
                  <div className="text-center text-xs text-neutral-400 py-8">
                    کاربری یافت نشد.
                  </div>
                ) : (
                  users.map((u) => {
                    const isMuted =
                      !!u.chatMutedUntil && new Date(u.chatMutedUntil).getTime() > Date.now();
                    const isShadow =
                      !!u.shadowMutedUntil && new Date(u.shadowMutedUntil).getTime() > Date.now();

                    return (
                      <div
                        key={u.id}
                        className="rounded border border-white/10 bg-black/35 hover:border-amber-500/35 px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-amber-100 truncate">
                              {u.username}
                            </span>
                            {u.isAdmin && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-700/60 text-[9px] font-bold text-violet-100">
                                ادمین
                              </span>
                            )}
                            {u.isBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-700/70 text-[9px] font-bold text-rose-100 inline-flex items-center gap-0.5">
                                <GameIcon name="ban" className="h-2.5 w-2.5" />
                                مسدود
                              </span>
                            )}
                            {isMuted && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-700/70 text-[9px] font-bold text-amber-100">
                                میوت
                              </span>
                            )}
                            {isShadow && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-700/70 text-[9px] font-bold text-purple-100">
                                سکوت مخفی
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                            {u.clanTag ? `[${u.clanTag}] ${u.clanName}` : 'بدون کلن'} • شناسه: {u.id.slice(0, 12)}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-[11px] game-num">
                          <span className="flex items-center gap-1 text-amber-300">
                            <GameIcon name="trophy" className="h-3.5 w-3.5" />
                            {formatFaNumber(u.trophies)}
                          </span>
                          <span className="flex items-center gap-1 text-yellow-300">
                            <GameIcon name="gold" className="h-3.5 w-3.5" />
                            {formatFaNumber(u.gold)}
                          </span>
                          <span className="flex items-center gap-1 text-sky-300">
                            <GameIcon name="crystal" className="h-3.5 w-3.5" />
                            {formatFaNumber(u.crystals)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <GameButton
                            variant="arcane"
                            size="xs"
                            onClick={() => handleJumpToUserDm(u.id)}
                          >
                            <GameIcon name="chat" className="h-3.5 w-3.5" />
                            <span>DM</span>
                          </GameButton>
                          <GameButton
                            variant="gold"
                            size="xs"
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              setInspectorUserId(u.id);
                            }}
                          >
                            <GameIcon name="shield" className="h-3.5 w-3.5" />
                            <span>پرونده کامل</span>
                          </GameButton>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* تب ۳: مدیریت چت */}
          {activeTab === 'chat' && (
            <div className="h-full min-h-0 flex flex-col">
              <AdminChatModerationTab
                initialDmUserId={dmTargetUserId}
                initialClanId={clanTargetChatId}
                refreshKey={refreshKey}
              />
            </div>
          )}

          {/* تب ۴: نبردها و کلن‌ها */}
          {activeTab === 'arena' && (
            <div className="h-full min-h-0 flex flex-col gap-2">
              <div className="shrink-0 flex items-center gap-1.5">
                <GameButton
                  variant={arenaSubTab === 'matches' ? 'gold' : 'stone'}
                  size="xs"
                  onClick={() => setArenaSubTab('matches')}
                >
                  <GameIcon name="swords" className="h-3.5 w-3.5" />
                  <span>نبردهای زنده و رادار ضد-تقلب</span>
                </GameButton>
                <GameButton
                  variant={arenaSubTab === 'clans' ? 'gold' : 'stone'}
                  size="xs"
                  onClick={() => setArenaSubTab('clans')}
                >
                  <GameIcon name="shield" className="h-3.5 w-3.5" />
                  <span>مدیریت کلن‌ها</span>
                </GameButton>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">
                {arenaSubTab === 'matches' ? (
                  <AdminLiveMatchesTab refreshKey={refreshKey} />
                ) : (
                  <AdminClansTab onOpenClanChat={handleJumpToClanChat} refreshKey={refreshKey} />
                )}
              </div>
            </div>
          )}

          {/* تب ۵: رویدادها و تنظیمات */}
          {activeTab === 'liveops' && <AdminLiveOpsTab />}

          {/* تب ۶: گزارش اقدامات (تنها بخش واحد Audit Log در کل پنل) */}
          {activeTab === 'audit' && (
            <div className="h-full min-h-0 flex flex-col gap-2 text-[11px]">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-[#120d20] border border-white/10 rounded-md p-2">
                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                  <select
                    value={auditActionFilter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAuditActionFilter(next);
                      loadAuditFiltered(next, auditQuery);
                    }}
                    className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white max-w-[190px]"
                  >
                    <option value="">همه اقدامات</option>
                    {Object.entries(ADMIN_ACTION_LABELS_FA).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') loadAuditFiltered();
                    }}
                    placeholder="جستجو در نام ادمین، هدف یا جزئیات..."
                    className="flex-1 min-w-[160px] bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                  />
                  <GameButton variant="gold" size="xs" onClick={() => loadAuditFiltered()}>
                    <GameIcon name="search" className="h-3.5 w-3.5" />
                    <span>فیلتر</span>
                  </GameButton>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <GameButton variant="arcane" size="xs" onClick={exportAuditJson} disabled={auditLogs.length === 0}>
                    <span>دانلود JSON</span>
                  </GameButton>
                  <GameButton variant="stone" size="xs" onClick={exportAuditCsv} disabled={auditLogs.length === 0}>
                    <span>دانلود CSV</span>
                  </GameButton>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto rounded-md border border-white/10 bg-black/40 pl-1">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="sticky top-0 bg-[#141222] text-neutral-300">
                    <tr>
                      <th className="text-right py-1.5 px-2 border-b border-white/10 whitespace-nowrap">زمان</th>
                      <th className="text-right py-1.5 px-2 border-b border-white/10 whitespace-nowrap">ادمین</th>
                      <th className="text-right py-1.5 px-2 border-b border-white/10 whitespace-nowrap">اقدام</th>
                      <th className="text-right py-1.5 px-2 border-b border-white/10">هدف / جزئیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-8 text-neutral-400">
                          موردی یافت نشد.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="py-1.5 px-2 text-neutral-400 whitespace-nowrap game-num">
                            {formatAdminDateTimeFa(log.createdAt)}
                          </td>
                          <td className="py-1.5 px-2 text-amber-200 font-bold whitespace-nowrap">
                            {log.adminUsername}
                          </td>
                          <td className="py-1.5 px-2 text-violet-200 whitespace-nowrap">
                            {ADMIN_ACTION_LABELS_FA[log.action] ?? log.action}
                          </td>
                          <td className="py-1.5 px-2 text-neutral-300 max-w-[420px] truncate">
                            {log.targetId ? `${log.targetId} — ` : ''}
                            {JSON.stringify(log.details)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </GamePanel>

      {inspectorUserId && (
        <AdminPlayerInspectorModal
          userId={inspectorUserId}
          onClose={() => setInspectorUserId(null)}
          onOpenUserDm={handleJumpToUserDm}
          onUserMutated={() => {
            void searchUsers(userQuery);
            void fetchOverview();
          }}
        />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: string;
  tone: 'violet' | 'emerald' | 'rose' | 'sky' | 'amber' | 'cyan';
}) {
  const toneClasses: Record<typeof tone, string> = {
    violet: 'border-violet-500/35 bg-violet-950/35 text-violet-200',
    emerald: 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200',
    rose: 'border-rose-500/35 bg-rose-950/35 text-rose-200',
    sky: 'border-sky-500/35 bg-sky-950/35 text-sky-200',
    amber: 'border-amber-500/35 bg-amber-950/35 text-amber-200',
    cyan: 'border-cyan-500/35 bg-cyan-950/35 text-cyan-200',
  };

  return (
    <div className={`rounded-md border px-2.5 py-2 flex flex-col gap-1 ${toneClasses[tone]}`}>
      <div className="flex items-center justify-between text-[10px] opacity-85">
        <span className="truncate">{label}</span>
        <GameIcon name={icon} className="h-3.5 w-3.5 shrink-0" />
      </div>
      <div className="text-sm font-black game-num text-amber-50 leading-none">
        {formatFaNumber(value)}
      </div>
    </div>
  );
}

function HealthMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="bg-black/35 rounded p-2 border border-white/10">
      <div className="text-[10px] text-slate-400 truncate">{label}</div>
      <div className={`font-black mt-0.5 game-num ${tone}`}>{value}</div>
    </div>
  );
}
