import {
  BattleState,
  BattleUnit,
  CharacterDef,
  CombatActionInput,
  PlayerSide,
  SkillDef,
  SkillSlot,
  StatusId,
} from '@manhwa-arena/shared';

export type BotDifficulty = 'novice' | 'intermediate' | 'skilled' | 'master';

export interface BotDifficultyParams {
  mistakeRate: number;
  mistakePoolDepth: number;
  randomTargetRate: number;
  earlyEndChanceAt1Energy: number;
  earlyEndChanceAt2Energy: number;
  delayUltimateChance: number;
}

export const BOT_DIFFICULTY_ORDER: readonly BotDifficulty[] = [
  'novice',
  'intermediate',
  'skilled',
  'master',
];

export const BOT_DIFFICULTY_PARAMS: Readonly<Record<BotDifficulty, BotDifficultyParams>> = {
  novice: {
    mistakeRate: 0.55,
    mistakePoolDepth: 4,
    randomTargetRate: 0.60,
    earlyEndChanceAt1Energy: 0.45,
    earlyEndChanceAt2Energy: 0.15,
    delayUltimateChance: 0.35,
  },
  intermediate: {
    mistakeRate: 0.24,
    mistakePoolDepth: 2,
    randomTargetRate: 0.20,
    earlyEndChanceAt1Energy: 0.12,
    earlyEndChanceAt2Energy: 0,
    delayUltimateChance: 0.10,
  },
  skilled: {
    mistakeRate: 0.08,
    mistakePoolDepth: 2,
    randomTargetRate: 0.05,
    earlyEndChanceAt1Energy: 0,
    earlyEndChanceAt2Energy: 0,
    delayUltimateChance: 0,
  },
  master: {
    mistakeRate: 0,
    mistakePoolDepth: 2,
    randomTargetRate: 0,
    earlyEndChanceAt1Energy: 0,
    earlyEndChanceAt2Energy: 0,
    delayUltimateChance: 0,
  },
};

/**
 * تعیین سطح سختی ربات بر اساس کاپ بازیکن، نوار باخت و نوار برد متوالی اخیر.
 * سقف سختی قفل شده روی 'master' است:
 * - با ۳+ برد متوالی، سختی یک پله افزایش می‌یابد.
 * - با ۲+ باخت متوالی، فقط در کاپ زیر ۱۰۰۰ سختی یک پله کاهش می‌یابد.
 */
export function resolveBotDifficulty(
  trophies: number,
  recentLossStreak = 0,
  recentWinStreak = 0,
): BotDifficulty {
  let index = 0;
  if (trophies >= 1400) {
    index = 3; // master (capped)
  } else if (trophies >= 700) {
    index = 2; // skilled
  } else if (trophies >= 250) {
    index = 1; // intermediate
  } else {
    index = 0; // novice
  }

  if (recentWinStreak >= 3) {
    index = Math.min(BOT_DIFFICULTY_ORDER.length - 1, index + 1);
  } else if (recentLossStreak >= 2 && trophies < 1000) {
    index = Math.max(0, index - 1);
  }

  return BOT_DIFFICULTY_ORDER[index] ?? 'novice';
}

export interface BotTurnRunnerOptions {
  botSide: PlayerSide;
  getState: () => BattleState | undefined;
  executeAction: (action: CombatActionInput) => boolean;
  endTurn: () => void;
  difficulty?: BotDifficulty;
  rng?: () => number;
  isCancelled?: () => boolean;
  signal?: AbortSignal;
  minDelayMs?: number;
  maxDelayMs?: number;
}

interface CandidateAction {
  action: CombatActionInput;
  score: number;
}

const DEFAULT_MIN_DELAY_MS = 750;
const DEFAULT_MAX_DELAY_MS = 1200;
const MAX_ACTIONS_PER_TURN = 12;

export class BotAI {
  private readonly catalog: ReadonlyMap<string, CharacterDef>;

  constructor(characters: ReadonlyMap<string, CharacterDef> | readonly CharacterDef[]) {
    if (Array.isArray(characters)) {
      this.catalog = new Map(characters.map((c: CharacterDef) => [c.id, c]));
    } else {
      this.catalog = characters as ReadonlyMap<string, CharacterDef>;
    }
  }

