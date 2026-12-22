import { useCallback, useEffect, useState } from 'react';
import {
  ARENA_THEMES,
  AVATAR_FRAMES,
  BANNERS,
  CHARACTER_BY_ID,
  CHARACTERS,
  CHAT_STYLES,
  COLLECTOR_AVATARS,
  FINISHER_VFXS,
  PROFILE_BADGES,
  PROFILE_SKINS,
  SHOWCASE_AURAS,
  STICKERS,
  TITLES,
  type AdminPlayerDetailsDTO,
} from '@manhwa-arena/shared';
import { api } from '../../../lib/api';
import { useAdminStore } from '../../../store/adminStore';
import { useGameStore } from '../../../store/gameStore';
import { formatFaNumber } from '../../../utils/format';
import { GameButton, GameIcon, GamePanel } from '../../game-ui';
import { AdminConfirmButton } from './AdminConfirmButton';
import {
  formatChestStatusFa,
  formatChestTypeFa,
  formatClanRoleFa,
  formatCosmeticNameFa,
  formatMatchModeFa,
} from './adminLabels';

const COSMETIC_CATALOG_GROUPS = [
  { label: 'قاب آواتار', items: AVATAR_FRAMES },
  { label: 'آواتار کلکسیونی', items: COLLECTOR_AVATARS },
  { label: 'بنر پروفایل', items: BANNERS },
  { label: 'عنوان', items: TITLES },
  { label: 'استایل چت', items: CHAT_STYLES },
  { label: 'استیکر', items: STICKERS },
  { label: 'افکت تمام‌کننده', items: FINISHER_VFXS },
  { label: 'تم آرنا', items: ARENA_THEMES },
  { label: 'هاله نمایشگاه', items: SHOWCASE_AURAS },
  { label: 'نشان پروفایل', items: PROFILE_BADGES },
  { label: 'پوسته پروفایل', items: PROFILE_SKINS },
].filter((g) => g.items.length > 0);

interface AdminPlayerInspectorModalProps {
  userId: string;
  onClose: () => void;
  onOpenUserDm: (userId: string) => void;
  onUserMutated?: () => void;
}

