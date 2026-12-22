import { describe, expect, it } from 'vitest';
import { containsBlockedWord, GlobalChatService } from '../../services/GlobalChatService.js';
import { normalizeForModeration, sanitizeDisplayText } from '../textSanitizer.js';
import type { PrismaClient } from '@prisma/client';

describe('textSanitizer', () => {
  it('strips BiDi overrides, invisible spam chars, and control characters', () => {
    const dirty = 'سلام\u202Eدور\u2066خوردن\u2069\u200E\u200F\u200B\u200D\uFEFF\u00AD\u0007دنیا';
    const clean = sanitizeDisplayText(dirty, 200);
    expect(clean).toBe('سلامدورخوردن دنیا');
    expect(clean).not.toMatch(/[\u202A-\u202E\u2066-\u2069\u200E\u200F\u200B\u200D\uFEFF\u00AD\u0000-\u001F]/);
  });

  it('prevents Zalgo combining mark stacking and normalizes Arabic ي/ك and ZWNJ', () => {
    const zalgo = 'س\u064E\u064F\u0650\u0651\u0652لام كي\u200C\u200C\u200Cف';
    const clean = sanitizeDisplayText(zalgo, 200);
    expect(clean).toBe('س\u064Eلام کی\u200Cف');
    expect(clean).not.toMatch(/\p{Mn}{2,}/u);
  });

  it('normalizes digits, Arabic letters, and builds spaced/compact moderation forms', () => {
    const mod = normalizeForModeration('h t t p s : / / t . m e / اختبار ۱۲۳٤');
    expect(mod.compact).toBe('https://t.me/اختبار1234');
    expect(mod.spaced).toBe('h t t p s : / / t . m e / اختبار 1234');
  });

  it('catches bypassed profanity with Arabic ي/ك or artificial spacing while allowing normal Persian words', () => {
    // کلمات نامناسب با ي/ك و فاصله‌گذاری مصنوعی باید شناسایی شوند
    expect(containsBlockedWord('كير')).toBe(true);
    expect(containsBlockedWord('ک ی ر')).toBe(true);
    expect(containsBlockedWord('کـیـر')).toBe(true);
    expect(containsBlockedWord('f u c k')).toBe(true);

    // کلمات عادی فارسی نباید مسدود شوند (False Positive ممنوع)
    expect(containsBlockedWord('یعنی چه؟')).toBe(false);
    expect(containsBlockedWord('معنی این کلمه چیست؟')).toBe(false);
    expect(containsBlockedWord('عنوان کلن خیلی خوب است')).toBe(false);
    expect(containsBlockedWord('لعنت به این باس سخت')).toBe(false);
    expect(containsBlockedWord('گوهر ارزشمند آرنا')).toBe(false);
  });

  it('blocks bypassed links like t . m e / and d i s c o r d . g g in GlobalChatService', async () => {
    const user = {
      id: 'u1',
      username: 'آرش',
      playerTag: 'AAAA',
      trophies: 1000,
      equippedFrameId: 'frame_default',
      titleId: 'title_rookie',
      chatStyleId: 'chat_default',
      chatMutedUntil: null,
      cosmetics: [],
      clanMembership: null,
    };
    const prisma = {
      user: {
        findUnique: async () => user,
        update: async () => user,
      },
    } as unknown as PrismaClient;

    let now = 1_000_000;
    const chat = new GlobalChatService(prisma, { now: () => now });
    chat.joinRoom('u1');

    await expect(chat.sendMessage('u1', { content: 'بیا اینجا t . m e / arena' })).rejects.toThrow(
      /لینک/,
    );
    now += 10_000;
    await expect(chat.sendMessage('u1', { content: 'h t t p s : / / evil.example' })).rejects.toThrow(
      /لینک/,
    );
    now += 10_000;
    await expect(chat.sendMessage('u1', { content: 'd i s c o r d . g g / abc' })).rejects.toThrow(
      /سکوت|لینک/,
    );
  });
});
