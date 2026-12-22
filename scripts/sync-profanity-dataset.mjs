#!/usr/bin/env node
/**
 * همگام‌سازی و ساخت دیتاست محلی فیلتر کلمات رکیک و توهین‌آمیز فارسی/فینگیلیش
 * خروجی: apps/server/src/data/profanity-fa.json
 *
 * اجرا: pnpm profanity:sync
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'apps', 'server', 'src', 'data', 'profanity-fa.json');

const SOURCES = [
  {
    name: 'amirshnll/Persian-Swear-Words',
    url: 'https://raw.githubusercontent.com/amirshnll/Persian-Swear-Words/master/data.json',
    type: 'json',
  },
  {
    name: 'LDNOOBW/fa',
    url: 'https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/master/fa',
    type: 'text',
  },
];

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const BIDI_AND_INVISIBLE_RE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u200B\u200D\uFEFF\u00AD]/g;
const COMBINING_MARKS_RE = /\p{Mn}/gu;
const TATWEEL_RE = /\u0640/g;
const MULTI_ZWNJ_RE = /\u200C{2,}/g;

const PERSIAN_DIGIT_BASE = '۰'.charCodeAt(0);
const ARABIC_DIGIT_BASE = '٠'.charCodeAt(0);

function toAsciiDigits(text) {
  return text
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - PERSIAN_DIGIT_BASE))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - ARABIC_DIGIT_BASE));
}

function normalizeWord(input) {
  if (typeof input !== 'string') return '';
  return toAsciiDigits(
    input
      .replace(CONTROL_CHARS_RE, ' ')
      .replace(BIDI_AND_INVISIBLE_RE, '')
      .replace(TATWEEL_RE, '')
      .replace(COMBINING_MARKS_RE, '')
      .replace(/[يىئ]/g, 'ی')
      .replace(/ؤ/g, 'و')
      .replace(/ك/g, 'ک')
      .replace(/ة/g, 'ه')
      .replace(/[أإآ]/g, 'ا'),
  )
    .toLowerCase()
    .replace(MULTI_ZWNJ_RE, '\u200C')
    .replace(/\u200C/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNoisyWord(word) {
  if (!word) return true;
  const compact = word.replace(/\s+/g, '');
  // حذف کلمات تک‌کاراکتری و خیلی کوتاه/پرنویز
  if (compact.length < 2) return true;
  // حذف رشته‌های فقط عدد یا علامت
  if (!/[\p{L}]/u.test(compact)) return true;
  // حذف کلمات غیرعادی با کاراکترهای خیلی زیاد
  if (word.length > 40) return true;
  return false;
}

const BASE_ALLOWLIST = [
  // کلمات دارای هم‌پوشانی ظاهری یا آوایی با ریشه‌های حساس
  'کس',
  'کسی',
  'کسانی',
  'کسان',
  'کسب',
  'کسری',
  'کسر',
  'کسل',
  'کوسه',
  'کوشش',
  'کوشا',
  'کوسن',
  'تاکسی',
  'اکسیژن',
  'عکس',
  'عکاسی',
  'عکاس',
  'واکسن',
  'واکسیناسیون',
  'پاکسازی',
  'پاکساز',
  'تکس',
  'تکست',
  'کلاس',
  'کلاسیک',
  'مکس',
  'فکس',
  'لکس',
  'اکس',
  'پیکس',
  'رکس',
  'بکس',
  'دکس',
  'یعنی',
  'معنی',
  'معنا',
  'معنایی',
  'عنوان',
  'عناوین',
  'لعنت',
  'لعنتی',
  'گوهر',
  'گوهردشت',
  'گوهرشاد',
  'خرید',
  'خریدار',
  'خریداری',
  'آخر',
  'آخری',
  'آخرین',
  'دختر',
  'دخترم',
  'دختران',
  'مخرب',
  'تخمین',
  'تخم‌مرغ',
  'تخم مرغ',
  'کونگ‌فو',
  'کونگ فو',
  'کونگفو',
  'تاکنون',
  'مسکونی',
  'سکونت',
  'سکونتگاه',
  'کیران',
  'تکیر',
  'پیگیر',
  'پیگیری',
  'دستگیر',
  'درگیر',
  'دلگیر',
  'تگیر',
  'مگس',
  'نرگس',
  'بورس',
  'ترس',
  'درس',
  'پرس',
  'سرس',
  'پارس',
  'فارس',
  'عروس',
  'خروس',
  'فانوس',
  'ناموس',
  'اقیانوس',
  'کابوس',
  'جاسوس',
  'ملوس',
  'چاقو',
  'عنکبوت',
  'عنصر',
  'عناصر',
  'عنایت',
  'معنوی',
  'معدن',
  'معدنی',
  'گاو',
  'شتر',
  'کثیف',
  'اشک',
  'تکویر',
  'فکیر',
  'لکیر',
  'شیر',
  'سیر',
  'تیر',
  'پیر',
  'دیر',
  'گیر',
  'میر',
  'نیر',
  'زیر',
  // واژگان رایج بازی Manhwa Arena
  'سکه',
  'اکانت',
  'کلن',
  'کاپ',
  'کمبو',
  'سینرژی',
  'باس',
  'لول',
  'تورنمنت',
  'موریم',
  'مانهوا',
  'آرنا',
  'لیگ',
  'شکارچی',
  'کریستال',
  'پیشنهاد',
  'صندوقچه',
  'بتل‌پس',
  'نبرد',
  'دوستانه',
  'آنلاین',
  'آفلاین',
];

// کلماتی که حتی اگر در دیتاست‌های خارجی باشند نباید به صورت exactWords بلاک شوند
// (مثلاً «کس» تنها که در «هیچ کس» و «هر کس» رایج است، یا «لعنت»)
const EXTERNAL_EXCLUSIONS = new Set([
  'کس',
  'خر',
  'سگ',
  'گاو',
  'بیشعور', // optional? Keep or allow; user didn't list it as excluded
  'لعنت',
  'لعنتی',
  'بمیر',
  'مرگ',
  'عوضی',
  'احمق',
  'نفهم',
  'نادان',
  'تنبل',
  'زشت',
  'بیسواد',
  'چاق',
  'لاغر',
  'ترسو',
  'دروغگو',
  'تخم',
  'سینه',
  'باسن',
  'آلت',
  'شاش',
  'گوز',
  'زر',
  'زرشک',
  'پفیوز',
  // واژه‌های عادی، قومی یا پرفالس‌پازیتیو موجود در دیتاست‌های متن‌باز
  'ان',
  'اسب',
  'اسبی',
  'بدبخت',
  'برهنه',
  'بکن',
  'بمال',
  'پریود',
  'ترک',
  'تجاوز',
  'جنسی',
  'جوون',
  'حیوانی',
  'خز',
  'خفه',
  'دکل',
  'دلقک',
  'داف',
  'داف ناز',
  'دوست پسر',
  'دوست دختر',
  'رشتی',
  'ساک',
  'سوپر',
  'شهوت',
  'عرب',
  'قرتی',
  'کردن',
  'کردنی',
  'کرم',
  'کلفت',
  'گشاد',
  'گوسفند',
  'لر',
  'لش',
  'انی',
  'پشمام',
  'خنگ',
  'لخت',
  'ماچ',
  'ماچ کردنی',
  'مشروب',
  'نامرد',
  'هیز',
  'زنا',
  'ظنا',
  'سگی',
  'گاوی',
  'خری',
  'منی',
  'بچه',
]);

// حذف برخی موارد بالا از exclusions که واقعاً توهین مستقیم محسوب می‌شوند تا پوشش دقیق بماند
EXTERNAL_EXCLUSIONS.delete('پفیوز');
EXTERNAL_EXCLUSIONS.delete('بیشعور');
EXTERNAL_EXCLUSIONS.delete('عوضی');

const BASE_EXACT_WORDS = [
  'کص',
  'کوص',
  'کوس',
  'کسکش',
  'کصکش',
  'کوصکش',
  'کسخل',
  'کصخل',
  'کوصخل',
  'کسشر',
  'کصشر',
  'کوصشر',
  'کسشعر',
  'کصشعر',
  'کوصشعر',
  'کسلیس',
  'کصلیس',
  'کسمغز',
  'کصمغز',
  'کس شعر',
  'کس مغز',
  'کس ننه',
  'کس ده',
  'کسننه',
  'کصننه',
  'کیر',
  'کیرم',
  'کیرت',
  'کیرش',
  'کیری',
  'کیرخر',
  'کون',
  'کونی',
  'کونت',
  'کونش',
  'کونکش',
  'کونده',
  'کونگشاد',
  'جنده',
  'مادرجنده',
  'ننه جنده',
  'جنده‌خانه',
  'جنده خانه',
  'حرومزاده',
  'حرامزاده',
  'حروم‌زاده',
  'حرام‌زاده',
  'بیناموس',
  'بی‌ناموس',
  'بی ناموس',
  'بی‌شرف',
  'بیشرف',
  'پدرسگ',
  'پدر سگ',
  'پدرسوخته',
  'پدر سوخته',
  'مادرقهوه',
  'مادرقهبه',
  'قهوه',
  'قهبه',
  'دیوث',
  'دیاث',
  'جاکش',
  'جقی',
  'جق',
  'لاشی',
  'کثافت',
  'گوه',
  'گه',
  'عن',
  'عنتر',
  'گاییدم',
  'گاییدمت',
  'گاییده',
  'گاییدن',
  'گاییدنت',
  'گایید',
  'نگاییدم',
  'نگایید',
  'بگا',
  'بگام',
  'بگات',
  'گاییده شده',
  'تخمی',
  'تخمم',
  'تخمت',
  'تخمش',
  'کیرم دهنت',
  'خفه شو',
  'سیکتیر',
  'سیکیم',
  'کص ننت',
  'کس ننت',
  'کوص ننت',
  'کوس ننت',
  'کس مادرت',
  'کص مادرت',
  'کوص مادرت',
  'مادرتو',
  'خاهرتو',
  'خواهرتو',
  'ننتو',
  'زنتو',
  'ابجی جنده',
  'آبجی جنده',
  'فاحشه',
  'هرزه',
  'کونی‌زاده',
  'ولدزنا',
  'ولد زنا',
  'پفیوز',
  'شاشو',
  'مفعول',
  'قرمساق',
  'قرومساق',
  'کله کیری',
  'کیرکلفت',
  'خارکسده',
  'خارکصده',
  'خوارکصده',
  'خوارکسده',
  'کسده',
  'کصده',
  'کوصده',
  'پدرجنده',
  'جق‌زن',
  'ساک بزن',
  'ساکر',
  'کیرخور',
  'گوهخور',
  'گه‌خور',
  'گهخور',
  'گوه نخور',
  'گه نخور',
  'توله سگ',
  'حرومی',
  'حرامی',
];

const SEVERE_ROOTS = [
  'کص',
  'کوص',
  'کوس',
  'کسکش',
  'کصکش',
  'کوصکش',
  'کسخل',
  'کصخل',
  'کوصخل',
  'کسشر',
  'کصشر',
  'کسشعر',
  'کصشعر',
  'کسلیس',
  'کصلیس',
  'کسمغز',
  'کصمغز',
  'کسده',
  'کصده',
  'کوصده',
  'خارکسده',
  'خارکصده',
  'کیر',
  'کون',
  'جنده',
  'مادرجنده',
  'حرومزاده',
  'حرامزاده',
  'بیناموس',
  'پدرسگ',
  'کثافت',
  'دیوث',
  'جاکش',
  'لاشی',
  'گایید',
  'نگایید',
  'گوه',
];

const FINGLISH_WORDS = [
  // فارسی فینگیلیش
  'kos',
  'koos',
  'koss',
  'koskesh',
  'koskhol',
  'kossher',
  'kosmaghz',
  'koslis',
  'kosde',
  'kharkosde',
  'kharkose',
  'kosnane',
  'kosnanat',
  'kosmadar',
  'kosmadaret',
  'koon',
  'kun',
  'kooni',
  'kuni',
  'koont',
  'koonkesh',
  'koondade',
  'kir',
  'kiri',
  'kiram',
  'kiramto',
  'kiret',
  'kiresh',
  'kirikhar',
  'kirkolft',
  'jende',
  'jendeh',
  'jendekhone',
  'madarjende',
  'madarjendeh',
  'nanehjende',
  'nanejende',
  'haroomzade',
  'haromzade',
  'haramzade',
  'haroomzadeh',
  'haramzadeh',
  'binamoos',
  'binamus',
  'bisharaf',
  'pedarsag',
  'pedarsookhte',
  'pedarsukhte',
  'goh',
  'gooh',
  'gohnkhor',
  'gohnakhor',
  'dayous',
  'dayus',
  'dayooth',
  'jakesh',
  'jaakesh',
  'lashi',
  'laashi',
  'kesafat',
  'gah',
  'gayidam',
  'gayid',
  'gaeedam',
  'begam',
  'bega',
  'nagayidam',
  'siktir',
  'sikim',
  'tokhmi',
  'tokhmam',
  'jagh',
  'jaghi',
  'pofioz',
  'pofiuz',
  'fahshe',
  'ghahbe',
  'ghahebe',
  'madarghahbe',
  'valadezena',
  // انگلیسی رایج بین گیمرها
  'fuck',
  'fucker',
  'fucking',
  'fucked',
  'motherfucker',
  'mofo',
  'shit',
  'bullshit',
  'shitty',
  'bitch',
  'sonofabitch',
  'asshole',
  'dick',
  'dickhead',
  'cock',
  'cocksucker',
  'pussy',
  'cunt',
  'whore',
  'slut',
  'bastard',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'wanker',
  'twat',
  'prick',
  'stfu',
  'kys',
];

async function fetchSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'manhwa-arena-profanity-sync/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    if (source.type === 'json') {
      const json = await res.json();
      if (Array.isArray(json)) return json.map(String);
      if (json && typeof json === 'object') {
        if (Array.isArray(json.word)) return json.word.map(String);
        if (Array.isArray(json.words)) return json.words.map(String);
        return Object.values(json).flat().map(String);
      }
      return [];
    }
    const text = await res.text();
    return text.split(/\r?\n/);
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const allowlistSet = new Set(BASE_ALLOWLIST.map(normalizeWord).filter(Boolean));
  const exactSet = new Set(BASE_EXACT_WORDS.map(normalizeWord).filter((w) => w && !isNoisyWord(w)));
  const finglishSet = new Set(FINGLISH_WORDS.map(normalizeWord).filter((w) => w && !isNoisyWord(w)));
  const severeRootSet = new Set(SEVERE_ROOTS.map(normalizeWord).filter(Boolean));

  const sourceResults = [];

  for (const source of SOURCES) {
    try {
      const rawWords = await fetchSource(source);
      let added = 0;
      let skipped = 0;
      for (const raw of rawWords) {
        const word = normalizeWord(raw);
        if (isNoisyWord(word)) {
          skipped += 1;
          continue;
        }
        if (allowlistSet.has(word) || EXTERNAL_EXCLUSIONS.has(word)) {
          skipped += 1;
          continue;
        }
        if (/^[a-z0-9\s-]+$/.test(word)) {
          const compact = word.replace(/\s+/g, '');
          if (compact.length >= 3 && !finglishSet.has(compact)) {
            finglishSet.add(compact);
            added += 1;
          }
          continue;
        }
        if (!exactSet.has(word)) {
          exactSet.add(word);
          added += 1;
        }
      }
      sourceResults.push({
        name: source.name,
        url: source.url,
        status: 'ok',
        fetched: rawWords.length,
        added,
        skipped,
      });
      console.log(`[OK] ${source.name}: fetched=${rawWords.length}, added=${added}, skipped=${skipped}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sourceResults.push({
        name: source.name,
        url: source.url,
        status: 'failed',
        error: msg,
        fetched: 0,
        added: 0,
        skipped: 0,
      });
      console.warn(`[WARN] ${source.name} download failed: ${msg}`);
    }
  }

  // اطمینان نهایی از نبودن کلمات allowlist داخل exactWords
  for (const allowed of allowlistSet) {
    if (allowed === 'قهوه') continue;
    exactSet.delete(allowed);
  }
  // حذف کلمه تکی «کس» از exactWords (فقط ترکیبات/پسوندهای رکیک و نوشتار کص/کوص/کوس)
  exactSet.delete('کس');
  // حذف «قهوه» از exactWords چون در فارسی نوشیدنی عادی است (فقط مادرقهوه/مادرقهبه بماند)
  exactSet.delete('قهوه');

  const dataset = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    sources: sourceResults,
    exactWords: [...exactSet].sort((a, b) => a.localeCompare(b, 'fa')),
    severeRoots: [...severeRootSet].sort((a, b) => a.localeCompare(b, 'fa')),
    finglishWords: [...finglishSet].sort(),
    allowlist: [...allowlistSet].sort((a, b) => a.localeCompare(b, 'fa')),
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(dataset, null, 2) + '\n', 'utf8');

  console.log(`\nSaved dataset to: ${OUTPUT_PATH}`);
  console.log(
    `Counts -> exactWords: ${dataset.exactWords.length}, severeRoots: ${dataset.severeRoots.length}, finglishWords: ${dataset.finglishWords.length}, allowlist: ${dataset.allowlist.length}`,
  );
}

main().catch((err) => {
  console.error('[FATAL] sync-profanity-dataset failed:', err);
  process.exit(1);
});
