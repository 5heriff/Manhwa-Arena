import { CHARACTERS } from '@manhwa-arena/shared';
import rawDataset from '../data/profanity-fa.json' with { type: 'json' };
import { normalizeForModeration } from './textSanitizer.js';

export interface ProfanityDataset {
  version?: string;
  generatedAt?: string;
  exactWords: string[];
  severeRoots: string[];
  finglishWords: string[];
  allowlist: string[];
}

export interface ProfanityCheckResult {
  isProfane: boolean;
  reason?: string;
}

const INTRA_WORD_SEP_RE = /[.*_\-~`'"+|\\/:;,!?؟،؛()[\]{}<>#%^&=@]+/g;
const LATIN_INTRA_SEP_RE = /[.*_\-~`'"+|\\/:;,?؟،؛()[\]{}<>#%^&=`]+/g;
const NON_LATIN_TOKEN_RE = /[^a-z0-9]/g;
const PERSIAN_LETTERS_ONLY_RE = /^[\u0600-\u06FF]+$/;
const LATIN_LETTERS_ONLY_RE = /^[a-z0-9]+$/;
const PERSIAN_RUNS_RE = /[\u0600-\u06FF]+/g;
const LATIN_LEET_RUNS_RE = /[a-z0-9@$!]+/g;
const REPEAT_CHARS_RE = /(.)\1+/gu;

const PHONETIC_MAP: Readonly<Record<string, string>> = {
  ص: 'س',
  ث: 'س',
  ذ: 'ز',
  ض: 'ز',
  ظ: 'ز',
  ط: 'ت',
  ق: 'غ',
  ح: 'ه',
};

const LEET_MAP: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  '5': 's',
  '$': 's',
  '7': 't',
};

function collapseRepeats(text: string): string {
  return text.replace(REPEAT_CHARS_RE, '$1');
}

function foldPersianPhonetics(text: string): string {
  let out = '';
  for (const ch of text) {
    out += PHONETIC_MAP[ch] ?? ch;
  }
  return out;
}

function decodeLeetspeak(text: string): string {
  let out = '';
  for (const ch of text) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * ادغام *فقط* توالی‌های متشکل از حروف تک‌کاراکتریِ جداشده با فاصله
 * مثال: «ک و ص» -> «کوص»، «ک ی ر» -> «کیر»، «f u c k» -> «fuck»
 * کلمات عادی چندحرفی کنار هم هرگز به هم چسبانده نمی‌شوند.
 */
function mergeSingleCharRuns(tokens: string[]): string[] {
  const merged: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i]!;
    if ([...tok].length === 1) {
      let j = i;
      let buf = '';
      while (j < tokens.length && [...tokens[j]!].length === 1) {
        buf += tokens[j]!;
        j += 1;
      }
      if (j - i >= 2) {
        merged.push(buf);
      }
      i = j;
    } else {
      i += 1;
    }
  }
  return merged;
}

/**
 * استخراج جداکننده‌های داخل کلمه مثل «ک.و.ص» یا «ک*س*ک*ش» یا «f*u*c*k»
 * و ساخت نسخه پیوسته بدون علائم داخل هر توکن
 */
function stripIntraWordSeparators(token: string): string {
  return token.replace(INTRA_WORD_SEP_RE, '');
}

/**
 * موتور هوشمند، ضد-دورزدن و آفلاین تشخیص کلمات رکیک و توهین‌آمیز فارسی و فینگیلیش.
 * تمام مجموعه کلمات و الگوهای Regex یک‌بار هنگام ساخت نمونه (Constructor) پیش‌کامپایل می‌شوند
 * تا بررسی هر پیام زیر ۱ میلی‌ثانیه انجام شود.
 */
export class ProfanityFilter {
  private readonly dataset: ProfanityDataset;
  private customBlockedWords: string[] = [];
  private customAllowedWords: string[] = [];
  private readonly allowlistSet = new Set<string>();
  private readonly allowlistCollapsedSet = new Set<string>();
  private readonly exactSingleWords = new Set<string>();
  private readonly exactPhraseList: string[] = [];
  private readonly finglishSet = new Set<string>();
  private readonly finglishCollapsedSet = new Set<string>();
  private readonly severePersianPatterns: ReadonlyArray<{ label: string; regex: RegExp }>;
  private readonly severeLatinPatterns: ReadonlyArray<{ label: string; regex: RegExp }>;

