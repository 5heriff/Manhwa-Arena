import { describe, expect, it } from 'vitest';
import { MockAuthProvider } from '../auth/MockAuthProvider.js';
import { MockWalletProvider, type WalletDbClient } from '../wallet/MockWalletProvider.js';

describe('MockAuthProvider', () => {
  it('generates deterministic externalUserId per username and verifies tokens', async () => {
    const auth = new MockAuthProvider('test-secret');
    const a1 = await auth.authenticate({ username: 'Aria' });
    const a2 = await auth.authenticate({ username: '  aria ' });
    expect(a1.externalUserId).toBe(a2.externalUserId);
    expect(a1.externalUserId).toMatch(/^mock_/);

    const token = await auth.issueToken(a1);
    const verified = await auth.verifyToken(token);
    expect(verified?.externalUserId).toBe(a1.externalUserId);
    expect(await auth.verifyToken(`${token}tampered`)).toBeNull();
  });
});

describe('MockWalletProvider idempotency', () => {
  it('does not double-debit when called twice with the same idempotencyKey', async () => {
    let gold = 200;
    const txs = new Map<
      string,
      { id: string; idempotencyKey: string; currency: string; amount: number; balanceAfter: number }
    >();

    const fakeDb: WalletDbClient = {
      user: {
        findUnique: async () => ({ id: 'u1', externalId: 'ext1', gold, crystals: 50 }),
        update: async ({ data }: { data: { gold?: number; crystals?: number } }) => {
          if (typeof data.gold === 'number') gold = data.gold;
          return { id: 'u1', gold, crystals: 50 };
        },
      },
      transaction: {
        findUnique: async ({ where }: { where: { idempotencyKey: string } }) =>
          txs.get(where.idempotencyKey) ?? null,
        create: async ({
          data,
        }: {
          data: {
            idempotencyKey: string;
            currency: string;
            amount: number;
            balanceAfter: number;
          };
        }) => {
          const rec = { id: `tx_${txs.size + 1}`, ...data };
          txs.set(data.idempotencyKey, rec);
          return rec;
        },
      },
      $transaction: async <T>(fn: (tx: WalletDbClient) => Promise<T>) => fn(fakeDb),
    } as unknown as WalletDbClient;

    const wallet = new MockWalletProvider(fakeDb);

    const r1 = await wallet.debit({
      externalUserId: 'ext1',
      currency: 'gold',
      amount: 80,
      idempotencyKey: 'idem_test_1',
      reason: 'test',
    });
    const r2 = await wallet.debit({
      externalUserId: 'ext1',
      currency: 'gold',
      amount: 80,
      idempotencyKey: 'idem_test_1',
      reason: 'test',
    });

    expect(r1.replayed).toBe(false);
    expect(r1.balanceAfter).toBe(120);
    expect(r2.replayed).toBe(true);
    expect(r2.balanceAfter).toBe(120);
    expect(gold).toBe(120);
  });
});
