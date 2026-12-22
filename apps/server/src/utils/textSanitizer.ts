const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const BIDI_AND_INVISIBLE_RE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u200B\u200D\uFEFF\u00AD]/g;
const COMBINING_MARKS_RE = /\p{Mn}/gu;
const EXCESS_COMBINING_MARKS_RE = /(\p{Mn})\p{Mn}+/gu;
const MULTI_ZWNJ_RE = /\u200C{2,}/g;
const TATWEEL_RE = /\u0640/g;

const PERSIAN_DIGIT_BASE = '۰'.charCodeAt(0);
const ARABIC_DIGIT_BASE = '٠'.charCodeAt(0);

function toAsciiDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - PERSIAN_DIGIT_BASE))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - ARABIC_DIGIT_BASE));
}

/**
 * پاک‌سازی متن نمایشی کاربران (چت جهانی، چت کلن، نام/توضیحات کلن، پیام پین و بیو):
 * - حذف کاراکترهای کنترلی، دستکاری جهت Unicode BiDi و کاراکترهای نامرئی اسپم
 * - محدود کردن علائم ترکیبی پشت‌سرهم (ضد Zalgo)
 * - یکسان‌سازی حروف عربی `ي`/`ك` به فارسی و نیم‌فاصله‌های متوالی
 */
export function sanitizeDisplayText(input: string, maxLen: number): string {
  if (typeof input !== 'string' || maxLen <= 0) return '';

  const cleaned = input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(BIDI_AND_INVISIBLE_RE, '')
    .replace(EXCESS_COMBINING_MARKS_RE, '$1')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(MULTI_ZWNJ_RE, '\u200C')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLen) {
    return cleaned;
  }
  return cleaned.slice(0, maxLen).trim();
}

/**
 * نرمال‌سازی متن برای فیلترهای ضد-فحش و ضد-لینک:
 * - `spaced`: حفظ فاصله و مرز کلمات برای جلوگیری از False Positive روی کلمات عادی
 * - `compact`: حذف تمام فاصله‌ها و نیم‌فاصله‌ها برای کشف لینک‌های دورزده‌شده (`t . m e /`)
 */
export function normalizeForModeration(input: string): { spaced: string; compact: string } {
  if (typeof input !== 'string') {
    return { spaced: '', compact: '' };
  }

  let normalized = input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(BIDI_AND_INVISIBLE_RE, '')
    .replace(TATWEEL_RE, '')
    .replace(COMBINING_MARKS_RE, '')
    .replace(/[يىئ]/g, 'ی')
    .replace(/ؤ/g, 'و')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا');

  normalized = toAsciiDigits(normalized).toLowerCase();

  const spaced = normalized
    .replace(MULTI_ZWNJ_RE, '\u200C')
    .replace(/\s+/g, ' ')
    .trim();

  const compact = spaced.replace(/[\s\u200C]+/g, '');

  return { spaced, compact };
}