  constructor(dataset: ProfanityDataset = rawDataset as ProfanityDataset) {
    this.dataset = dataset;

    // ۴. پیش‌کامپایل الگوهای هوشمند فارسی برای ریشه‌های رکیک شدید و مشتقات/پسوندها
    // توجه: قبل از این الگوها همیشه بررسی allowlist انجام می‌شود.
    this.severePersianPatterns = [
      // کص / کوص / کوس / کث / کوث (چه تنها، چه با پسوند) — بدون تطبیق «کس» تنها
      { label: 'kos_explicit', regex: /^کو?[صث](?:کش|خل|مغز|لیس|ننه|مامان|مادر|شعر|شر|ده|خور|ت|ش|م|ی|ها)?$/ },
      { label: 'koos_standalone', regex: /^کوس(?:کش|خل|مغز|لیس|ننه|مامان|مادر|شعر|شر|ده|خور|ت|ش|م|ی|ها)?$/ },
      // ترکیبات قطعی با «کس» (کسکش، کسخل، کسشر، ...) — بدون بلاک کردن «کس» تنها
      { label: 'kos_compound', regex: /^کس(?:کش|خل|مغز|لیس|ننه|مامان|مادر|شعر|شر|ده|خور|پدر|پولی)$/ },
      // کیر + پسوندهای رایج
      { label: 'kir_root', regex: /^کیر(?:م|ت|ش|ی|ها|مون|تون|شون|خر|کلفت|خور|دراز|ناز)?$/ },
      // کون + پسوندهای رایج
      { label: 'koon_root', regex: /^کون(?:ی|ت|ش|ها|مون|تون|شون|کش|ده|گشاد|داده)?$/ },
      // سایر ریشه‌های رکیک شدید فارسی
      { label: 'jende_root', regex: /^(?:مادر|ننه|خواهر|ابجی)?جنده(?:ها|ی|م|ت|ش|خانه|پولی)?$/ },
      { label: 'haroom_root', regex: /^(?:حروم|حرام)(?:زاده|لقمه|ی)(?:ها|ی|م|ت|ش)?$/ },
      { label: 'binamoos_root', regex: /^بیناموس(?:ها|ی|م|ت|ش)?$/ },
      { label: 'pedarsag_root', regex: /^پدر(?:سگ|سوخته|جنده)(?:ها|ی)?$/ },
      { label: 'kesafat_root', regex: /^کثافت(?:ها|ی|م|ت|ش)?$/ },
      { label: 'dayoos_root', regex: /^دیو[ثسص](?:ها|ی|م|ت|ش)?$/ },
      { label: 'jakesh_root', regex: /^جاکش(?:ها|ی|م|ت|ش)?$/ },
      { label: 'lashi_root', regex: /^لاشی(?:ها|ی|م|ت|ش)?$/ },
      { label: 'gayid_root', regex: /^(?:ن)?گایید(?:م|مت|ن|نت|ه|ی|یم|ید|ند)?$/ },
      { label: 'bega_root', regex: /^بگا(?:م|ت|ش|یم|ید|رفت|رفته)?$/ },
      { label: 'goh_root', regex: /^گو?ه(?:ی|م|ت|ش|خور|خوری)?$/ },
      { label: 'kharkosde_root', regex: /^خو?ارک[سص]ده$/ },
    ];

    // ۵. پیش‌کامپایل الگوهای هوشمند فینگیلیش/انگلیسی پس از Leetspeak + Collapsing
    this.severeLatinPatterns = [
      { label: 'en_kos', regex: /^kos(?:kesh|khol|sher|maghz|lis|de|nane|nanat|madar|madaret)?$/ },
      { label: 'en_kir', regex: /^kir(?:am|amto|et|esh|i|khar|kolft)?$/ },
      { label: 'en_koon', regex: /^k[uo]n(?:i|et|esh|t|kesh|dade)?$/ },
      { label: 'en_jende', regex: /^(?:madar|nane|naneh)?jendeh?(?:ha|i)?$/ },
      { label: 'en_haroom', regex: /^har[oa]mzadeh?$/ },
      { label: 'en_binamoos', regex: /^binam[uo]s$/ },
      { label: 'en_fuck', regex: /^(?:mother)?f[uas]ck(?:er|ing|ed|s)?$/ },
      { label: 'en_shit', regex: /^(?:bull)?shit(?:ty|s)?$/ },
      { label: 'en_bitch', regex: /^bitch(?:es|y)?$/ },
      { label: 'en_asshole', regex: /^asshole(?:s)?$/ },
      { label: 'en_pussy', regex: /^pussy$/ },
      { label: 'en_whore', regex: /^whore(?:s)?$/ },
      { label: 'en_dick', regex: /^dick(?:head|s)?$/ },
    ];

    this.rebuild();
  }

