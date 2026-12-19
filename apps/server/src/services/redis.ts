import { Redis } from 'ioredis';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

export class RedisService {
  private client: Redis | null = null;
  private connected = false;

  public connect(): Redis | null {
    if (this.client) return this.client;

    try {
      const client = new Redis(REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 500, 2000)),
      });

      client.on('ready', () => {
        this.connected = true;
      });
      client.on('close', () => {
        this.connected = false;
      });
      client.on('error', () => {
        this.connected = false;
      });

      void client.connect().catch(() => {
        this.connected = false;
      });

      this.client = client;
      return client;
    } catch {
      this.connected = false;
      return null;
    }
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public async setQueueSnapshot(entries: unknown[]): Promise<void> {
    if (!this.client || !this.connected) return;
    try {
      await this.client.set('manhwa:matchmaking:queue', JSON.stringify(entries), 'EX', 60);
    } catch {
      // Redis optional fallback
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    } finally {
      this.client = null;
      this.connected = false;
    }
  }
}

export const redisService = new RedisService();
