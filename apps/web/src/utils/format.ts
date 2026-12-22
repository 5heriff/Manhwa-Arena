const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * تبدیل تمام ارقام انگلیسی/عربی یک رشته یا عدد به ارقام فارسی (۰-۹).
 */
export function toFaDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

/**
 * فرمت‌کردن عدد با جداکننده هزارگان فارسی و ارقام یکدست فارسی.
 */
export function formatFaNumber(value: number): string {
  if (!Number.isFinite(value)) return '۰';
  return toFaDigits(value.toLocaleString('fa-IR'));
}
