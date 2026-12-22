import {
  ARENA_THEME_BY_ID,
  AVATAR_FRAME_BY_ID,
  BANNER_BY_ID,
  CHAT_STYLE_BY_ID,
  COLLECTOR_AVATAR_BY_ID,
  FINISHER_VFX_BY_ID,
  PROFILE_BADGE_BY_ID,
  PROFILE_SKIN_BY_ID,
  SHOWCASE_AURA_BY_ID,
  STICKER_BY_ID,
  TITLE_BY_ID,
} from '@manhwa-arena/shared';
import { formatFaNumber } from '../../../utils/format';

export const ADMIN_ACTION_LABELS_FA: Record<string, string> = {
  CONFIG_UPDATE: 'ویرایش تنظیمات سیستم',
  CURRENCY_GRANT: 'اعطای ارز',
  CURRENCY_DEDUCT: 'کسر ارز',
  USER_BAN: 'مسدودسازی کاربر',
  USER_UNBAN: 'رفع مسدودیت کاربر',
  USER_CHAT_MUTE: 'سکوت چت کاربر',
  USER_CHAT_UNMUTE: 'رفع سکوت چت کاربر',
  USER_SHADOW_MUTE: 'سکوت مخفی کاربر',
  USER_SHADOW_UNMUTE: 'رفع سکوت مخفی کاربر',
  ADMIN_GRANT_CHARACTER_CARDS: 'اعطای کارت قهرمان',
  ADMIN_GRANT_COSMETIC: 'اعطای کازمتیک',
  ADMIN_GRANT_CHEST: 'اعطای صندوقچه',
  USER_CLEAR_BIO: 'پاک کردن بیوگرافی',
  USER_RENAME: 'تغییر نام کاربری',
  USER_TROPHIES_ADJUST: 'تعدیل کاپ کاربر',
  USER_CLEAR_LEAVER_LOCKOUT: 'رفع قفل لفت',
  USER_WARNING_SENT: 'ارسال اخطار زنده',
  TOURNAMENT_CREATE_CUSTOM: 'ایجاد تورنمنت سفارشی',
  GLOBAL_CHAT_DELETE_MESSAGE: 'حذف پیام جهانی',
  GLOBAL_CHAT_ROOM_SETTINGS: 'تنظیم اتاق جهانی',
  GLOBAL_CHAT_STAFF_MESSAGE: 'پیام رسمی مدیریت',
  CLAN_CHAT_DELETE_MESSAGE: 'حذف پیام کلن',
  DM_MESSAGE_DELETE: 'حذف پیام خصوصی',
  CHAT_REPORT_DISMISS: 'رد گزارش چت',
  CHAT_REPORT_DELETE_MESSAGE: 'حذف پیام گزارش‌شده',
  CHAT_REPORT_MUTE: 'سکوت کاربر (گزارش)',
  CHAT_REPORT_SHADOW_MUTE: 'سکوت مخفی (گزارش)',
  CHAT_REPORT_BAN: 'مسدودسازی (گزارش)',
  FILTER_WORDS_UPDATE: 'ویرایش فیلتر کلمات',
  CLAN_UPDATE: 'ویرایش کلن',
  CLAN_TRANSFER_LEADER: 'انتقال رهبری کلن',
  CLAN_DISBAND: 'انحلال کلن',
  MATCH_FORCE_END: 'پایان اضطراری نبرد',
  GLOBAL_GIFT_CREATE: 'ساخت هدیه همگانی',
  GLOBAL_GIFT_DELETE: 'حذف/لغو هدیه همگانی',
  MAINTENANCE_SCHEDULE_SET: 'زمان‌بندی تعمیرات نرم',
  MAINTENANCE_SCHEDULE_CANCEL: 'لغو شمارش معکوس تعمیرات',
};

export const ADMIN_CHANNEL_LABELS_FA: Record<string, string> = {
  GLOBAL: 'جهانی',
  CLAN: 'کلن',
  DM: 'خصوصی (DM)',
};

export const ADMIN_CHEST_TYPE_LABELS_FA: Record<string, string> = {
  silver: 'نقره‌ای',
  gold: 'طلایی',
  epic: 'حماسی',
  legendary: 'افسانه‌ای',
};

export const ADMIN_CHEST_STATUS_LABELS_FA: Record<string, string> = {
  locked: 'قفل',
  unlocking: 'در حال باز شدن',
  ready: 'آماده باز کردن',
};

export const ADMIN_CLAN_ROLE_LABELS_FA: Record<string, string> = {
  LEADER: 'رهبر',
  CO_LEADER: 'معاون',
  MEMBER: 'عضو',
};

export const ADMIN_MATCH_MODE_LABELS_FA: Record<string, string> = {
  ranked: 'رتبه‌بندی (PvP)',
  pvp: 'رتبه‌بندی (PvP)',
  bot: 'رتبه‌بندی (ربات)',
  practice: 'تمرینی',
  pve: 'داستانی (PvE)',
  friendly: 'دوستانه',
  tournament: 'تورنمنت',
};

