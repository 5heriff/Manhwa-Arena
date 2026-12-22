import type {
  DailyQuestDTO,
  DailyQuestsResponseDTO,
  MatchMode,
  QuestType,
  SeasonPassProgressDTO,
  UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { BattlePassService } from './BattlePassService.js';
import type { EconomyService } from './EconomyService.js';

export interface QuestTemplateDef {
  questType: QuestType;
  titleFa: string;
  descriptionFa: string;
  icon: string;
  targetValue: number;
  rewardGold: number;
  rewardPassXp: number;
}

export const DAILY_QUEST_POOL: readonly QuestTemplateDef[] = [
  {
    questType: 'WIN_MATCHES',
    titleFa: 'فاتح آرنا',
    descriptionFa: 'در مبارزات پیروز شوید.',
    icon: 'swords',
    targetValue: 2,
    rewardGold: 100,
    rewardPassXp: 60,
  },
  {
    questType: 'CAST_ULTIMATES',
    titleFa: 'بیداری سایه‌ها',
    descriptionFa: 'مهارت نهایی (Ultimate) اجرا کنید.',
    icon: 'lightning',
    targetValue: 3,
    rewardGold: 90,
    rewardPassXp: 50,
  },
  {
    questType: 'DEAL_DAMAGE',
    titleFa: 'طوفان ضربات',
    descriptionFa: 'مجموع دمیج وارد شده به دشمنان.',
    icon: 'flame',
    targetValue: 2500,
    rewardGold: 95,
    rewardPassXp: 55,
  },
  {
    questType: 'UPGRADE_CARD',
    titleFa: 'تقویت قهرمان',
    descriptionFa: 'یک قهرمان را ارتقا دهید.',
    icon: 'upgrade',
    targetValue: 1,
    rewardGold: 80,
    rewardPassXp: 45,
  },
  {
    questType: 'PLAY_PVE',
    titleFa: 'چالش برج',
    descriptionFa: 'یک مرحله از برج چالش را بازی کنید.',
    icon: 'tower',
    targetValue: 1,
    rewardGold: 85,
    rewardPassXp: 50,
  },
] as const;

const QUEST_META_BY_TYPE = new Map<QuestType, QuestTemplateDef>(
  DAILY_QUEST_POOL.map((q) => [q.questType, q]),
);

export function getEndOfUtcDay(now = new Date()): Date {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0),
  );
  return end;
}

export function pickDailyQuests(
  count = 3,
  rng: () => number = Math.random,
): QuestTemplateDef[] {
  const pool = [...DAILY_QUEST_POOL];
  const picked: QuestTemplateDef[] = [];
  const targetCount = Math.min(count, pool.length);
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor(rng() * pool.length);
    const [item] = pool.splice(idx, 1);
    if (item) picked.push(item);
  }
  return picked;
}

export function toDailyQuestDTO(row: {
  id: string;
  questType: string;
  targetValue: number;
  progress: number;
  rewardGold: number;
  rewardPassXp: number;
  claimed: boolean;
  expiresAt: Date;
}): DailyQuestDTO {
  const meta = QUEST_META_BY_TYPE.get(row.questType as QuestType);
  const progress = Math.min(row.targetValue, Math.max(0, row.progress));
  const completed = progress >= row.targetValue;
  return {
    id: row.id,
    questType: row.questType as QuestType,
    titleFa: meta?.titleFa ?? row.questType,
    descriptionFa: meta?.descriptionFa ?? '',
    icon: meta?.icon ?? 'scroll',
    targetValue: row.targetValue,
    progress,
    rewardGold: row.rewardGold,
    rewardPassXp: row.rewardPassXp,
    claimed: row.claimed,
    completed,
    canClaim: completed && !row.claimed,
    expiresAt: row.expiresAt.toISOString(),
  };
}

export interface ClaimQuestResult {
  quest: DailyQuestDTO;
  goldEarned: number;
  passXpEarned: number;
  battlePassProgress: SeasonPassProgressDTO;
  quests: DailyQuestsResponseDTO;
  profile: UserProfileDTO;
}