  private rebuild(): void {
    this.allowlistSet.clear();
    this.allowlistCollapsedSet.clear();
    this.exactSingleWords.clear();
    this.exactPhraseList.length = 0;
    this.finglishSet.clear();
    this.finglishCollapsedSet.clear();

    // ۱. ساخت Allowlist از دیتاست + نام قهرمانان بازی Manhwa Arena + لیست سفید سفارشی ادمین
    const extraAllowTokens: string[] = [...this.customAllowedWords];
    for (const hero of CHARACTERS) {
      const heroNorm = normalizeForModeration(hero.nameFa).spaced;
      if (heroNorm) {
        extraAllowTokens.push(heroNorm);
        for (const part of heroNorm.split(/[\s\u200C-]+/)) {
          if (part.length >= 2) extraAllowTokens.push(part);
        }
      }
      const sourceNorm = normalizeForModeration(hero.sourceWork).spaced;
      if (sourceNorm) {
        for (const part of sourceNorm.split(/[\s\u200C-]+/)) {
          if (part.length >= 2) extraAllowTokens.push(part);
        }
      }
    }

    for (const raw of [...this.dataset.allowlist, ...extraAllowTokens]) {
      const norm = normalizeForModeration(raw).spaced.replace(/\u200C/g, '');
      if (!norm) continue;
      this.allowlistSet.add(norm);
      this.allowlistCollapsedSet.add(collapseRepeats(norm));
      const noSpace = norm.replace(/\s+/g, '');
      if (noSpace) {
        this.allowlistSet.add(noSpace);
        this.allowlistCollapsedSet.add(collapseRepeats(noSpace));
      }
    }

    const customAllowedSet = new Set<string>();
    for (const raw of this.customAllowedWords) {
      const norm = normalizeForModeration(raw).spaced.replace(/\u200C/g, '');
      if (!norm) continue;
      customAllowedSet.add(norm);
      customAllowedSet.add(collapseRepeats(norm));
      const noSpace = norm.replace(/\s+/g, '');
      if (noSpace) {
        customAllowedSet.add(noSpace);
        customAllowedSet.add(collapseRepeats(noSpace));
      }
    }

    // ۲. کامپایل exactWords پیش‌فرض (رد شدن با allowlist پیش‌فرض و سفارشی)
    for (const raw of [...this.dataset.exactWords, 'کس شعر', 'کس مغز', 'کس ننه', 'کس ده']) {
      const norm = normalizeForModeration(raw).spaced.replace(/\u200C/g, ' ').replace(/\s+/g, ' ').trim();
      if (!norm || norm === 'کس') continue;
      if (this.allowlistSet.has(norm)) continue;

      if (norm.includes(' ')) {
        if (!this.exactPhraseList.includes(norm)) {
          this.exactPhraseList.push(norm);
        }
      } else {
        this.exactSingleWords.add(norm);
      }
    }

    // ۲.۵ کامپایل کلمات لیست سیاه سفارشی ادمین (اولویت بالاتر از dataset.allowlist؛ فقط customAllowedWords غلبه می‌کند)
    for (const raw of this.customBlockedWords) {
      const norm = normalizeForModeration(raw).spaced.replace(/\u200C/g, ' ').replace(/\s+/g, ' ').trim();
      if (!norm) continue;
      const compactNorm = norm.replace(/\s+/g, '');
      if (customAllowedSet.has(norm) || customAllowedSet.has(compactNorm)) continue;

      // حذف از allowlist پیش‌فرض تا checkSinglePersianToken/checkSingleLatinToken آن را رد نکنند
      this.allowlistSet.delete(norm);
      this.allowlistSet.delete(compactNorm);
      this.allowlistCollapsedSet.delete(collapseRepeats(norm));
      this.allowlistCollapsedSet.delete(collapseRepeats(compactNorm));

      if (norm.includes(' ')) {
        if (!this.exactPhraseList.includes(norm)) {
          this.exactPhraseList.push(norm);
        }
      } else {
        this.exactSingleWords.add(norm);
      }

      // اگر کلمه سفارشی لاتین/فینگیلیش بود، به finglishSet هم اضافه شود
      const latinOnly = norm.replace(NON_LATIN_TOKEN_RE, '');
      if (latinOnly && latinOnly.length >= 3 && LATIN_LETTERS_ONLY_RE.test(latinOnly)) {
        if (!customAllowedSet.has(latinOnly)) {
          this.finglishSet.add(latinOnly);
          this.finglishCollapsedSet.add(collapseRepeats(latinOnly));
        }
      }
    }

    // اطمینان از وجود چندکلمه‌ای‌های مهم
    for (const root of this.dataset.severeRoots) {
      const norm = normalizeForModeration(root).spaced.replace(/\u200C/g, ' ').replace(/\s+/g, ' ').trim();
      if (!norm || norm === 'کس') continue;
      if (!norm.includes(' ') && !this.allowlistSet.has(norm)) {
        this.exactSingleWords.add(norm);
      }
    }

    // ۳. کامپایل finglishWords (نسخه اصلی + نسخه فشرده تکرار حروف)
    for (const raw of this.dataset.finglishWords) {
      const norm = normalizeForModeration(raw).compact.replace(NON_LATIN_TOKEN_RE, '');
      if (!norm || norm.length < 3) continue;
      if (this.allowlistSet.has(norm)) continue;
      this.finglishSet.add(norm);
      this.finglishCollapsedSet.add(collapseRepeats(norm));
    }
  }