export function AdminPlayerInspectorModal({
  userId,
  onClose,
  onOpenUserDm,
  onUserMutated,
}: AdminPlayerInspectorModalProps) {
  const token = useGameStore((s) => s.token);
  const showToast = useGameStore((s) => s.showToast);
  const grantCurrency = useAdminStore((s) => s.grantCurrency);
  const setUserBan = useAdminStore((s) => s.setUserBan);
  const setUserChatMute = useAdminStore((s) => s.setUserChatMute);
  const setUserShadowMute = useAdminStore((s) => s.setUserShadowMute);

  const [details, setDetails] = useState<AdminPlayerDetailsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Currency grant/deduct
  const [grantCurrencyType, setGrantCurrencyType] = useState<'gold' | 'crystals'>('gold');
  const [grantCurrencyAmount, setGrantCurrencyAmount] = useState('100');
  const [grantCurrencyReason, setGrantCurrencyReason] = useState('');

  // Moderation
  const [banReasonInput, setBanReasonInput] = useState('');

  // Grant item
  const [grantKind, setGrantKind] = useState<'character_cards' | 'cosmetic' | 'chest'>(
    'character_cards',
  );
  const [characterId, setCharacterId] = useState(CHARACTERS[0]?.id ?? 'han_yoojin');
  const [cardAmount, setCardAmount] = useState('10');
  const [cosmeticId, setCosmeticId] = useState('');
  const [chestType, setChestType] = useState<'silver' | 'gold' | 'epic' | 'legendary'>('gold');
  const [grantItemReason, setGrantItemReason] = useState('');

  // Profile fixes
  const [newUsername, setNewUsername] = useState('');
  const [renameReason, setRenameReason] = useState('');
  const [trophyDelta, setTrophyDelta] = useState('0');
  const [trophyReason, setTrophyReason] = useState('');
  const [warnMessage, setWarnMessage] = useState('');

  const loadDetails = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await api.getAdminUserDetails(token, userId);
      setDetails(res.details);
      setNewUsername(res.details.user.username);
      setBanReasonInput(res.details.user.banReason ?? '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت پرونده بازیکن.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, userId, showToast]);

  // Reset transient forms whenever target user changes
  useEffect(() => {
    setDetails(null);
    setGrantCurrencyAmount('100');
    setGrantCurrencyReason('');
    setGrantItemReason('');
    setCosmeticId('');
    setRenameReason('');
    setTrophyDelta('0');
    setTrophyReason('');
    setWarnMessage('');
    setBanReasonInput('');
    void loadDetails();
  }, [userId, loadDetails]);

  const notifyMutated = () => {
    void loadDetails();
    onUserMutated?.();
  };

  const handleGrantCurrency = async (sign: 1 | -1) => {
    const parsed = Math.abs(Math.trunc(Number(grantCurrencyAmount)));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast('مقدار ارز باید عددی بزرگ‌تر از صفر باشد.', 'error');
      return;
    }
    if (grantCurrencyReason.trim().length < 2) {
      showToast('درج دلیل تعدیل ارز الزامی است.', 'error');
      return;
    }
    setBusy(true);
    try {
      const ok = await grantCurrency(userId, {
        currency: grantCurrencyType,
        amount: parsed * sign,
        reason: grantCurrencyReason.trim(),
      });
      if (ok) {
        setGrantCurrencyReason('');
        notifyMutated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBan = async () => {
    if (!details) return;
    const nextBanned = !details.user.isBanned;
    setBusy(true);
    try {
      const ok = await setUserBan(userId, {
        isBanned: nextBanned,
        banReason: nextBanned ? banReasonInput.trim() || 'تخلف از قوانین بازی' : null,
      });
      if (ok) {
        setBanReasonInput('');
        notifyMutated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChatMute = async (durationMinutes: number | null) => {
    setBusy(true);
    try {
      const ok = await setUserChatMute(userId, { durationMinutes });
      if (ok) notifyMutated();
    } finally {
      setBusy(false);
    }
  };

  const handleShadowMute = async (durationMinutes: number | null) => {
    setBusy(true);
    try {
      const ok = await setUserShadowMute(userId, { durationMinutes });
      if (ok) notifyMutated();
    } finally {
      setBusy(false);
    }
  };

  const handleGrantItem = async () => {
    if (!token || !grantItemReason.trim()) {
      showToast('درج دلیل اعطا الزامی است.', 'error');
      return;
    }
    if (grantKind === 'cosmetic' && !cosmeticId.trim()) {
      showToast('شناسه کازمتیک الزامی است.', 'error');
      return;
    }
    setBusy(true);
    try {
      if (grantKind === 'character_cards') {
        await api.grantAdminUserItem(token, userId, {
          kind: 'character_cards',
          characterId,
          amount: Math.max(1, Math.min(500, Number(cardAmount) || 1)),
          reason: grantItemReason.trim(),
        });
      } else if (grantKind === 'cosmetic') {
        await api.grantAdminUserItem(token, userId, {
          kind: 'cosmetic',
          cosmeticId: cosmeticId.trim(),
          reason: grantItemReason.trim(),
        });
      } else {
        await api.grantAdminUserItem(token, userId, {
          kind: 'chest',
          chestType,
          reason: grantItemReason.trim(),
        });
      }
      setGrantItemReason('');
      setCosmeticId('');
      showToast('آیتم با موفقیت به بازیکن اعطا شد.', 'success');
      notifyMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در اعطای آیتم.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearBio = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.clearAdminUserBio(token, userId);
      showToast('بیوگرافی بازیکن پاک شد.', 'success');
      notifyMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در پاک کردن بیو.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.renameAdminUser(token, userId, newUsername.trim(), renameReason.trim());
      setRenameReason('');
      showToast('نام کاربری تغییر یافت.', 'success');
      notifyMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تغییر نام.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustTrophies = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.adjustAdminUserTrophies(token, userId, Number(trophyDelta), trophyReason.trim());
      setTrophyDelta('0');
      setTrophyReason('');
      showToast('کاپ بازیکن تعدیل شد.', 'success');
      notifyMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در تغییر کاپ.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearLeaver = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.clearAdminUserLeaverLockout(token, userId);
      showToast('استرایک و قفل صف لفت بازیکن پاک شد.', 'success');
      notifyMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در رفع قفل لفت.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendWarn = async () => {
    if (!token || !warnMessage.trim()) return;
    setBusy(true);
    try {
      await api.warnAdminUser(token, userId, warnMessage.trim());
      setWarnMessage('');
      showToast('اخطار زنده روی صفحه بازیکن ارسال شد.', 'success');
      onUserMutated?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ارسال اخطار.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const isChatMuted =
    !!details?.user.chatMutedUntil &&
    new Date(details.user.chatMutedUntil).getTime() > Date.now();
  const isShadowMuted =
    !!details?.user.shadowMutedUntil &&
    new Date(details.user.shadowMutedUntil).getTime() > Date.now();

  return (
    <div
      className="absolute inset-0 z-[70] bg-[#06040d]/85 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="w-full max-w-[1000px] max-h-[560px] h-full flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-amber-500/30">
          <div className="flex items-center gap-2 min-w-0">
            <GameIcon name="shield" className="h-5 w-5 text-amber-300 shrink-0" />
            <h3 className="text-sm font-black text-amber-200 truncate">
              پرونده کامل بازیکن {details ? `— ${details.user.username}` : ''}
            </h3>
            {details?.user.isBanned && (
              <span className="px-1.5 py-0.5 rounded bg-rose-700/80 text-[9px] font-bold text-rose-100">
                مسدود
              </span>
            )}
            {details?.user.isAdmin && (
              <span className="px-1.5 py-0.5 rounded bg-violet-700/70 text-[9px] font-bold text-violet-100">
                ادمین
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <GameButton variant="arcane" size="xs" onClick={() => onOpenUserDm(userId)}>
              <GameIcon name="chat" className="h-3.5 w-3.5" />
              <span>مشاهده چت‌های DM</span>
            </GameButton>
            <GameButton variant="stone" size="xs" onClick={onClose}>
              <GameIcon name="close" className="h-3.5 w-3.5" />
              <span>بستن</span>
            </GameButton>
          </div>
        </div>

        {loading || !details ? (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-300">
            در حال بارگذاری پرونده...
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2.5 pl-1 text-[11px]">
            {/* ۱. اطلاعات پایه + بیو + لفت */}
            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <GameIcon name="users" className="h-3.5 w-3.5" />
                <span>اطلاعات پایه</span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-slate-200">
                <div className="truncate">شناسه: {details.user.id.slice(0, 10)}…</div>
                <div>تگ: {details.user.playerTag}</div>
                <div className="game-num">
                  کاپ: {formatFaNumber(details.user.trophies)} (اوج:{' '}
                  {formatFaNumber(details.user.peakTrophies)})
                </div>
                <div className="game-num">
                  نبردها: {formatFaNumber(details.user.totalMatchesPlayed)}
                </div>
                <div className="game-num text-yellow-300 flex items-center gap-1">
                  <GameIcon name="gold" className="h-3.5 w-3.5" />
                  <span>{formatFaNumber(details.user.gold)}</span>
                </div>
                <div className="game-num text-sky-300 flex items-center gap-1">
                  <GameIcon name="crystal" className="h-3.5 w-3.5" />
                  <span>{formatFaNumber(details.user.crystals)}</span>
                </div>
                <div className="col-span-2 truncate">
                  کلن: {details.user.clanName ?? 'بدون کلن'} ({formatClanRoleFa(details.user.clanRole)})
                </div>
              </div>
              <div className="text-slate-300 border-t border-white/10 pt-1.5 flex items-center justify-between gap-2">
                <span className="truncate">بیو: {details.user.bio || '(خالی)'}</span>
                <GameButton
                  variant="crimson"
                  size="xs"
                  disabled={busy || !details.user.bio}
                  onClick={() => void handleClearBio()}
                >
                  پاک کردن بیو
                </GameButton>
              </div>
              <div className="border-t border-white/10 pt-1.5 flex items-center justify-between gap-2">
                <span
                  className={
                    details.leaverStatus.locked ? 'text-rose-300 font-bold' : 'text-emerald-300'
                  }
                >
                  استرایک لفت: {formatFaNumber(details.leaverStatus.strikeCount)}
                  {details.leaverStatus.locked
                    ? ` (قفل ${formatFaNumber(details.leaverStatus.remainingSec)}ث)`
                    : ''}
                </span>
                <GameButton
                  variant="arcane"
                  size="xs"
                  disabled={busy || (details.leaverStatus.strikeCount === 0 && !details.leaverStatus.locked)}
                  onClick={() => void handleClearLeaver()}
                >
                  رفع قفل لفت
                </GameButton>
              </div>
            </div>

            {/* ۲. تعدیل سکه / کریستال */}
            <div className="bg-[#120d20] border border-emerald-500/25 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <GameIcon name="gold" className="h-3.5 w-3.5" />
                <span>تعدیل سکه و کریستال</span>
              </div>
              <div className="flex items-center gap-1.5">
                <GameButton
                  variant={grantCurrencyType === 'gold' ? 'gold' : 'stone'}
                  size="xs"
                  className="flex-1 justify-center"
                  onClick={() => setGrantCurrencyType('gold')}
                >
                  <GameIcon name="gold" className="h-3.5 w-3.5" />
                  <span>سکه</span>
                </GameButton>
                <GameButton
                  variant={grantCurrencyType === 'crystals' ? 'arcane' : 'stone'}
                  size="xs"
                  className="flex-1 justify-center"
                  onClick={() => setGrantCurrencyType('crystals')}
                >
                  <GameIcon name="crystal" className="h-3.5 w-3.5" />
                  <span>کریستال</span>
                </GameButton>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={grantCurrencyAmount}
                  onChange={(e) => setGrantCurrencyAmount(e.target.value)}
                  placeholder="مقدار"
                  className="w-24 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <input
                  type="text"
                  value={grantCurrencyReason}
                  onChange={(e) => setGrantCurrencyReason(e.target.value)}
                  placeholder="دلیل (اجباری)"
                  className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <GameButton
                  variant="emerald"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy || grantCurrencyReason.trim().length < 2}
                  onClick={() => void handleGrantCurrency(1)}
                >
                  <GameIcon name="plus" className="h-3.5 w-3.5" />
                  <span>اعطا</span>
                </GameButton>
                <GameButton
                  variant="crimson"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy || grantCurrencyReason.trim().length < 2}
                  onClick={() => void handleGrantCurrency(-1)}
                >
                  <GameIcon name="arrow_down" className="h-3.5 w-3.5" />
                  <span>کسر</span>
                </GameButton>
              </div>
            </div>

            {/* ۳. مجازات چت و مسدودیت حساب */}
            <div className="bg-[#120d20] border border-rose-500/25 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-rose-300 flex items-center gap-1.5">
                <GameIcon name="ban" className="h-3.5 w-3.5" />
                <span>میوت، سکوت مخفی و مسدودیت</span>
              </div>
              {isChatMuted && details.user.chatMutedUntil && (
                <div className="text-[10px] text-amber-300">
                  سکوت چت تا: {new Date(details.user.chatMutedUntil).toLocaleString('fa-IR')}
                </div>
              )}
              <div className="flex items-center gap-1">
                <GameButton
                  variant="crimson"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy}
                  onClick={() => void handleChatMute(15)}
                >
                  ۱۵د
                </GameButton>
                <GameButton
                  variant="crimson"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy}
                  onClick={() => void handleChatMute(60)}
                >
                  ۱س
                </GameButton>
                <GameButton
                  variant="crimson"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy}
                  onClick={() => void handleChatMute(1440)}
                >
                  ۲۴س
                </GameButton>
                <GameButton
                  variant="emerald"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy || !isChatMuted}
                  onClick={() => void handleChatMute(null)}
                >
                  رفع میوت
                </GameButton>
              </div>
              {isShadowMuted && details.user.shadowMutedUntil && (
                <div className="text-[10px] text-violet-300">
                  سکوت مخفی تا: {new Date(details.user.shadowMutedUntil).toLocaleString('fa-IR')}
                </div>
              )}
              <div className="flex items-center gap-1">
                <GameButton
                  variant="arcane"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy}
                  onClick={() => void handleShadowMute(120)}
                >
                  <GameIcon name="eye_slash" className="h-3 w-3" />
                  <span>سکوت مخفی ۲س</span>
                </GameButton>
                <GameButton
                  variant="stone"
                  size="xs"
                  className="flex-1 justify-center"
                  disabled={busy || !isShadowMuted}
                  onClick={() => void handleShadowMute(null)}
                >
                  رفع مخفی
                </GameButton>
              </div>
              <div className="border-t border-white/10 pt-1.5 flex flex-col gap-1.5">
                {!details.user.isBanned ? (
                  <input
                    type="text"
                    value={banReasonInput}
                    onChange={(e) => setBanReasonInput(e.target.value)}
                    placeholder="دلیل مسدودیت..."
                    className="w-full bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                  />
                ) : (
                  <div className="text-[10px] text-rose-300">
                    دلیل مسدودیت فعلی: {details.user.banReason || 'ثبت نشده'}
                  </div>
                )}
                {details.user.isBanned ? (
                  <GameButton
                    variant="emerald"
                    size="xs"
                    className="w-full justify-center"
                    disabled={busy}
                    onClick={() => void handleToggleBan()}
                  >
                    <GameIcon name="check" className="h-3.5 w-3.5" />
                    <span>رفع مسدودیت کاربر</span>
                  </GameButton>
                ) : (
                  <AdminConfirmButton
                    label="مسدودسازی و قطع اتصال آنی"
                    confirmLabel="تأیید بن کاربر"
                    variant="crimson"
                    size="xs"
                    icon="ban"
                    disabled={busy}
                    className="w-full justify-center"
                    onConfirm={handleToggleBan}
                  />
                )}
              </div>
            </div>

            {/* ۴. اعطای آیتم */}
            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <GameIcon name="gift" className="h-3.5 w-3.5" />
                <span>اعطای کارت / کازمتیک / صندوقچه</span>
              </div>
              <div className="flex gap-1">
                {(['character_cards', 'cosmetic', 'chest'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGrantKind(k)}
                    className={`flex-1 py-1 rounded text-[10px] font-bold border ${
                      grantKind === k
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-black/30 border-white/10 text-slate-300'
                    }`}
                  >
                    {k === 'character_cards'
                      ? 'کارت قهرمان'
                      : k === 'cosmetic'
                        ? 'کازمتیک'
                        : 'صندوقچه'}
                  </button>
                ))}
              </div>
              {grantKind === 'character_cards' && (
                <div className="flex gap-1">
                  <select
                    value={characterId}
                    onChange={(e) => setCharacterId(e.target.value)}
                    className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-[11px] text-white"
                  >
                    {CHARACTERS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={cardAmount}
                    onChange={(e) => setCardAmount(e.target.value)}
                    className="w-20 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-[11px] text-white"
                  />
                </div>
              )}
              {grantKind === 'cosmetic' && (
                <select
                  value={cosmeticId}
                  onChange={(e) => setCosmeticId(e.target.value)}
                  className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-[11px] text-white"
                >
                  <option value="">انتخاب کازمتیک...</option>
                  {COSMETIC_CATALOG_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nameFa} ({item.id})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
              {grantKind === 'chest' && (
                <select
                  value={chestType}
                  onChange={(e) => setChestType(e.target.value as typeof chestType)}
                  className="bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-[11px] text-white"
                >
                  <option value="silver">نقره‌ای</option>
                  <option value="gold">طلایی</option>
                  <option value="epic">حماسی</option>
                  <option value="legendary">افسانه‌ای</option>
                </select>
              )}
              <div className="flex gap-1">
                <input
                  type="text"
                  value={grantItemReason}
                  onChange={(e) => setGrantItemReason(e.target.value)}
                  placeholder="دلیل اعطا (اجباری)"
                  className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-[11px] text-white"
                />
                <GameButton
                  variant="gold"
                  size="xs"
                  disabled={busy || grantItemReason.trim().length < 2 || (grantKind === 'cosmetic' && !cosmeticId)}
                  onClick={() => void handleGrantItem()}
                >
                  اعطا
                </GameButton>
              </div>
            </div>

            {/* ۵. اصلاح پروفایل و اخطار زنده */}
            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <GameIcon name="settings" className="h-3.5 w-3.5" />
                <span>اصلاح پروفایل و اخطار زنده</span>
              </div>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="نام جدید"
                  className="w-28 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <input
                  type="text"
                  value={renameReason}
                  onChange={(e) => setRenameReason(e.target.value)}
                  placeholder="دلیل تغییر نام"
                  className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <GameButton
                  variant="arcane"
                  size="xs"
                  disabled={busy || !newUsername.trim() || renameReason.trim().length < 2}
                  onClick={() => void handleRename()}
                >
                  ثبت نام
                </GameButton>
              </div>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={trophyDelta}
                  onChange={(e) => setTrophyDelta(e.target.value)}
                  placeholder="+/- کاپ"
                  className="w-20 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <input
                  type="text"
                  value={trophyReason}
                  onChange={(e) => setTrophyReason(e.target.value)}
                  placeholder="دلیل تغییر کاپ"
                  className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <GameButton
                  variant="gold"
                  size="xs"
                  disabled={busy || Number(trophyDelta) === 0 || trophyReason.trim().length < 2}
                  onClick={() => void handleAdjustTrophies()}
                >
                  تعدیل
                </GameButton>
              </div>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={warnMessage}
                  onChange={(e) => setWarnMessage(e.target.value)}
                  placeholder="متن اخطار مستقیم زنده..."
                  className="flex-1 min-w-0 bg-[#1b1430] border border-white/15 rounded px-2 py-1 text-white"
                />
                <GameButton
                  variant="crimson"
                  size="xs"
                  disabled={busy || warnMessage.trim().length < 2}
                  onClick={() => void handleSendWarn()}
                >
                  ارسال اخطار
                </GameButton>
              </div>
            </div>

            {/* ۶. دارایی‌ها */}
            <div className="bg-[#120d20] border border-white/10 rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-bold text-amber-300">
                قهرمانان ({formatFaNumber(details.characters.length)}) • صندوقچه‌ها (
                {formatFaNumber(details.chestSlots.length)}/۴) • کازمتیک‌ها (
                {formatFaNumber(details.cosmetics.length)})
              </div>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                {details.characters.map((c) => (
                  <span
                    key={c.characterId}
                    className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-slate-200"
                  >
                    {CHARACTER_BY_ID.get(c.characterId)?.nameFa ?? c.characterId} سطح{' '}
                    {formatFaNumber(c.level)} ({formatFaNumber(c.cards)} کارت)
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {details.chestSlots.map((cs) => (
                  <span
                    key={cs.id}
                    className="bg-amber-900/40 border border-amber-500/30 rounded px-1.5 py-0.5 text-[10px] text-amber-200"
                  >
                    اسلات {formatFaNumber(cs.slotIndex + 1)}: {formatChestTypeFa(cs.chestType)} (
                    {formatChestStatusFa(cs.status)})
                  </span>
                ))}
              </div>
              {details.cosmetics.length > 0 && (
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pt-1 border-t border-white/10">
                  {details.cosmetics.map((cosmetic) => {
                    const id = typeof cosmetic === 'string' ? cosmetic : cosmetic.cosmeticId;
                    return (
                      <span
                        key={id}
                        className="bg-violet-950/50 border border-violet-500/30 rounded px-1.5 py-0.5 text-[10px] text-violet-200"
                      >
                        {formatCosmeticNameFa(id)}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ۷. ۲۰ نبرد آخر */}
            <div className="md:col-span-2 bg-[#120d20] border border-white/10 rounded p-2.5">
              <div className="font-bold text-amber-300 mb-1.5">آخرین ۲۰ نبرد</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1 max-h-36 overflow-y-auto">
                {details.recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-black/30 border border-white/10 rounded px-2 py-1 text-[10px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-slate-200">
                      [{formatMatchModeFa(m.mode)}] {m.player1Name} در برابر {m.player2Name}
                    </span>
                    <span className="shrink-0 text-amber-300">
                      راند {formatFaNumber(m.turns)} • برنده:{' '}
                      {m.winnerSide === 'p1' ? m.player1Name : m.player2Name}
                    </span>
                  </div>
                ))}
                {details.recentMatches.length === 0 && (
                  <div className="text-slate-400">نبردی ثبت نشده است.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </GamePanel>
    </div>
  );
}