export class QuestService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly battlePassService: BattlePassService;
  private readonly economyService: EconomyService;

  constructor(
    prisma: PrismaClient,
    wallet: IWalletProvider,
    battlePassService: BattlePassService,
    economyService: EconomyService,
  ) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.battlePassService = battlePassService;
    this.economyService = economyService;
  }

  public async ensureDailyQuests(userId: string, now = new Date()): Promise<DailyQuestDTO[]> {
    const active = await this.prisma.dailyQuest.findMany({
      where: {
        userId,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (active.length > 0) {
      return active.map(toDailyQuestDTO);
    }

    const expiresAt = getEndOfUtcDay(now);
    const chosen = pickDailyQuests(3);

    await this.prisma.dailyQuest.createMany({
      data: chosen.map((tpl) => ({
        userId,
        questType: tpl.questType,
        targetValue: tpl.targetValue,
        progress: 0,
        rewardGold: tpl.rewardGold,
        rewardPassXp: tpl.rewardPassXp,
        claimed: false,
        expiresAt,
      })),
    });

    const created = await this.prisma.dailyQuest.findMany({
      where: { userId, expiresAt: { gt: now } },
      orderBy: { createdAt: 'asc' },
    });
    return created.map(toDailyQuestDTO);
  }

  public async getDailyQuests(userId: string, now = new Date()): Promise<DailyQuestsResponseDTO> {
    const quests = await this.ensureDailyQuests(userId, now);
    const expiresAt = quests[0]?.expiresAt ?? getEndOfUtcDay(now).toISOString();
    const claimableCount = quests.filter((q) => q.canClaim).length;
    return {
      quests,
      expiresAt,
      claimableCount,
    };
  }

  public async incrementQuestProgress(
    userId: string,
    deltas: Partial<Record<QuestType, number>>,
    now = new Date(),
  ): Promise<void> {
    const entries = (Object.entries(deltas) as Array<[QuestType, number | undefined]>).filter(
      ([, v]) => typeof v === 'number' && v > 0,
    );
    if (entries.length === 0) return;

    await this.ensureDailyQuests(userId, now);
    const active = await this.prisma.dailyQuest.findMany({
      where: {
        userId,
        claimed: false,
        expiresAt: { gt: now },
      },
    });

    for (const quest of active) {
      const delta = deltas[quest.questType as QuestType];
      if (!delta || delta <= 0) continue;
      if (quest.progress >= quest.targetValue) continue;
      const nextProgress = Math.min(quest.targetValue, quest.progress + Math.floor(delta));
      if (nextProgress !== quest.progress) {
        await this.prisma.dailyQuest.update({
          where: { id: quest.id },
          data: { progress: nextProgress },
        });
      }
    }
  }

  public async recordMatchStats(
    userId: string,
    stats: {
      won: boolean;
      mode: MatchMode;
      ultimatesCast: number;
      damageDealt: number;
    },
    now = new Date(),
  ): Promise<void> {
    if (stats.mode === 'friendly' || stats.mode === 'tournament' || stats.mode === 'practice') return;
    const deltas: Partial<Record<QuestType, number>> = {};
    if (stats.won) {
      deltas.WIN_MATCHES = 1;
    }
    if (stats.ultimatesCast > 0) {
      deltas.CAST_ULTIMATES = stats.ultimatesCast;
    }
    if (stats.damageDealt > 0) {
      deltas.DEAL_DAMAGE = stats.damageDealt;
    }
    if (stats.mode === 'pve') {
      deltas.PLAY_PVE = 1;
    }
    await this.incrementQuestProgress(userId, deltas, now);
  }

  public async recordCardUpgrade(userId: string, now = new Date()): Promise<void> {
    await this.incrementQuestProgress(userId, { UPGRADE_CARD: 1 }, now);
  }

  public async claimQuest(
    userId: string,
    questId: string,
    idempotencyKey?: string,
  ): Promise<ClaimQuestResult> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');

    const existing = await this.prisma.dailyQuest.findUnique({
      where: { id: questId },
    });
    if (!existing || existing.userId !== userId) {
      throw new Error('QUEST_NOT_FOUND');
    }
    if (existing.claimed) {
      throw new Error('QUEST_ALREADY_CLAIMED');
    }
    if (existing.progress < existing.targetValue) {
      throw new Error('QUEST_NOT_COMPLETED');
    }

    // Atomic conditional update to prevent double-claim race conditions
    const claimedResult = await this.prisma.dailyQuest.updateMany({
      where: {
        id: questId,
        userId,
        claimed: false,
      },
      data: { claimed: true },
    });

    if (claimedResult.count === 0) {
      throw new Error('QUEST_ALREADY_CLAIMED');
    }

    const key = idempotencyKey ?? `quest_claim_${questId}_${randomUUID().slice(0, 6)}`;
    if (existing.rewardGold > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: existing.rewardGold,
        idempotencyKey: `${key}:gold`,
        reason: `daily_quest_${existing.questType}`,
        metadata: { questId, questType: existing.questType },
      });
    }

    const battlePassProgress = await this.battlePassService.addXp(userId, existing.rewardPassXp);
    const updatedRow = await this.prisma.dailyQuest.findUniqueOrThrow({ where: { id: questId } });
    const quests = await this.getDailyQuests(userId);
    const profile = await this.economyService.getUserProfile(userId);

    return {
      quest: toDailyQuestDTO(updatedRow),
      goldEarned: existing.rewardGold,
      passXpEarned: existing.rewardPassXp,
      battlePassProgress,
      quests,
      profile,
    };
  }
}