  public setCustomOverrides(extraBlocked: string[], extraAllowed: string[]): void {
    this.customBlockedWords = Array.isArray(extraBlocked)
      ? [...new Set(extraBlocked.map((w) => String(w ?? '').trim()).filter(Boolean))]
      : [];
    this.customAllowedWords = Array.isArray(extraAllowed)
      ? [...new Set(extraAllowed.map((w) => String(w ?? '').trim()).filter(Boolean))]
      : [];
    this.rebuild();
  }

  public getCustomOverrides(): { blocked: string[]; allowed: string[] } {
    return {
      blocked: [...this.customBlockedWords],
      allowed: [...this.customAllowedWords],
    };
  }

  private isAllowlisted(token: string, collapsed: string): boolean {
    if (this.allowlistSet.has(token)) return true;
    if (collapsed && this.allowlistCollapsedSet.has(collapsed)) return true;
    return false;
  }

  private checkSinglePersianToken(rawToken: string): ProfanityCheckResult {
    const cleaned = stripIntraWordSeparators(rawToken).replace(/\u200C/g, '');
    if (!cleaned || cleaned.length < 2) return { isProfane: false };

    const collapsed = collapseRepeats(cleaned);

    // قاعده ضد خطای کاذب: Allowlist First
    if (this.isAllowlisted(cleaned, collapsed)) {
      return { isProfane: false };
    }

    // تطبیق دقیق O(1) با لیست کلمات رکیک ادغام‌شده
    if (this.exactSingleWords.has(cleaned)) {
      return { isProfane: true, reason: `exact:${cleaned}` };
    }
    if (collapsed !== cleaned && this.exactSingleWords.has(collapsed)) {
      // محافظت مضاعف از کلمه تنهای «کس» و allowlist
      if (!this.isAllowlisted(collapsed, collapsed)) {
        return { isProfane: true, reason: `collapsed_exact:${collapsed}` };
      }
    }

    // بررسی الگوهای ریشه‌ای روی نسخه تمیز و نسخه فشرده‌شده
    for (const candidate of cleaned === collapsed ? [cleaned] : [cleaned, collapsed]) {
      for (const pat of this.severePersianPatterns) {
        if (pat.regex.test(candidate)) {
          return { isProfane: true, reason: `pattern:${pat.label}` };
        }
      }
    }

    // جایگزینی آوایی فارسی (مثلاً کص/کوص -> کس/کوس، ط/ق/ح/ذ/ض/ظ)
    // فقط روی توکن‌هایی که در allowlist نیستند
    const phonetic = foldPersianPhonetics(cleaned);
    const phoneticCollapsed = collapseRepeats(phonetic);

    for (const candidate of phonetic === phoneticCollapsed ? [phonetic] : [phonetic, phoneticCollapsed]) {
      // جلوگیری از بلاک شدن «کس» یا allowlist بعد از phonetic folding
      if (candidate === 'کس' || this.isAllowlisted(candidate, candidate)) {
        continue;
      }
      if (this.exactSingleWords.has(candidate)) {
        return { isProfane: true, reason: `phonetic_exact:${candidate}` };
      }
      for (const pat of this.severePersianPatterns) {
        if (pat.regex.test(candidate)) {
          return { isProfane: true, reason: `phonetic_pattern:${pat.label}` };
        }
      }
    }

    return { isProfane: false };
  }

