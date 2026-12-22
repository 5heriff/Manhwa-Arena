import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@manhwa-arena/shared';
import { ProfanityFilter, defaultProfanityFilter } from '../ProfanityFilter.js';

describe('ProfanityFilter', () => {
  const blockedCases: readonly string[] = [
    // انواع نوشتار و دورزدن کص / کوص / کوس
    'کص',
    'کوص',
    'کوس',
    'کووووووص',
    'ک.و.ص',
    'ک*و*ص',
    'کـوص',
    'ک و ص',
    'ک ص',
    'کوصکش',
    'کصکش',
    'کسکش',
    'ک*س*ک*ش',
    'کصخل',
    'کسخل',
    'کوصخل',
    'کسشر',
    'کصشر',
    'کس ننت',
    'کوص ننت',
    // کیر و مشتقات
    'کیر',
    'کییییر',
    'ک.ی.ر',
    'ک ی ر',
    'کیرم',
    'کیرت',
    'کیری',
    // کون و مشتقات
    'کون',
    'کونی',
    'کوووونی',
    // سایر فحش‌های شدید فارسی
    'جنده',
    'ج ن د ه',
    'مادر جنده',
    'مادرجنده',
    'حرومزاده',
    'حرامزاده',
    'بیناموس',
    'بی‌ناموس',
    'پدرسگ',
    'پدر سگ',
    'گاییدم',
    'گاییدمت',
    'نگاییدم',
    'کثافت',
    'دیوث',
    'جاکش',
    'لاشی',
    'گوه',
    'گوه نخور',
    'عن',
    // کاراکترهای نامرئی و BiDi
    'ک\u200Bو\u200Bص',
    'ک\uFEFFی\u00ADر',
    'کِیْر',
    // فینگیلیش و انگلیسی + Leetspeak
    'kos',
    'koos',
    'koooooos',
    'k.o.s',
    'k o s',
    'k0skesh',
    'koskesh',
    'k1r',
    'kiram',
    'koon',
    'k00ni',
    'jende',
    'madarjende',
    'haroomzade',
    'binamoos',
    'fuck',
    'f*u*c*k',
    'f u c k',
    'f@ck',
    'shit',
    'bitch',
    'asshole',
    'pussy',
    'whore',
    'dick',
    // جمله ترکیبی
    'سلام ک*و*ص بازی نکن',
    'تو خیلی کصخل هستی!',
  ];

  it.each(blockedCases)('blocks profanity/evasion: %s', (input) => {
    const result = defaultProfanityFilter.check(input);
    expect(result.isProfane).toBe(true);
    expect(result.reason).toBeTruthy();
  });

  const allowedCases: readonly string[] = [
    'کسی هست بیاد نبرد دوستانه؟',
    'هیچ کس آنلاین نیست',
    'هر کس دوست داره بیاد',
    'کسب کاپ تو این لیگ سخته',
    'کسری بیا کلن ما',
    'کوسه و اژدها',
    'کوشش و تلاش برای برد',
    'کوسن و مبل',
    'یعنی معنی عنوان این چیه؟',
    'لعنت به این باس چقدر سخته',
    'خرید کارت از فروشگاه آخر شب',
    'گوهر و سکه کم دارم',
    'گوهردشت هوا خوبه',
    'تاکسی و عکس و واکسن',
    'کونگ فو و سکونت',
    'کونگ‌فو کار می‌کنم',
    'مسکونی و تاکنون',
    'دختر خوب و مخرب نیست',
    'تخمین و تخم‌مرغ',
    'اکسیژن و پاکسازی',
    'تکست و کلاس و کلاسیک',
    'پیگیر تورنمنت موریم هستم',
    'اکانت کلن کاپ کمبو سینرژی باس لول',
    'مانهوا مورد علاقه‌ام عالیه',
    'سلام به همه بازیکنان آرنا',
  ];

  it.each(allowedCases)('does NOT flag normal Persian sentence: %s', (input) => {
    const result = defaultProfanityFilter.check(input);
    expect(result.isProfane).toBe(false);
  });

  it('never flags any hero name from CHARACTERS catalog', () => {
    for (const hero of CHARACTERS) {
      expect(defaultProfanityFilter.isProfane(hero.nameFa)).toBe(false);
      expect(defaultProfanityFilter.isProfane(hero.sourceWork)).toBe(false);
    }
  });

  it('runs under 1ms per message on average', () => {
    const samples = [...blockedCases.slice(0, 20), ...allowedCases.slice(0, 20)];
    // warmup
    for (const s of samples) {
      defaultProfanityFilter.check(s);
    }

    const iterations = 1000;
    const start = performance.now();
    for (let i = 0; i < iterations; i += 1) {
      defaultProfanityFilter.check(samples[i % samples.length]!);
    }
    const elapsedMs = performance.now() - start;
    const avgMs = elapsedMs / iterations;
    expect(avgMs).toBeLessThan(1);
  });

  it.each([
    'کص۱',
    'کیر2',
    'جنده😂',
    'کصx',
    'کؤص',
    'بی شرففف',
    'توله سگگگ',
    'اب کیر',
    'بکیرم',
    'کس شعر',
    'کس مغز',
    'کس ننه',
    'کس ده',
    'hello😂f@ck',
    'سلام😂k!r',
    'تستf$ck',
  ])('blocks mixed-token, hamza, and elongated bypass: %s', (input) => {
    expect(defaultProfanityFilter.isProfane(input)).toBe(true);
  });

  it.each(['آنی', 'پشمام', 'خنگ', 'نامرد'])(
    'does NOT false-positive on removed words: %s',
    (input) => {
      expect(defaultProfanityFilter.isProfane(input)).toBe(false);
    },
  );

  it('lets customBlockedWords override default allowlist unless customAllowedWords allows it', () => {
    const customFilter = new ProfanityFilter();
    expect(customFilter.isProfane('کلن')).toBe(false);

    customFilter.setCustomOverrides(['کلن'], []);
    expect(customFilter.isProfane('کلن')).toBe(true);

    customFilter.setCustomOverrides(['کلن'], ['کلن']);
    expect(customFilter.isProfane('کلن')).toBe(false);
  });
});