  /**
   * تصمیم‌گیری هوشمندانه برای اکشن بعدی ربات در نوبت فعلی.
   * اگر اکشن منطقی یا قابل پرداختی باقی نمانده باشد، null برمی‌گرداند تا نوبت پایان یابد.
   */
  public decideNextAction(
    state: BattleState,
    botSide: PlayerSide,
    difficulty: BotDifficulty = 'skilled',
    rng: () => number = Math.random,
    options?: { actionsTakenThisTurn?: number },
  ): CombatActionInput | null {
    if (state.winner || state.activeSide !== botSide) return null;

    const params = BOT_DIFFICULTY_PARAMS[difficulty];
    const botPlayer = state.players[botSide];
    const enemySide: PlayerSide = botSide === 'p1' ? 'p2' : 'p1';
    const enemyPlayer = state.players[enemySide];

    const aliveEnemies = enemyPlayer.units.filter((u) => u.alive);
    const aliveAllies = botPlayer.units.filter((u) => u.alive);

    if (aliveEnemies.length === 0 || aliveAllies.length === 0) return null;

    const readyCasters = aliveAllies.filter(
      (u) => !this.hasStatus(u, 'stun') && !this.hasStatus(u, 'freeze'),
    );
    if (readyCasters.length === 0) return null;

    const taunters = aliveEnemies.filter((u) => this.hasStatus(u, 'taunt'));
    const candidates: CandidateAction[] = [];

    const slots: SkillSlot[] = ['ultimate', 'tactical', 'basic'];

    for (const caster of readyCasters) {
      const charDef = this.catalog.get(caster.characterId);
      if (!charDef) continue;

      for (const slot of slots) {
        const skill = charDef.skills[slot];
        if (!this.canCastSkill(botPlayer.energy, caster, slot, skill)) continue;

        const targetId = this.pickTargetId(
          skill,
          caster,
          aliveAllies,
          aliveEnemies,
          taunters,
          params.randomTargetRate,
          rng,
          slot,
          difficulty,
        );
        if (skill.target === 'single_enemy' && !targetId) continue;

        const score = this.scoreAction(
          slot,
          skill,
          caster,
          botPlayer.energy,
          aliveAllies,
          aliveEnemies,
          targetId,
        );

        candidates.push({
          action: {
            side: botSide,
            casterId: caster.instanceId,
            skillSlot: slot,
            ...(targetId ? { targetId } : {}),
          },
          score,
        });
      }
    }

    const usefulCandidates = candidates.filter((c) => c.score > 0);
    if (usefulCandidates.length === 0) return null;

    const hasUltimateCandidate = usefulCandidates.some((c) => c.action.skillSlot === 'ultimate');
    const canEarlyEnd = options?.actionsTakenThisTurn !== 0;
    if (canEarlyEnd && !hasUltimateCandidate) {
      if (
        botPlayer.energy === 1 &&
        params.earlyEndChanceAt1Energy > 0 &&
        rng() < params.earlyEndChanceAt1Energy
      ) {
        return null;
      }
      if (
        botPlayer.energy === 2 &&
        params.earlyEndChanceAt2Energy > 0 &&
        rng() < params.earlyEndChanceAt2Energy
      ) {
        return null;
      }
    }

    usefulCandidates.sort((a, b) => b.score - a.score);

    let selectionPool = usefulCandidates;
    if (
      usefulCandidates[0]?.action.skillSlot === 'ultimate' &&
      params.delayUltimateChance > 0
    ) {
      const nonUltCandidates = usefulCandidates.filter((c) => c.action.skillSlot !== 'ultimate');
      if (nonUltCandidates.length > 0 && rng() < params.delayUltimateChance) {
        selectionPool = nonUltCandidates;
      }
    }

    if (selectionPool.length > 1 && params.mistakeRate > 0 && rng() < params.mistakeRate) {
      const maxAltIndex = Math.min(params.mistakePoolDepth, selectionPool.length - 1);
      const altIndex = Math.min(maxAltIndex, 1 + Math.floor(rng() * maxAltIndex));
      return selectionPool[altIndex]?.action ?? selectionPool[0]?.action ?? null;
    }

    return selectionPool[0]?.action ?? null;
  }

  /**
   * اجرای کامل نوبت ربات با تاخیر طبیعی بین ۱.۵ تا ۳ ثانیه برای هر حرکت
   * و فراخوانی endTurn در پایان نوبت.
   */
  public async runTurn(options: BotTurnRunnerOptions): Promise<void> {
    const minDelay = options.minDelayMs ?? DEFAULT_MIN_DELAY_MS;
    const maxDelay = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
    const signal = options.signal;
    const isCancelled = () =>
      Boolean(signal?.aborted) || (options.isCancelled ? options.isCancelled() : false);

    let actionsTaken = 0;

    while (actionsTaken < MAX_ACTIONS_PER_TURN) {
      if (isCancelled()) return;
      await this.delay(this.randomDelay(minDelay, maxDelay), signal);
      if (isCancelled()) return;

      const state = options.getState();
      if (!state || state.winner || state.activeSide !== options.botSide) return;

      const action = this.decideNextAction(
        state,
        options.botSide,
        options.difficulty ?? 'skilled',
        options.rng ?? Math.random,
        { actionsTakenThisTurn: actionsTaken },
      );
      if (!action) break;

      const ok = options.executeAction(action);
      if (!ok) break;

      actionsTaken += 1;

      const afterState = options.getState();
      if (!afterState || afterState.winner || afterState.activeSide !== options.botSide) {
        return;
      }
    }

    if (isCancelled()) return;
    const finalState = options.getState();
    if (finalState && !finalState.winner && finalState.activeSide === options.botSide) {
      await this.delay(500, signal);
      if (isCancelled()) return;
      const checkAgain = options.getState();
      if (checkAgain && !checkAgain.winner && checkAgain.activeSide === options.botSide) {
        options.endTurn();
      }
    }
  }

