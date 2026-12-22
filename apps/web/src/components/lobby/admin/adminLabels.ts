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
  USER_ITEM_GRANT: 'اعطای آیتم به کاربر',
  USER_BIO_CLEAR: 'پاک کردن بیوگرافی',
  USER_RENAME: 'تغییر نام کاربری',
  USER_TROPHY_ADJUST: 'تعدیل کاپ کاربر',
  USER_LEAVER_CLEAR: 'رفع قفل لفت',
  USER_WARN: 'ارسال اخطار زنده',
  TOURNAMENT_CREATE_CUSTOM: 'ایجاد تورنمنت سفارشی',
  CHAT_GLOBAL_DELETE: 'حذف پیام جهانی',
  CHAT_GLOBAL_SETTINGS: 'تنظیم اتاق جهانی',
  CHAT_STAFF_MESSAGE: 'پیام رسمی مدیریت',
  CHAT_CLAN_DELETE: 'حذف پیام کلن',
  CHAT_DM_DELETE: 'حذف پیام خصوصی',
  CHAT_REPORT_RESOLVE: 'رسیدگی به گزارش چت',
  CHAT_FILTER_WORDS_UPDATE: 'ویرایش فیلتر کلمات',
  CLAN_UPDATE: 'ویرایش کلن',
  CLAN_TRANSFER_LEADER: 'انتقال رهبری کلن',
  CLAN_DISBAND: 'انحلال کلن',
  MATCH_FORCE_END: 'پایان اضطراری نبرد',
  GIFT_CREATE: 'ساخت هدیه همگانی',
  GIFT_DELETE: 'حذف/لغو هدیه همگانی',
  MAINTENANCE_SCHEDULE_SET: 'زمان‌بندی تعمیرات نرم',
  MAINTENANCE_SCHEDULE_CANCEL: 'لغو شمارش معکوس تعمیرات',
};

export const ADMIN_CHANNEL_LABELS_FA: Record<string, string> = {
  GLOBAL: 'جهانی',
  CLAN: 'کلن',
  DM: 'خصوصی (DM)',
};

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