  private checkSingleLatinToken(rawToken: string): ProfanityCheckResult {
    // حذف جداکننده‌های داخل کلمه مثل f*u*c*k یا k.0.s
    const leetDecoded = decodeLeetspeak(rawToken).replace(NON_LATIN_TOKEN_RE, '');
    if (!leetDecoded || leetDecoded.length < 3) return { isProfane: false };

    const collapsed = collapseRepeats(leetDecoded);

    if (this.isAllowlisted(leetDecoded, collapsed)) {
      return { isProfane: false };
    }

    if (this.finglishSet.has(leetDecoded) || this.finglishCollapsedSet.has(collapsed)) {
      return { isProfane: true, reason: `finglish:${leetDecoded}` };
    }

    for (const candidate of leetDecoded === collapsed ? [leetDecoded] : [leetDecoded, collapsed]) {
      for (const pat of this.severeLatinPatterns) {
        if (pat.regex.test(candidate)) {
          return { isProfane: true, reason: `latin_pattern:${pat.label}` };
        }
      }
    }

    return { isProfane: false };
  }

  private checkToken(token: string): ProfanityCheckResult {
    if (!token) return { isProfane: false };

    // بررسی کلمه کامل فارسی
    const faCandidate = stripIntraWordSeparators(token).replace(/\u200C/g, '');
    if (faCandidate && PERSIAN_LETTERS_ONLY_RE.test(faCandidate)) {
      return this.checkSinglePersianToken(token);
    }

    // بررسی بخش‌های فارسی داخل توکن‌های ترکیبی (مثلاً کص۱، کیر2، جنده😂، کصx)
    if (faCandidate) {
      const faRuns = faCandidate.match(PERSIAN_RUNS_RE);
      if (faRuns) {
        for (const run of faRuns) {
          const res = this.checkSinglePersianToken(run);
          if (res.isProfane) return res;
        }
      }
    }

    // بررسی بخش‌های فینگیلیش / انگلیسی (شامل Leetspeak و توکن‌های ترکیبی با ایموجی/فارسی)
    const stripped = token.replace(LATIN_INTRA_SEP_RE, '');
    const latinRuns = stripped.match(LATIN_LEET_RUNS_RE);
    if (latinRuns) {
      for (const run of latinRuns) {
        const res = this.checkSingleLatinToken(run);
        if (res.isProfane) return res;
      }
    }

    const leetCandidate = decodeLeetspeak(token).replace(NON_LATIN_TOKEN_RE, '');
    if (leetCandidate && LATIN_LETTERS_ONLY_RE.test(leetCandidate)) {
      return this.checkSingleLatinToken(token);
    }

    return { isProfane: false };
  }