  private canCastSkill(
    teamEnergy: number,
    caster: BattleUnit,
    slot: SkillSlot,
    skill: SkillDef,
  ): boolean {
    if (caster.cooldowns[slot] > 0) return false;
    if (teamEnergy < skill.energyCost) return false;
    const auraCost = skill.auraCost ?? 0;
    if (caster.aura < auraCost) return false;
    return true;
  }

  private pickTargetId(
    skill: SkillDef,
    caster: BattleUnit,
    aliveAllies: BattleUnit[],
    aliveEnemies: BattleUnit[],
    taunters: BattleUnit[],
    randomTargetRate: number,
    rng: () => number,
    slot?: SkillSlot,
    difficulty?: BotDifficulty,
  ): string | undefined {
    if (skill.target === 'single_enemy') {
      // قانون Taunt: اگر دشمنی Taunt دارد، فقط از بین Tauntها انتخاب کن
      if (taunters.length > 0) {
        const sortedTaunters = [...taunters].sort((a, b) => {
          const aHpRatio = a.hp / a.maxHp;
          const bHpRatio = b.hp / b.maxHp;
          if (Math.abs(aHpRatio - bHpRatio) > 0.01) return aHpRatio - bHpRatio;
          return a.hp - b.hp;
        });
        return sortedTaunters[0]?.instanceId;
      }

      if (aliveEnemies.length > 1 && randomTargetRate > 0 && rng() < randomTargetRate) {
        const idx = Math.min(aliveEnemies.length - 1, Math.max(0, Math.floor(rng() * aliveEnemies.length)));
        return aliveEnemies[idx]?.instanceId;
      }

      const sorted = [...aliveEnemies].sort((a, b) => {
        const aHpRatio = a.hp / a.maxHp;
        const bHpRatio = b.hp / b.maxHp;
        // اولویت به دشمن کم‌جان‌تر (با کمی برتری برای دشمن دارای mark یا def_down)
        const aScore =
          aHpRatio -
          (this.hasStatus(a, 'mark') ? 0.12 : 0) -
          (this.hasStatus(a, 'def_down') ? 0.08 : 0);
        const bScore =
          bHpRatio -
          (this.hasStatus(b, 'mark') ? 0.12 : 0) -
          (this.hasStatus(b, 'def_down') ? 0.08 : 0);
        if (Math.abs(aScore - bScore) > 0.01) return aScore - bScore;
        return a.hp - b.hp;
      });

      // جلوگیری از اورکیل اولتیمیت تک‌هدف در سطوح skilled/master
      if (
        slot === 'ultimate' &&
        (difficulty === 'skilled' || difficulty === 'master') &&
        aliveEnemies.length > 1
      ) {
        const lowestEnemyHpRatio = Math.min(...aliveEnemies.map((e) => e.hp / e.maxHp));
        if (lowestEnemyHpRatio < 0.12) {
          const viableTargets = sorted.filter((e) => e.hp / e.maxHp > 0.25);
          if (viableTargets.length > 0) {
            return viableTargets[0]?.instanceId;
          }
        }
      }

      return sorted[0]?.instanceId;
    }

    if (skill.target === 'single_ally') {
      const hasHealOrShield = skill.effects.some(
        (e) => e.type === 'heal' || e.type === 'shield' || e.type === 'cleanse',
      );
      if (hasHealOrShield) {
        const injured = [...aliveAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
        return injured[0]?.instanceId ?? caster.instanceId;
      }
      // اگر مهارت باف هجومی است، به قوی‌ترین هم‌تیمی بده
      const strongest = [...aliveAllies].sort((a, b) => b.atk - a.atk);
      return strongest[0]?.instanceId ?? caster.instanceId;
    }

    return undefined;
  }

  private scoreAction(
    slot: SkillSlot,
    skill: SkillDef,
    caster: BattleUnit,
    teamEnergy: number,
    aliveAllies: BattleUnit[],
    aliveEnemies: BattleUnit[],
    targetId?: string,
  ): number {
    let score = 0;

    // ۱. اولویت مطلق با اولتیمیت
    if (slot === 'ultimate') {
      score += 1000;
    } else if (slot === 'tactical') {
      score += 240;
    } else {
      score += 100;
    }

    const lowestAllyRatio = Math.min(...aliveAllies.map((a) => a.hp / a.maxHp));
    const avgAllyRatio =
      aliveAllies.reduce((sum, a) => sum + a.hp / a.maxHp, 0) / aliveAllies.length;
    const hasHeal = skill.effects.some((e) => e.type === 'heal');
    const hasShield = skill.effects.some((e) => e.type === 'shield');
    const hasDamage = skill.effects.some(
      (e) => e.type === 'damage' || e.type === 'lifesteal_damage',
    );
    const hasControl = skill.effects.some(
      (e) => e.type === 'apply_status' && (e.status === 'stun' || e.status === 'freeze'),
    );
    const hasTaunt = skill.effects.some(
      (e) => e.type === 'apply_status' && e.status === 'taunt',
    );

    // ۲. مدیریت هوشمند هیل و سپر
    if (hasHeal && !hasDamage) {
      if (slot === 'ultimate' && lowestAllyRatio >= 0.72 && avgAllyRatio > 0.8) {
        // تیم سالم است؛ آلتیمیت هیل را هدر نده
        return -100;
      } else if (lowestAllyRatio < 0.5) {
        score += 350;
      } else if (lowestAllyRatio < 0.75) {
        score += 120;
      } else {
        // تیم تقریباً پر است، انرژی را برای هیل هدر نده
        return -100;
      }
    }

    if (hasShield && !hasDamage) {
      const shieldTarget =
        skill.target === 'single_ally' && targetId
          ? (aliveAllies.find((a) => a.instanceId === targetId) ?? caster)
          : caster;
      const targetShield = shieldTarget.shields.reduce((sum, s) => sum + s.amount, 0);
      if (lowestAllyRatio < 0.65 || targetShield === 0) {
        score += 110;
      } else {
        score -= 100;
      }
    }

    // ۳. ارزش کنترل دشمن (Stun / Freeze) و Taunt
    if (hasControl) {
      const canApplyNewControl =
        skill.target === 'all_enemies'
          ? aliveEnemies.some((e) => !this.hasStatus(e, 'stun') && !this.hasStatus(e, 'freeze'))
          : skill.target === 'single_enemy' && targetId
            ? (() => {
                const target = aliveEnemies.find((e) => e.instanceId === targetId);
                return Boolean(
                  target && !this.hasStatus(target, 'stun') && !this.hasStatus(target, 'freeze'),
                );
              })()
            : aliveEnemies.some((e) => !this.hasStatus(e, 'stun') && !this.hasStatus(e, 'freeze'));
      if (canApplyNewControl) {
        score += 90;
      }
    }
    if (hasTaunt && !this.hasStatus(caster, 'taunt')) score += 80;

    // ۴. ارزش هدف‌گیری دشمن کم‌جان و AoE
    if (hasDamage) {
      if (skill.target === 'all_enemies') {
        score += aliveEnemies.length * 40;
      } else if (targetId) {
        const target = aliveEnemies.find((e) => e.instanceId === targetId);
        if (target) {
          const hpRatio = target.hp / target.maxHp;
          if (hpRatio <= 0.35) {
            score += 160; // اولویت حذف دشمن کم‌جان
          } else if (hpRatio <= 0.6) {
            score += 70;
          }
        }
      }
      // کاراکترهای با ATK بالاتر برای ضربه زدن کمی ارجحیت دارند
      score += Math.round(caster.atk * 0.2);
    }

    // ۵. مدیریت انرژی و شارژ Aura
    if (skill.auraGain) {
      const distanceToUlt = 100 - caster.aura;
      if (distanceToUlt > 0 && distanceToUlt <= skill.auraGain) {
        score += 95; // این حرکت اولتیمیت کاراکتر را پر می‌کند!
      }
    }

    // اگر انرژی کم است، مهارت‌های کم‌مصرف‌تر برای حفظ ریتم بهترند
    if (teamEnergy <= 2 && skill.energyCost <= 1) {
      score += 20;
    }

    return score;
  }

  private hasStatus(unit: BattleUnit, id: StatusId): boolean {
    return unit.statuses.some((s) => s.id === id);
  }

  private randomDelay(minMs: number, maxMs: number): number {
    if (maxMs <= minMs) return minMs;
    return Math.floor(minMs + Math.random() * (maxMs - minMs));
  }

  private delay(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}
