import { useCallback, useEffect, useRef, useState } from 'react';
import type { GlobalGiftDTO, GlobalGiftTargetScope } from '@manhwa-arena/shared';
import { api } from '../../../lib/api';
import { useAdminStore } from '../../../store/adminStore';
import { useGameStore } from '../../../store/gameStore';
import { formatFaNumber } from '../../../utils/format';
import { GameButton, GameIcon } from '../../game-ui';
import { AdminConfirmButton } from './AdminConfirmButton';
import { formatGiftScopeFa } from './adminLabels';

type LiveOpsSubTab = 'events' | 'gifts' | 'tournament' | 'ads_maint';

export function AdminLiveOpsTab() {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);
  const config = useAdminStore((s) => s.config);
  const updateConfig = useAdminStore((s) => s.updateConfig);
  const fetchConfig = useAdminStore((s) => s.fetchConfig);
  const fetchAuditLogs = useAdminStore((s) => s.fetchAuditLogs);
  const createCustomTournament = useAdminStore((s) => s.createCustomTournament);

  const [subTab, setSubTab] = useState<LiveOpsSubTab>('events');
  const [busy, setBusy] = useState(false);

  // 1. Multipliers & Global Announcement
  const [bpMult, setBpMult] = useState('1');
  const [goldMult, setGoldMult] = useState('1');
  const [announcementInput, setAnnouncementInput] = useState('');

  // 2. Global Gifts
  const [gifts, setGifts] = useState<GlobalGiftDTO[]>([]);
  const [gTitle, setGTitle] = useState('');
  const [gMessage, setGMessage] = useState('');
  const [gGold, setGGold] = useState('500');
  const [gCrystals, setGCrystals] = useState('20');
  const [gScope, setGScope] = useState<GlobalGiftTargetScope>('ALL');
  const [gHours, setGHours] = useState('24');

  // 3. Custom Tournament
  const [tTitle, setTTitle] = useState('');
  const [tDurationDays, setTDurationDays] = useState('3');
  const [tMaxWins, setTMaxWins] = useState('6');
  const [tReentryCost, setTReentryCost] = useState('20');

  // 4. Ads & Unified Maintenance
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [adDailyCap, setAdDailyCap] = useState('3');
  const [adCooldownSec, setAdCooldownSec] = useState('600');
  const [adGoldReward, setAdGoldReward] = useState('80');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');

  const initializedConfigRef = useRef(false);
  const dirtyFieldsRef = useRef<Set<string>>(new Set());
  const markDirty = (field: string) => dirtyFieldsRef.current.add(field);

  const loadGifts = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getAdminGifts(token);
      setGifts(res.gifts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت لیست هدایا.', 'error');
    }
  }, [token, showToast]);

  useEffect(() => {
    if (subTab === 'gifts') void loadGifts();
  }, [subTab, loadGifts]);

  useEffect(() => {
    if (!config) return;
    const isInitial = !initializedConfigRef.current;
    initializedConfigRef.current = true;
    const dirty = dirtyFieldsRef.current;
    if (isInitial || !dirty.has('bpMult')) setBpMult(String(config.battlePassXpMultiplier ?? 1));
    if (isInitial || !dirty.has('goldMult')) setGoldMult(String(config.pvpWinGoldMultiplier ?? 1));
    if (isInitial || !dirty.has('announcement')) setAnnouncementInput(config.globalAnnouncement ?? '');
    if (isInitial || !dirty.has('adsEnabled')) setAdsEnabled(config.adsEnabled);
    if (isInitial || !dirty.has('adDailyCap')) setAdDailyCap(String(config.adDailyCap));
    if (isInitial || !dirty.has('adCooldownSec')) setAdCooldownSec(String(config.adCooldownSec));
    if (isInitial || !dirty.has('adGoldReward')) setAdGoldReward(String(config.adGoldReward));
    if (isInitial || !dirty.has('maintenanceMode')) setMaintenanceMode(config.maintenanceMode);
    if (isInitial || !dirty.has('maintenanceMessage')) setMaintenanceMessage(config.maintenanceMessage ?? '');
  }, [config]);

  const handleSaveMultipliers = async () => {
    setBusy(true);
    try {
      const ok = await updateConfig({
        battlePassXpMultiplier: Number(bpMult),
        pvpWinGoldMultiplier: Number(goldMult),
      });
      if (ok) {
        dirtyFieldsRef.current.delete('bpMult');
        dirtyFieldsRef.current.delete('goldMult');
        void fetchAuditLogs();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnnouncement = async (clear = false) => {
    setBusy(true);
    try {
      const nextMessage = clear ? null : announcementInput.trim() || null;
      const ok = await updateConfig({ globalAnnouncement: nextMessage });
      if (ok) {
        dirtyFieldsRef.current.delete('announcement');
        if (clear) setAnnouncementInput('');
        void fetchAuditLogs();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGift = async () => {
    if (!token || !gTitle.trim()) return;
    setBusy(true);
    try {
      await api.createAdminGift(token, {
        title: gTitle.trim(),
        message: gMessage.trim() || 'هدیه ویژه از طرف تیم مدیریت',
        gold: Number(gGold) || 0,
        crystals: Number(gCrystals) || 0,
        targetScope: gScope,
        expiresInHours: Number(gHours) || 24,
      });
      setGTitle('');
      setGMessage('');
      showToast('هدیه همگانی ساخته و به آنلاین‌ها اطلاع‌رسانی شد.', 'success');
      void loadGifts();
      void fetchAuditLogs();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ساخت هدیه همگانی.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGift = async (giftId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await api.deleteAdminGift(token, giftId);
      setGifts((prev) => prev.filter((g) => g.id !== giftId));
      showToast('هدیه حذف/لغو شد.', 'success');
      void fetchAuditLogs();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف هدیه.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTournament = async () => {
    setBusy(true);
    try {
      const ok = await createCustomTournament({
        title: tTitle.trim(),
        durationDays: Number(tDurationDays),
        maxWins: Number(tMaxWins),
        reentryCrystalCost: Number(tReentryCost),
      });
      if (ok) setTTitle('');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAds = async () => {
    setBusy(true);
    try {
      const ok = await updateConfig({
        adsEnabled,
        adDailyCap: Number(adDailyCap),
        adCooldownSec: Number(adCooldownSec),
        adGoldReward: Number(adGoldReward),
      });
      if (ok) {
        dirtyFieldsRef.current.delete('adsEnabled');
        dirtyFieldsRef.current.delete('adDailyCap');
        dirtyFieldsRef.current.delete('adCooldownSec');
        dirtyFieldsRef.current.delete('adGoldReward');
        void fetchAuditLogs();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMaintenanceImmediate = async () => {
    const nextMode = !maintenanceMode;
    setBusy(true);
    try {
      const ok = await updateConfig({
        maintenanceMode: nextMode,
        maintenanceMessage: maintenanceMessage.trim(),
      });
      if (ok) {
        setMaintenanceMode(nextMode);
        dirtyFieldsRef.current.delete('maintenanceMode');
        dirtyFieldsRef.current.delete('maintenanceMessage');
        void fetchAuditLogs();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMaintenanceMessage = async () => {
    setBusy(true);
    try {
      const ok = await updateConfig({
        maintenanceMessage: maintenanceMessage.trim(),
      });
      if (ok) {
        dirtyFieldsRef.current.delete('maintenanceMessage');
        void fetchAuditLogs();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleMaint = async (delayMinutes: number | null) => {
    if (!token) return;
    setBusy(true);
    try {
      await api.scheduleAdminMaintenance(
        token,
        delayMinutes,
        maintenanceMessage.trim() || undefined,
      );
      await fetchConfig();
      void fetchAuditLogs();
      showToast(
        delayMinutes
          ? `شمارش معکوس تعمیرات (${formatFaNumber(delayMinutes)} دقیقه) فعال شد.`
          : 'شمارش معکوس تعمیرات لغو شد.',
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در زمان‌بندی تعمیرات.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 text-[11px]">
      {/* زیرتب‌های تمیز */}
      <div className="shrink-0 flex flex-wrap items-center gap-1.5">
        <GameButton
          variant={subTab === 'events' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('events')}
        >
          <GameIcon name="sparkle" className="h-3.5 w-3.5" />
          <span>ضرایب و اعلان سراسری</span>
        </GameButton>
        <GameButton
          variant={subTab === 'gifts' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('gifts')}
        >
          <GameIcon name="gift" className="h-3.5 w-3.5" />
          <span>هدیه جبرانی همگانی</span>
        </GameButton>
        <GameButton
          variant={subTab === 'tournament' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('tournament')}
        >
          <GameIcon name="trophy" className="h-3.5 w-3.5" />
          <span>تورنمنت سفارشی</span>
        </GameButton>
        <GameButton
          variant={subTab === 'ads_maint' ? 'gold' : 'stone'}
          size="xs"
          onClick={() => setSubTab('ads_maint')}
        >
          <GameIcon name="settings" className="h-3.5 w-3.5" />
          <span>تبلیغات و تعمیرات</span>
        </GameButton>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pl-1 flex flex-col gap-3">
        {/* ۱. ضرایب رویداد زنده + اعلان سراسری */}
        {subTab === 'events' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#120d20] border border-amber-500/25 rounded-md p-3 flex flex-col gap-2.5">
              <div className="font-black text-amber-200 flex items-center gap-1.5 text-xs">
                <GameIcon name="sparkle" className="h-4 w-4" />
                <span>ضرایب رویداد زنده (۱ تا ۵ برابر)</span>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-300">ضریب اکس‌پی گذرنامه فصل</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.5}
                  value={bpMult}
                  onChange={(e) => {
                    markDirty('bpMult');
                    setBpMult(e.target.value);
                  }}
                  className="bg-[#1b1430] border border-white/15 rounded px-2.5 py-1.5 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-300">ضریب سکه برد روزانه PvP</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.5}
                  value={goldMult}
                  onChange={(e) => {
                    markDirty('goldMult');
                    setGoldMult(e.target.value);
                  }}
                  className="bg-[#1b1430] border border-white/15 rounded px-2.5 py-1.5 text-white"
                />
              </label>
              <GameButton
                variant="gold"
                size="xs"
                className="self-end mt-auto"
                disabled={busy}
                onClick={() => void handleSaveMultipliers()}
              >
                <GameIcon name="check" className="h-3.5 w-3.5" />
                <span>اعمال ضرایب</span>
              </GameButton>
            </div>

            <div className="bg-[#120d20] border border-violet-500/30 rounded-md p-3 flex flex-col gap-2.5">
              <div className="font-black text-violet-200 flex items-center gap-1.5 text-xs">
                <GameIcon name="megaphone" className="h-4 w-4" />
                <span>اعلان سراسری زنده</span>
              </div>
              <div className="text-[10px] text-slate-400">
                متن زیر به‌صورت آنی برای تمام بازیکنان آنلاین نمایش داده می‌شود.
              </div>
              <textarea
                value={announcementInput}
                onChange={(e) => {
                  markDirty('announcement');
                  setAnnouncementInput(e.target.value);
                }}
                rows={3}
                maxLength={300}
                placeholder="مثلاً: رویداد دوبرابر شدن سکه تا ساعت ۲۲ فعال است..."
                className="w-full rounded bg-[#1b1430] border border-violet-500/30 px-2.5 py-1.5 text-xs text-amber-50 placeholder:text-neutral-500 resize-none focus:outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-2 justify-end mt-auto">
                <GameButton
                  variant="crimson"
                  size="xs"
                  disabled={busy || !config?.globalAnnouncement}
                  onClick={() => void handleSaveAnnouncement(true)}
                >
                  <GameIcon name="close" className="h-3.5 w-3.5" />
                  <span>حذف اعلان فعلی</span>
                </GameButton>
                <GameButton
                  variant="gold"
                  size="xs"
                  disabled={busy || announcementInput.trim().length === 0}
                  onClick={() => void handleSaveAnnouncement(false)}
                >
                  <GameIcon name="send" className="h-3.5 w-3.5" />
                  <span>ارسال اعلان زنده</span>
                </GameButton>
              </div>
            </div>
          </div>
        )}

        {/* ۲. هدیه جبرانی همگانی */}
        {subTab === 'gifts' && (
          <div className="bg-[#120d20] border border-emerald-500/25 rounded-md p-3 flex flex-col gap-2.5">
            <div className="font-black text-emerald-200 text-xs flex items-center gap-1.5">
              <GameIcon name="gift" className="h-4 w-4" />
              <span>ساخت هدیه جبرانی همگانی</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                type="text"
                value={gTitle}
                onChange={(e) => setGTitle(e.target.value)}
                placeholder="عنوان هدیه (مثلاً جبران قطعی سرور)"
                className="bg-[#1b1430] border border-white/15 rounded px-2.5 py-1.5 text-white"
              />
              <input
                type="text"
                value={gMessage}
                onChange={(e) => setGMessage(e.target.value)}
                placeholder="پیام هدیه برای بازیکنان"
                className="bg-[#1b1430] border border-white/15 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0}
                value={gGold}
                onChange={(e) => setGGold(e.target.value)}
                placeholder="سکه"
                className="w-24 bg-[#1b1430] border border-white/15 rounded px-2 py-1.5 text-white"
              />
              <input
                type="number"
                min={0}
                value={gCrystals}
                onChange={(e) => setGCrystals(e.target.value)}
                placeholder="کریستال"
                className="w-24 bg-[#1b1430] border border-white/15 rounded px-2 py-1.5 text-white"
              />
              <select
                value={gScope}
                onChange={(e) => setGScope(e.target.value as GlobalGiftTargetScope)}
                className="bg-[#1b1430] border border-white/15 rounded px-2 py-1.5 text-white"
              >
                <option value="ALL">همه بازیکنان</option>
                <option value="ACTIVE_24H">فعال‌های ۲۴ ساعت اخیر</option>
                <option value="ACTIVE_7D">فعال‌های ۷ روز اخیر</option>
              </select>
              <input
                type="number"
                min={1}
                value={gHours}
                onChange={(e) => setGHours(e.target.value)}
                placeholder="مدت (ساعت)"
                className="w-24 bg-[#1b1430] border border-white/15 rounded px-2 py-1.5 text-white"
              />
              <GameButton
                variant="gold"
                size="xs"
                disabled={
                  busy ||
                  !gTitle.trim() ||
                  ((Number(gGold) || 0) <= 0 && (Number(gCrystals) || 0) <= 0)
                }
                onClick={() => void handleCreateGift()}
              >
                <GameIcon name="plus" className="h-3.5 w-3.5" />
                <span>ارسال هدیه</span>
              </GameButton>
            </div>

            <div className="flex flex-col gap-1.5 pt-1 border-t border-white/10">
              {gifts.length === 0 ? (
                <div className="text-slate-400 py-4 text-center">هدیه فعالی ثبت نشده است.</div>
              ) : (
                gifts.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 bg-black/30 border border-white/10 rounded px-2.5 py-1.5 text-[10px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-amber-200">{g.title}</span> —{' '}
                      {formatFaNumber(g.gold)} سکه • {formatFaNumber(g.crystals)} کریستال •{' '}
                      {formatGiftScopeFa(g.targetScope)} • دریافت‌شده:{' '}
                      {formatFaNumber(g.claimCount ?? 0)}
                    </div>
                    <AdminConfirmButton
                      label="حذف"
                      confirmLabel="تأیید حذف"
                      variant="crimson"
                      size="xs"
                      disabled={busy}
                      onConfirm={() => handleDeleteGift(g.id)}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ۳. ساخت تورنمنت سفارشی */}
        {subTab === 'tournament' && (
          <div className="max-w-lg bg-[#120d20] border border-amber-500/25 rounded-md p-3 flex flex-col gap-2.5">
            <div className="font-black text-amber-200 text-xs flex items-center gap-1.5">
              <GameIcon name="trophy" className="h-4 w-4" />
              <span>ایجاد تورنمنت سفارشی جدید</span>
            </div>
            <div className="text-[10px] text-rose-200/90 bg-rose-950/35 border border-rose-500/30 rounded px-2.5 py-1.5">
              توجه: با ثبت تورنمنت جدید، تورنمنت فعال قبلی بلافاصله بسته می‌شود و تورنمنت سفارشی جدید آغاز می‌گردد.
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-neutral-300">عنوان تورنمنت</span>
              <input
                type="text"
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="مثلاً: جام ویژه یلدا"
                className="rounded bg-[#1b1430] border border-white/15 px-2.5 py-1.5 text-white"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-neutral-300">مدت (روز)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={tDurationDays}
                  onChange={(e) => setTDurationDays(e.target.value)}
                  className="rounded bg-[#1b1430] border border-white/15 px-2 py-1.5 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-neutral-300">سقف برد</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={tMaxWins}
                  onChange={(e) => setTMaxWins(e.target.value)}
                  className="rounded bg-[#1b1430] border border-white/15 px-2 py-1.5 text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-neutral-300">ورود مجدد (کریستال)</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={tReentryCost}
                  onChange={(e) => setTReentryCost(e.target.value)}
                  className="rounded bg-[#1b1430] border border-white/15 px-2 py-1.5 text-white"
                />
              </label>
            </div>
            <div className="flex justify-end pt-1">
              <AdminConfirmButton
                label="بستن فعلی و ساخت تورنمنت"
                confirmLabel="تأیید ساخت تورنمنت"
                variant="gold"
                size="xs"
                icon="plus"
                disabled={busy || tTitle.trim().length < 3}
                onConfirm={handleCreateTournament}
              />
            </div>
          </div>
        )}

        {/* ۴. تبلیغات و کارت واحد تعمیرات (فوری + شمارش معکوس نرم) */}
        {subTab === 'ads_maint' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* تبلیغات جایزه‌دار */}
              <div className="bg-[#120d20] border border-amber-500/25 rounded-md p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
                    <GameIcon name="play" className="h-4 w-4" />
                    <span>تنظیمات تبلیغات جایزه‌دار</span>
                  </div>
                  <GameButton
                    variant={adsEnabled ? 'emerald' : 'crimson'}
                    size="xs"
                    onClick={() => {
                      markDirty('adsEnabled');
                      setAdsEnabled((v) => !v);
                    }}
                  >
                    <GameIcon name={adsEnabled ? 'check' : 'ban'} className="h-3.5 w-3.5" />
                    <span>{adsEnabled ? 'فعال' : 'غیرفعال'}</span>
                  </GameButton>
                </div>
                <label className="flex flex-col gap-1 text-neutral-300">
                  <span>سقف مشاهده روزانه</span>
                  <input
                    type="number"
                    min={0}
                    value={adDailyCap}
                    onChange={(e) => {
                      markDirty('adDailyCap');
                      setAdDailyCap(e.target.value);
                    }}
                    className="rounded bg-[#1b1430] border border-white/15 px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-neutral-300">
                  <span>کول‌داون بین تبلیغات (ثانیه)</span>
                  <input
                    type="number"
                    min={0}
                    value={adCooldownSec}
                    onChange={(e) => {
                      markDirty('adCooldownSec');
                      setAdCooldownSec(e.target.value);
                    }}
                    className="rounded bg-[#1b1430] border border-white/15 px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-neutral-300">
                  <span>جایزه سکه هر تبلیغ</span>
                  <input
                    type="number"
                    min={1}
                    value={adGoldReward}
                    onChange={(e) => {
                      markDirty('adGoldReward');
                      setAdGoldReward(e.target.value);
                    }}
                    className="rounded bg-[#1b1430] border border-white/15 px-2.5 py-1.5 text-white"
                  />
                </label>
                <div className="flex justify-end pt-1">
                  <GameButton
                    variant="gold"
                    size="xs"
                    disabled={busy}
                    onClick={() => void handleSaveAds()}
                  >
                    <GameIcon name="check" className="h-3.5 w-3.5" />
                    <span>ذخیره تنظیمات تبلیغات</span>
                  </GameButton>
                </div>
              </div>

              {/* کارت واحد تعمیرات: فوری + نرم با شمارش معکوس */}
              <div className="bg-[#120d20] border border-rose-500/30 rounded-md p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-rose-200">
                    <GameIcon name="shield" className="h-4 w-4" />
                    <span>تعمیرات سرور (فوری و زمان‌بندی‌شده)</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[9px] font-black border ${
                      config?.maintenanceMode
                        ? 'bg-rose-950/80 border-rose-500/60 text-rose-200'
                        : config?.maintenanceScheduledAt
                          ? 'bg-amber-950/80 border-amber-500/60 text-amber-200'
                          : 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                    }`}
                  >
                    {config?.maintenanceMode
                      ? 'تعمیرات فوری فعال'
                      : config?.maintenanceScheduledAt
                        ? `شمارش تا ${new Date(config.maintenanceScheduledAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`
                        : 'سرور عادی'}
                  </span>
                </div>

                <label className="flex flex-col gap-1 text-neutral-300">
                  <span>پیام تعمیرات نمایش‌داده‌شده به کاربران</span>
                  <textarea
                    value={maintenanceMessage}
                    onChange={(e) => {
                      markDirty('maintenanceMessage');
                      setMaintenanceMessage(e.target.value);
                    }}
                    rows={2}
                    maxLength={300}
                    className="rounded bg-[#1b1430] border border-white/15 px-2.5 py-1.5 text-white resize-none"
                  />
                </label>

                <div className="flex justify-end">
                  <GameButton
                    variant="stone"
                    size="xs"
                    disabled={busy}
                    onClick={() => void handleSaveMaintenanceMessage()}
                  >
                    <GameIcon name="check" className="h-3.5 w-3.5" />
                    <span>ذخیره پیام تعمیرات</span>
                  </GameButton>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">تعمیرات فوری</span>
                    <AdminConfirmButton
                      label={maintenanceMode ? 'خاموش کردن تعمیرات' : 'فعال‌سازی فوری'}
                      confirmLabel={maintenanceMode ? 'تأیید باز کردن' : 'تأیید قفل سرور'}
                      variant={maintenanceMode ? 'emerald' : 'crimson'}
                      size="xs"
                      icon={maintenanceMode ? 'unlock' : 'lock'}
                      disabled={busy}
                      className="justify-center"
                      onConfirm={handleToggleMaintenanceImmediate}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">تعمیرات نرم (شمارش معکوس)</span>
                    <div className="flex flex-wrap gap-1">
                      {[5, 10, 15].map((min) => (
                        <AdminConfirmButton
                          key={min}
                          label={`${formatFaNumber(min)}د`}
                          confirmLabel={`تأیید ${formatFaNumber(min)}د`}
                          variant="crimson"
                          size="xs"
                          disabled={busy}
                          onConfirm={() => handleScheduleMaint(min)}
                        />
                      ))}
                      {config?.maintenanceScheduledAt && (
                        <GameButton
                          variant="stone"
                          size="xs"
                          disabled={busy}
                          onClick={() => void handleScheduleMaint(null)}
                        >
                          لغو
                        </GameButton>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