export const ADMIN_GIFT_SCOPE_LABELS_FA: Record<string, string> = {
  ALL: 'همه بازیکنان',
  ACTIVE_24H: 'فعال‌های ۲۴ ساعت اخیر',
  ACTIVE_7D: 'فعال‌های ۷ روز اخیر',
};

export const ADMIN_REDIS_STATUS_LABELS_FA: Record<string, string> = {
  connected: 'متصل',
  connecting: 'در حال اتصال',
  disconnected: 'قطع',
  disabled: 'غیرفعال',
  error: 'خطا',
};

export const ADMIN_CLAN_MESSAGE_TYPE_LABELS_FA: Record<string, string> = {
  CHAT: 'پیام',
  DONATION_REQUEST: 'درخواست کارت',
  FRIENDLY_CHALLENGE: 'چالش دوستانه',
  SYSTEM: 'سیستمی',
};

export const ADMIN_REPORT_STATUS_LABELS_FA: Record<string, string> = {
  PENDING: 'در انتظار بررسی',
  RESOLVED: 'رسیدگی‌شده',
  DISMISSED: 'ردشده',
};

export const ADMIN_REPORT_ACTION_LABELS_FA: Record<string, string> = {
  dismiss: 'رد گزارش',
  delete_message: 'حذف پیام',
  mute: 'سکوت چت',
  shadow_mute: 'سکوت مخفی',
  ban: 'مسدودسازی',
};

export function formatChestTypeFa(chestType: string): string {
  return ADMIN_CHEST_TYPE_LABELS_FA[chestType] ?? chestType;
}

export function formatChestStatusFa(status: string): string {
  return ADMIN_CHEST_STATUS_LABELS_FA[status] ?? status;
}

export function formatClanRoleFa(role: string | null | undefined): string {
  if (!role) return '-';
  return ADMIN_CLAN_ROLE_LABELS_FA[role] ?? role;
}

export function formatMatchModeFa(mode: string): string {
  return ADMIN_MATCH_MODE_LABELS_FA[mode] ?? mode;
}

export function formatGiftScopeFa(scope: string): string {
  return ADMIN_GIFT_SCOPE_LABELS_FA[scope] ?? scope;
}

export function formatRedisStatusFa(status: string): string {
  return ADMIN_REDIS_STATUS_LABELS_FA[status] ?? status;
}

export function formatClanMessageTypeFa(type: string): string {
  return ADMIN_CLAN_MESSAGE_TYPE_LABELS_FA[type] ?? type;
}

export function formatReportStatusFa(status: string): string {
  return ADMIN_REPORT_STATUS_LABELS_FA[status] ?? status;
}

export function formatReportActionFa(action: string | null | undefined): string {
  if (!action) return '';
  return ADMIN_REPORT_ACTION_LABELS_FA[action] ?? action;
}

export function formatCosmeticNameFa(cosmeticId: string): string {
  return (
    AVATAR_FRAME_BY_ID.get(cosmeticId)?.nameFa ??
    STICKER_BY_ID.get(cosmeticId)?.nameFa ??
    BANNER_BY_ID.get(cosmeticId)?.nameFa ??
    TITLE_BY_ID.get(cosmeticId)?.nameFa ??
    CHAT_STYLE_BY_ID.get(cosmeticId)?.nameFa ??
    FINISHER_VFX_BY_ID.get(cosmeticId)?.nameFa ??
    ARENA_THEME_BY_ID.get(cosmeticId)?.nameFa ??
    COLLECTOR_AVATAR_BY_ID.get(cosmeticId)?.nameFa ??
    SHOWCASE_AURA_BY_ID.get(cosmeticId)?.nameFa ??
    PROFILE_BADGE_BY_ID.get(cosmeticId)?.nameFa ??
    PROFILE_SKIN_BY_ID.get(cosmeticId)?.nameFa ??
    cosmeticId
  );
}

export function formatStickerTokensFa(text: string): string {
  return text.replace(/\[\[sticker:([a-z0-9_]+)\]\]/gi, (_, id: string) => {
    const sticker = STICKER_BY_ID.get(id);
    return sticker ? `[استیکر: ${sticker.nameFa}]` : `[استیکر: ${id}]`;
  });
}

export function formatUptimeFa(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${formatFaNumber(days)} روز`);
  if (hours > 0) parts.push(`${formatFaNumber(hours)} ساعت`);
  if (minutes > 0 || parts.length === 0) parts.push(`${formatFaNumber(minutes)} دقیقه`);
  return parts.join(' و ');
}

export function formatAdminTimeFa(iso: string, includeSeconds = false): string {
  try {
    return new Date(iso).toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? { second: '2-digit' } : {}),
    });
  } catch {
    return '';
  }
}

export function formatAdminDateTimeFa(iso: string): string {
  try {
    return new Date(iso).toLocaleString('fa-IR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
