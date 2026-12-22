export const BOT_NAME_CATEGORIES = {
  persianReal: [
    'آرش',
    'سیاوش',
    'امیرحسین',
    'پویا',
    'کیان',
    'نیما',
    'سینا',
    'سهیل',
    'فرهاد',
    'کسری',
    'پارسا',
    'شایان',
    'دانیال',
    'مهدی_۷۸',
    'رضا_ام',
    'نگار',
    'آیلین',
    'سارا_ک',
    'ماهان',
    'عرفان',
    'سپهر',
    'امیرعلی',
    'حسام',
    'پدرام',
  ] as const,
  persianCasualGamer: [
    'تک‌رو',
    'خواب‌آلو',
    'بی‌اعصاب',
    'کمین‌زن',
    'شانس‌بیار',
    'شب‌زنده‌دار',
    'مه‌شکن',
    'سایه‌رو',
    'تیغ‌سرد',
    'خوش‌شانس',
    'آروم‌باش',
    'دیررس',
    'چشم‌گرگ',
    'نفس‌بر',
    'بی‌رحم',
    'کلافه',
  ] as const,
  manhwaNatural: [
    'موریم‌باز',
    'طبقه_صدم',
    'شاگرد_کوه_هوا',
    'ارباب_برج',
    'شمشیر_شمال',
    'سایه‌نشین',
    'دروازه_سرخ',
    'رتبه_اس',
    'تیغه_یخی',
    'کیمیاگر',
    'رستگار',
  ] as const,
  latinHandles: [
    'Reza_x',
    'AmirK',
    'Mamad99',
    'KianPvP',
    'Sina_M',
    'Erfan_021',
    'Aria_GG',
    'Navid_ir',
    'Taha_7',
    'PeymanX',
    'Hosein_m',
    'Milad_k',
    'Soroush',
    'Nima77',
    'Ali_kh',
    'Omid_v',
  ] as const,
} as const;

export const NATURAL_BOT_NAMES: readonly string[] = [
  ...BOT_NAME_CATEGORIES.persianReal,
  ...BOT_NAME_CATEGORIES.persianCasualGamer,
  ...BOT_NAME_CATEGORIES.manhwaNatural,
  ...BOT_NAME_CATEGORIES.latinHandles,
];

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function pickNaturalBotName(
  rng: () => number = Math.random,
  excludeName?: string,
): string {
  const normalizedExclude = excludeName ? normalizeName(excludeName) : '';
  const pool = normalizedExclude
    ? NATURAL_BOT_NAMES.filter((name) => normalizeName(name) !== normalizedExclude)
    : NATURAL_BOT_NAMES;

  const source = pool.length > 0 ? pool : NATURAL_BOT_NAMES;
  const idx = Math.min(source.length - 1, Math.max(0, Math.floor(rng() * source.length)));
  return source[idx] ?? 'آرش';
}
