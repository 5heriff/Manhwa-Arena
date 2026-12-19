export interface AuthIdentity {
  externalUserId: string;
  username: string;
  displayName?: string;
}

export interface LoginInput {
  username: string;
  credential?: string;
}

/**
 * آداپتور احراز هویت (Mock -> Kronko).
 * سرویس‌های هسته بازی فقط از این اینترفیس استفاده می‌کنند تا در زمان اتصال
 * به کرونکو نیازی به تغییر منطق بازی نباشد.
 */
export interface IAuthProvider {
  readonly providerName: string;
  authenticate(input: LoginInput): Promise<AuthIdentity>;
  verifyToken(token: string): Promise<AuthIdentity | null>;
  issueToken(identity: AuthIdentity): Promise<string>;
}
