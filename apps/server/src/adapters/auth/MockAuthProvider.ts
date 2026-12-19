import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { AuthIdentity, IAuthProvider, LoginInput } from './IAuthProvider.js';

const DEFAULT_MOCK_SECRET = 'manhwa-arena-mock-auth-secret-dev';

/**
 * پیاده‌سازی Mock احراز هویت برای توسعه لوکال.
 * بر اساس نام کاربری یک externalUserId یکتا و قطعی تولید می‌کند تا
 * با خروج و ورود مجدد، پیشرفت کاربر حفظ شود.
 */
export class MockAuthProvider implements IAuthProvider {
  public readonly providerName = 'mock';
  private readonly secret: string;

  constructor(secret = process.env.AUTH_SECRET ?? DEFAULT_MOCK_SECRET) {
    this.secret = secret;
  }

  public async authenticate(input: LoginInput): Promise<AuthIdentity> {
    const cleaned = input.username.trim();
    if (cleaned.length < 2 || cleaned.length > 24) {
      throw new Error('INVALID_USERNAME');
    }

    const normalized = cleaned.toLowerCase();
    const hash = createHash('sha256').update(`manhwa_mock:${normalized}`).digest('hex').slice(0, 16);

    return {
      externalUserId: `mock_${hash}`,
      username: cleaned,
      displayName: cleaned,
    };
  }

  public async issueToken(identity: AuthIdentity): Promise<string> {
    const payload = Buffer.from(
      JSON.stringify({
        externalUserId: identity.externalUserId,
        username: identity.username,
        displayName: identity.displayName ?? identity.username,
        iat: Date.now(),
      }),
      'utf8',
    ).toString('base64url');

    const signature = this.sign(payload);
    return `${payload}.${signature}`;
  }

  public async verifyToken(token: string): Promise<AuthIdentity | null> {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;
    if (!payload || !signature) return null;

    const expected = this.sign(payload);
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<AuthIdentity>;
      if (!parsed.externalUserId || !parsed.username) return null;
      return {
        externalUserId: parsed.externalUserId,
        username: parsed.username,
        displayName: parsed.displayName ?? parsed.username,
      };
    } catch {
      return null;
    }
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }
}