  public check(rawText: string): ProfanityCheckResult {
    if (typeof rawText !== 'string' || rawText.length === 0) {
      return { isProfane: false };
    }

    // مرحله ۱: نرمال‌سازی پایه (حذف BiDi، کاراکترهای نامرئی، اعراب، کشیده، یکسان‌سازی عربی/فارسی، ارقام)
    const { spaced } = normalizeForModeration(rawText);
    if (!spaced) return { isProfane: false };

    // تبدیل نیم‌فاصله به فاصله در کپی بررسی عبارت (ضمن حفظ امکان چک کلمه کامل)
    const phraseText = spaced
      .replace(/\u200C/g, ' ')
      .replace(/[.,!?؟،؛:()[\]{}"'<>@#%^&*+=~`|\\/_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // مرحله ۲: توکن‌سازی با حفظ جداکننده‌های داخل کلمه مثل «ک.و.ص» و «f*u*c*k»
    const rawTokens = spaced
      .split(/[\s\u200C]+/)
      .map((t) => t.replace(/^[.,!?؟،؛:()[\]{}"'<>]+|[.,!?؟،؛:()[\]{}"'<>]+$/g, ''))
      .filter(Boolean);

    // بررسی هر توکن به صورت مستقل (همراه با Allowlist First، Elongation، Phonetic و Leetspeak)
    for (const token of rawTokens) {
      const res = this.checkToken(token);
      if (res.isProfane) return res;
    }

    // مرحله ۳: تشخیص فاصله‌گذاری عمدی بین حروف تک‌کاراکتری (مثل «ک و ص» یا «ک ی ر» یا «f u c k»)
    const singleCharTokens = phraseText.split(' ').filter(Boolean);
    const mergedRuns = mergeSingleCharRuns(singleCharTokens);
    for (const merged of mergedRuns) {
      const res = this.checkToken(merged);
      if (res.isProfane) {
        return { isProfane: true, reason: `spaced_${res.reason ?? 'match'}` };
      }
    }

    // مرحله ۴: بررسی عبارت‌های چندکلمه‌ای دقیق (مثل «مادر جنده»، «بی ناموس»، «کوص ننت»، «بی شرففف»، «توله سگگگ»)
    if (phraseText.includes(' ')) {
      const padded = ` ${phraseText} `;
      const paddedCollapsed = ` ${collapseRepeats(phraseText)} `;
      const paddedPhonetic = ` ${collapseRepeats(foldPersianPhonetics(phraseText))} `;
      for (const phrase of this.exactPhraseList) {
        if (padded.includes(` ${phrase} `)) {
          return { isProfane: true, reason: `phrase:${phrase}` };
        }
        const collapsedPhrase = collapseRepeats(phrase);
        if (collapsedPhrase && paddedCollapsed.includes(` ${collapsedPhrase} `)) {
          if (!this.allowlistSet.has(collapsedPhrase)) {
            return { isProfane: true, reason: `collapsed_phrase:${phrase}` };
          }
        }
        const phoneticPhrase = collapseRepeats(foldPersianPhonetics(phrase));
        if (phoneticPhrase !== phrase && paddedPhonetic.includes(` ${phoneticPhrase} `)) {
          // اطمینان از عدم تداخل با کلمات allowlist
          if (!this.allowlistSet.has(phoneticPhrase)) {
            return { isProfane: true, reason: `phonetic_phrase:${phrase}` };
          }
        }
      }
    }

    return { isProfane: false };
  }

  public isProfane(rawText: string): boolean {
    return this.check(rawText).isProfane;
  }
}

export const defaultProfanityFilter = new ProfanityFilter();
