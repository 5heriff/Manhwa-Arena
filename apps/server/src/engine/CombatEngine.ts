import {
  BattleState,
  BattleUnit,
  CharacterDef,
  CombatActionInput,
  CombatEvent,
  FactionId,
  MAX_AURA,
  MAX_ENERGY,
  MAX_SHIELD_RATIO,
  PlayerBattleState,
  PlayerSide,
  SUDDEN_DEATH_TURN,
  SkillEffectDef,
  SkillSlot,
  StatusId,
  getEscalationModifiers,
} from '@manhwa-arena/shared';

const CRIT_MULTIPLIER = 1.4;
const LEVEL_GROWTH_PER_LEVEL = 0.07;
const DEF_GROWTH_PER_LEVEL = 0.045;

const DEBUFF_SET = new Set<StatusId>([
  'bleed', 'poison', 'stun', 'freeze', 'def_down', 'atk_down', 'heal_block', 'mark',
]);

const BUFF_SET = new Set<StatusId>([
  'taunt', 'atk_up', 'def_up', 'crit_up', 'regen', 'counter', 'cheat_death',
]);

export interface TeamMemberInput {
  characterId: string;
  level: number;
}

export class CombatEngine {
  private catalog: Map<string, CharacterDef>;

  constructor(characters: CharacterDef[]) {
    this.catalog = new Map(characters.map((c) => [c.id, c]));
  }

  /** تولیدکننده عدد تصادفی دترمینستیک برای تست و جلوگیری از تقلب */
  private nextRandom(state: BattleState): number {
    let t = (state.rngSeed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public createMatch(
    matchId: string,
    p1: { userId: string; team: TeamMemberInput[] },
    p2: { userId: string; team: TeamMemberInput[] },
    seed = Date.now()
  ): { state: BattleState; events: CombatEvent[] } {
    const p1State = this.buildPlayerState('p1', p1.userId, p1.team, 3); // نفر اول 3 انرژی
    const p2State = this.buildPlayerState('p2', p2.userId, p2.team, 0); // نفر دوم در نوبت خودش 4 می‌گیرد

    // تیم با مجموع سرعت بیشتر شروع می‌کند
    const p1Speed = p1State.units.reduce((sum, u) => sum + u.speed, 0);
    const p2Speed = p2State.units.reduce((sum, u) => sum + u.speed, 0);
    const firstSide: PlayerSide = p1Speed >= p2Speed ? 'p1' : 'p2';

    if (firstSide === 'p2') {
      p1State.energy = 0;
      p2State.energy = 3;
    }

    const state: BattleState = {
      matchId,
      turn: 1,
      activeSide: firstSide,
      suddenDeath: false,
      winner: null,
      rngSeed: seed,
      players: { p1: p1State, p2: p2State },
    };

    const events: CombatEvent[] = [
      {
        type: 'TURN_START',
        turn: 1,
        activeSide: firstSide,
        energy: state.players[firstSide].energy,
        suddenDeath: false,
      },
    ];

    return { state, events };
  }

  private buildPlayerState(
    side: PlayerSide,
    userId: string,
    team: TeamMemberInput[],
    initialEnergy: number
  ): PlayerBattleState {
    // محاسبه سینرژی جناح‌ها
    const factionCounts: Partial<Record<FactionId, number>> = {};
    for (const member of team) {
      const def = this.getCharDef(member.characterId);
      factionCounts[def.faction] = (factionCounts[def.faction] ?? 0) + 1;
    }

    let synergyFaction: FactionId | undefined;
    let synergyCount = 0;
    for (const [faction, count] of Object.entries(factionCounts) as [FactionId, number][]) {
      if (count >= 2 && count > synergyCount) {
        synergyFaction = faction;
        synergyCount = count;
      }
    }

    const units: BattleUnit[] = team.map((member, index) => {
      const def = this.getCharDef(member.characterId);
      const scale = 1 + LEVEL_GROWTH_PER_LEVEL * (member.level - 1);
      const defScale = 1 + DEF_GROWTH_PER_LEVEL * (member.level - 1);

      let maxHp = Math.round(def.baseStats.hp * scale);
      let atk = Math.round(def.baseStats.atk * scale);
      let defStat = Math.round(def.baseStats.def * defScale);
      let critRate = def.baseStats.critRate;

      // اعمال باف سینرژی روی کل تیم
      if (synergyFaction && synergyCount >= 2) {
        const isThree = synergyCount >= 3;
        if (synergyFaction === 'hunters') atk = Math.round(atk * (isThree ? 1.15 : 1.08));
        if (synergyFaction === 'murim') critRate += isThree ? 0.15 : 0.08;
        if (synergyFaction === 'tower_magic') maxHp = Math.round(maxHp * (isThree ? 1.15 : 1.08));
        if (synergyFaction === 'cultivation') defStat = Math.round(defStat * (isThree ? 1.18 : 1.10));
      }

      return {
        instanceId: `${side}_${index}`,
        characterId: def.id,
        side,
        slotIndex: index,
        faction: def.faction,
        level: member.level,
        maxHp,
        hp: maxHp,
        atk,
        def: defStat,
        speed: def.baseStats.speed,
        critRate,
        aura: 0,
        alive: true,
        cooldowns: { basic: 0, tactical: 0, ultimate: 0 },
        statuses: [],
        shields: [],
      };
    });

    return { side, userId, energy: initialEnergy, synergyFaction, synergyCount, units };
  }

  /** اجرای یک مهارت توسط بازیکن فعال (اعتبارسنجی کامل روی سرور) */
  public executeAction(
    state: BattleState,
    action: CombatActionInput
  ): { ok: boolean; error?: string; events: CombatEvent[] } {
    if (state.winner) return { ok: false, error: 'MATCH_ALREADY_ENDED', events: [] };
    if (action.side !== state.activeSide) return { ok: false, error: 'NOT_YOUR_TURN', events: [] };

    const player = state.players[action.side];
    const enemySide: PlayerSide = action.side === 'p1' ? 'p2' : 'p1';
    const enemy = state.players[enemySide];

    const caster = player.units.find((u) => u.instanceId === action.casterId);
    if (!caster || !caster.alive) return { ok: false, error: 'INVALID_CASTER', events: [] };

    if (this.hasStatus(caster, 'stun') || this.hasStatus(caster, 'freeze')) {
      return { ok: false, error: 'CASTER_IS_CROWD_CONTROLLED', events: [] };
    }

    const charDef = this.getCharDef(caster.characterId);
    const skill = charDef.skills[action.skillSlot];

    if (caster.cooldowns[action.skillSlot] > 0) {
      return { ok: false, error: 'SKILL_ON_COOLDOWN', events: [] };
    }
    if (player.energy < skill.energyCost) {
      return { ok: false, error: 'NOT_ENOUGH_ENERGY', events: [] };
    }
    const auraCost = skill.auraCost ?? 0;
    if (caster.aura < auraCost) {
      return { ok: false, error: 'NOT_ENOUGH_AURA', events: [] };
    }

    // بررسی قانون Taunt برای مهارت‌های تک‌هدف روی دشمن
    if (skill.target === 'single_enemy') {
      const target = enemy.units.find((u) => u.instanceId === action.targetId && u.alive);
      if (!target) return { ok: false, error: 'INVALID_TARGET', events: [] };

      const taunters = enemy.units.filter((u) => u.alive && this.hasStatus(u, 'taunt'));
      if (taunters.length > 0 && !taunters.some((t) => t.instanceId === target.instanceId)) {
        return { ok: false, error: 'MUST_TARGET_TAUNTER', events: [] };
      }
    }

    const events: CombatEvent[] = [];

    // کسر منابع و اعمال کول‌داون
    if (skill.energyCost > 0) {
      player.energy -= skill.energyCost;
      events.push({ type: 'ENERGY_CHANGE', side: player.side, delta: -skill.energyCost, current: player.energy });
    }
    if (auraCost > 0) {
      caster.aura = Math.max(0, caster.aura - auraCost);
      events.push({ type: 'AURA_CHANGE', targetId: caster.instanceId, delta: -auraCost, current: caster.aura });
    }
    if (skill.cooldown > 0) {
      caster.cooldowns[action.skillSlot] = skill.cooldown;
    }

    // رویداد نمایش پنل مانهوا برای اولتیمیت
    if (action.skillSlot === 'ultimate' && skill.ultPanelQuote) {
      events.push({
        type: 'ULT_PANEL',
        casterId: caster.instanceId,
        characterId: caster.characterId,
        quote: skill.ultPanelQuote,
      });
    }

    events.push({
      type: 'SKILL_CAST',
      casterId: caster.instanceId,
      skillId: skill.id,
      skillSlot: action.skillSlot,
    });

    // اجرای تمام افکت‌های مهارت
    const hitTargetsForCounter = new Set<BattleUnit>();
    const isAoeHit = skill.target === 'all_enemies';
    for (const effect of skill.effects) {
      const targetType = effect.targetOverride ?? skill.target;
      const targets = this.resolveTargets(state, caster, targetType, action.targetId);
      this.applyEffect(state, caster, targets, effect, events, hitTargetsForCounter, isAoeHit);
    }

    // شارژ Aura برای زننده مهارت
    if (skill.auraGain && caster.alive) {
      this.modifyAura(caster, skill.auraGain, events);
    }

    // اجرای ضدحمله (Counter) برای دشمنانی که ضربه خوردند و زنده ماندند
    for (const defender of hitTargetsForCounter) {
      if (
        defender.alive &&
        caster.alive &&
        this.hasStatus(defender, 'counter') &&
        !this.hasStatus(defender, 'stun') &&
        !this.hasStatus(defender, 'freeze')
      ) {
        const counterVal = this.getStatusValue(defender, 'counter', 0.75);
        this.dealDamage(state, defender, caster, { type: 'damage', multiplier: counterVal }, events, true);
      }
    }

    this.checkWinner(state, events);
    return { ok: true, events };
  }

  /**
   * بررسی دقیق اینکه آیا بازیکن مشخص‌شده هنوز حداقل یک اکشن قانونی برای اجرا دارد یا خیر:
   * - حداقل یک قهرمان زنده و غیرمتوقف (stun/freeze) که با انرژی فعلی بتواند مهارت/حمله اجرا کند
   * - یا حداقل یک قهرمان زنده که نوار آلتیمیتش پر و قابل اجرا باشد
   */
  public hasAnyExecutableAction(state: BattleState, playerSide: PlayerSide): boolean {
    if (state.winner) return false;

    const player = state.players[playerSide];
    const enemySide: PlayerSide = playerSide === 'p1' ? 'p2' : 'p1';
    const enemy = state.players[enemySide];
    const hasAliveEnemy = enemy.units.some((u) => u.alive);
    if (!hasAliveEnemy) return false;

    const slots: SkillSlot[] = ['basic', 'tactical', 'ultimate'];

    for (const unit of player.units) {
      if (!unit.alive) continue;
      if (this.hasStatus(unit, 'stun') || this.hasStatus(unit, 'freeze')) continue;

      const charDef = this.getCharDef(unit.characterId);
      for (const slot of slots) {
        const skill = charDef.skills[slot];
        if (unit.cooldowns[slot] > 0) continue;
        if (player.energy < skill.energyCost) continue;
        const auraCost = skill.auraCost ?? 0;
        if (unit.aura < auraCost) continue;
        return true;
      }
    }

    return false;
  }

  /** پایان نوبت بازیکن فعلی و انتقال به بازیکن بعدی */
  public endTurn(state: BattleState): CombatEvent[] {
    if (state.winner) return [];

    const events: CombatEvent[] = [];
    const endingPlayer = state.players[state.activeSide];

    // کاهش مدت افکت‌ها و سپرهای بازیکن فعلی در پایان نوبتش و اعمال آسیب خستگی از راند ۱۴ به بعد
    const endingEscalation = getEscalationModifiers(state.turn);
    for (const unit of endingPlayer.units) {
      if (!unit.alive) continue;
      unit.statuses = unit.statuses.filter((s) => {
        if (s.justApplied) {
          s.justApplied = false;
          return true;
        }
        s.duration -= 1;
        if (s.duration <= 0) {
          events.push({ type: 'STATUS_REMOVED', targetId: unit.instanceId, status: s.id });
          return false;
        }
        return true;
      });

      unit.shields = unit.shields.filter((sh) => {
        if (sh.justApplied) {
          sh.justApplied = false;
          return true;
        }
        sh.duration -= 1;
        return sh.duration > 0 && sh.amount > 0;
      });

      if (endingEscalation.fatiguePercent > 0 && unit.alive) {
        const fatigueDmg = Math.max(1, Math.round(unit.maxHp * endingEscalation.fatiguePercent));
        this.applyRawDamage(unit, fatigueDmg, events, 'fatigue');
      }
    }

    this.checkWinner(state, events);
    if (state.winner) return events;

    // تغییر نوبت
    state.activeSide = state.activeSide === 'p1' ? 'p2' : 'p1';
    state.turn += 1;
    if (state.turn >= SUDDEN_DEATH_TURN) {
      state.suddenDeath = true;
    }

    const nextPlayer = state.players[state.activeSide];
    const nextEscalation = getEscalationModifiers(state.turn);

    // شارژ انرژی (نوبت ۲ برای نفر دوم ۴ انرژی، و از آن به بعد +۴ تا سقف ۶)
    const energyGain = 4;
    nextPlayer.energy = Math.min(MAX_ENERGY, nextPlayer.energy + energyGain);

    events.push({
      type: 'TURN_START',
      turn: state.turn,
      activeSide: state.activeSide,
      energy: nextPlayer.energy,
      suddenDeath: state.suddenDeath,
    });

    // کاهش کول‌داون‌ها و اجرای افکت‌های شروع نوبت (Bleed, Poison, Regen)
    for (const unit of nextPlayer.units) {
      if (!unit.alive) continue;

      if (unit.cooldowns.tactical > 0) unit.cooldowns.tactical -= 1;

      for (const status of unit.statuses) {
        if (!unit.alive) break;
        if (status.id === 'bleed') {
          const dmg = Math.round((status.sourceAtk ?? 100) * status.value * nextEscalation.damageMult);
          this.applyRawDamage(unit, dmg, events, 'bleed');
        } else if (status.id === 'poison') {
          const dmg = Math.round(unit.maxHp * status.value * nextEscalation.damageMult);
          this.applyRawDamage(unit, dmg, events, 'poison');
        } else if (status.id === 'regen') {
          const healAmt = Math.round(unit.maxHp * status.value);
          this.applyHeal(state, unit, unit, healAmt, events, true);
        }
      }
    }

    this.checkWinner(state, events);
    return events;
  }

  private applyEffect(
    state: BattleState,
    caster: BattleUnit,
    targets: BattleUnit[],
    effect: SkillEffectDef,
    events: CombatEvent[],
    hitTargetsForCounter: Set<BattleUnit>,
    isAoeHit = false
  ): void {
    const hits = effect.hits ?? 1;

    if (effect.type === 'modify_energy') {
      const player = state.players[caster.side];
      const delta = effect.amount ?? 0;
      player.energy = Math.max(0, Math.min(MAX_ENERGY, player.energy + delta));
      events.push({ type: 'ENERGY_CHANGE', side: player.side, delta, current: player.energy });
      return;
    }

    for (let h = 0; h < hits; h++) {
      // برای random_enemies در هر ضربه یک دشمن زنده تصادفی انتخاب می‌شود
      let currentTargets: BattleUnit[];
      if (effect.hits && targets.length > 1 && effect.type === 'damage') {
        const aliveTargets = targets.filter((t) => t.alive);
        const picked = aliveTargets[Math.floor(this.nextRandom(state) * aliveTargets.length)];
        currentTargets = picked ? [picked] : [];
      } else {
        currentTargets = targets;
      }

      for (const target of currentTargets) {
        if (!target.alive) continue;

        switch (effect.type) {
          case 'damage':
          case 'lifesteal_damage': {
            const dealt = this.dealDamage(state, caster, target, effect, events, false, isAoeHit);
            if (target.side !== caster.side) hitTargetsForCounter.add(target);
            if (effect.type === 'lifesteal_damage' && dealt > 0 && caster.alive) {
              const healAmt = Math.round(dealt * (effect.lifestealPercent ?? 0.25));
              this.applyHeal(state, caster, caster, healAmt, events);
            }
            if (!target.alive && effect.onKillAuraRefund && caster.alive) {
              this.modifyAura(caster, effect.onKillAuraRefund, events);
            }
            break;
          }
          case 'heal': {
            const base = effect.scaleStat === 'maxHp' ? target.maxHp : this.getEffectiveAtk(caster);
            const healAmt = Math.round(base * (effect.multiplier ?? 1));
            this.applyHeal(state, caster, target, healAmt, events);
            break;
          }
          case 'shield': {
            const { sustainMult } = getEscalationModifiers(state.turn);
            const base = effect.scaleStat === 'maxHp' ? target.maxHp : this.getEffectiveAtk(caster);
            const rawShieldAmt = Math.round(base * (effect.multiplier ?? 1) * sustainMult);
            const maxShieldTotal = Math.round(target.maxHp * MAX_SHIELD_RATIO);
            const currentShieldTotal = target.shields.reduce((sum, sh) => sum + sh.amount, 0);
            const allowedShield = Math.max(0, Math.min(rawShieldAmt, maxShieldTotal - currentShieldTotal));
            const duration = effect.duration ?? 2;
            if (allowedShield > 0) {
              target.shields.push({ amount: allowedShield, duration, justApplied: target.side === caster.side });
              events.push({ type: 'SHIELD', targetId: target.instanceId, amount: allowedShield, duration });
            }
            break;
          }
          case 'apply_status': {
            if (!effect.status) break;
            if (this.nextRandom(state) <= (effect.chance ?? 1)) {
              this.addOrRefreshStatus(
                target,
                effect.status,
                effect.value ?? 1,
                effect.duration ?? 1,
                caster.atk,
                target.side === caster.side,
                events
              );
            }
            break;
          }
          case 'dispel': {
            if (this.nextRandom(state) <= (effect.chance ?? 1)) {
              this.removeStatusesBySet(target, BUFF_SET, effect.count ?? 1, events);
            }
            break;
          }
          case 'cleanse': {
            this.removeStatusesBySet(target, DEBUFF_SET, effect.count ?? 1, events);
            break;
          }
          case 'modify_aura': {
            this.modifyAura(target, effect.amount ?? 0, events);
            break;
          }
        }
      }
    }
  }

  private dealDamage(
    state: BattleState,
    attacker: BattleUnit,
    defender: BattleUnit,
    effect: SkillEffectDef,
    events: CombatEvent[],
    isCounter: boolean,
    isAoeHit = false
  ): number {
    let mult = effect.multiplier ?? 1.0;

    if (effect.bonusVsBelowHpPercent && defender.hp / defender.maxHp < effect.bonusVsBelowHpPercent) {
      mult += effect.bonusMultiplier ?? 0;
    }
    if (effect.bonusVsStatus && this.hasStatus(defender, effect.bonusVsStatus)) {
      mult += effect.bonusMultiplier ?? 0;
    }

    const effectiveAtk = this.getEffectiveAtk(attacker);
    const ignoreDef = effect.ignoreDefPercent ?? 0;
    const effectiveDef = Math.max(0, this.getEffectiveDef(defender) * (1 - ignoreDef));

    const critChance =
      attacker.critRate +
      (effect.bonusCritRate ?? 0) +
      (this.hasStatus(attacker, 'crit_up') ? this.getStatusValue(attacker, 'crit_up', 0.25) : 0);

    const isCrit = this.nextRandom(state) < critChance;
    const critMult = isCrit ? CRIT_MULTIPLIER : 1.0;
    const markMult = this.hasStatus(defender, 'mark') ? 1 + this.getStatusValue(defender, 'mark', 0.2) : 1.0;
    const freezeMult = this.hasStatus(defender, 'freeze') ? 1.15 : 1.0;
    const escalationMult = getEscalationModifiers(state.turn).damageMult;

    const rawDamage = Math.max(
      1,
      Math.round(effectiveAtk * mult * (100 / (100 + effectiveDef)) * critMult * markMult * freezeMult * escalationMult)
    );

    // کسر ابتدا از سپرها (Shields)
    let remaining = rawDamage;
    let shieldAbsorbed = 0;
    for (const sh of defender.shields) {
      if (remaining <= 0) break;
      const absorbed = Math.min(sh.amount, remaining);
      sh.amount -= absorbed;
      remaining -= absorbed;
      shieldAbsorbed += absorbed;
    }
    defender.shields = defender.shields.filter((s) => s.amount > 0);

    defender.hp -= remaining;
    events.push({
      type: 'DAMAGE',
      sourceId: attacker.instanceId,
      targetId: defender.instanceId,
      amount: remaining,
      shieldAbsorbed,
      isCrit,
      isCounter,
    });

    this.handleLethalCheck(defender, events);

    // شارژ جزئی Aura هنگام ضربه خوردن (۶ تک‌هدف، ۴ گروهی)
    if (defender.alive && remaining > 0) {
      this.modifyAura(defender, isAoeHit ? 4 : 6, events);
    }

    return remaining;
  }

  private applyRawDamage(
    unit: BattleUnit,
    amount: number,
    events: CombatEvent[],
    status: 'bleed' | 'poison' | 'fatigue'
  ): void {
    unit.hp -= amount;
    events.push({ type: 'STATUS_TICK', targetId: unit.instanceId, status, amount });
    this.handleLethalCheck(unit, events);
  }

  private handleLethalCheck(unit: BattleUnit, events: CombatEvent[]): void {
    if (unit.hp > 0) return;

    if (this.hasStatus(unit, 'cheat_death')) {
      unit.hp = 1;
      unit.statuses = unit.statuses.filter((s) => s.id !== 'cheat_death');
      events.push({ type: 'CHEAT_DEATH', targetId: unit.instanceId });
      events.push({ type: 'STATUS_REMOVED', targetId: unit.instanceId, status: 'cheat_death' });
      return;
    }

    unit.hp = 0;
    unit.alive = false;
    unit.statuses = [];
    unit.shields = [];
    events.push({ type: 'UNIT_DIED', targetId: unit.instanceId });
  }

  private applyHeal(
    state: BattleState,
    source: BattleUnit,
    target: BattleUnit,
    rawAmount: number,
    events: CombatEvent[],
    isRegenTick = false
  ): void {
    if (!target.alive) return;
    const healReduction = this.hasStatus(target, 'heal_block')
      ? this.getStatusValue(target, 'heal_block', 0.5)
      : 0;
    const { sustainMult } = getEscalationModifiers(state.turn);
    const finalHeal = Math.max(0, Math.round(rawAmount * (1 - healReduction) * sustainMult));
    const actualHealed = Math.min(target.maxHp - target.hp, finalHeal);
    target.hp += actualHealed;

    if (isRegenTick) {
      events.push({ type: 'STATUS_TICK', targetId: target.instanceId, status: 'regen', amount: actualHealed });
    } else {
      events.push({ type: 'HEAL', sourceId: source.instanceId, targetId: target.instanceId, amount: actualHealed });
    }
  }

  private resolveTargets(
    state: BattleState,
    caster: BattleUnit,
    targetType: string,
    selectedTargetId?: string
  ): BattleUnit[] {
    const allies = state.players[caster.side].units.filter((u) => u.alive);
    const enemySide: PlayerSide = caster.side === 'p1' ? 'p2' : 'p1';
    const enemies = state.players[enemySide].units.filter((u) => u.alive);

    switch (targetType) {
      case 'self':
        return [caster];
      case 'all_allies':
        return allies;
      case 'all_enemies':
      case 'random_enemies':
        return enemies;
      case 'lowest_hp_ally': {
        const lowest = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        return lowest ? [lowest] : [];
      }
      case 'single_ally': {
        const ally = allies.find((u) => u.instanceId === selectedTargetId);
        return ally ? [ally] : allies.slice(0, 1);
      }
      case 'single_enemy': {
        const enemy = enemies.find((u) => u.instanceId === selectedTargetId);
        return enemy ? [enemy] : enemies.slice(0, 1);
      }
      default:
        return [];
    }
  }

  private addOrRefreshStatus(
    target: BattleUnit,
    id: StatusId,
    value: number,
    duration: number,
    sourceAtk: number,
    justApplied: boolean,
    events: CombatEvent[]
  ): void {
    const existing = target.statuses.find((s) => s.id === id);
    if (existing) {
      existing.duration = Math.max(existing.duration, duration);
      existing.value = Math.max(existing.value, value);
      existing.justApplied = justApplied;
    } else {
      target.statuses.push({ id, value, duration, sourceAtk, justApplied });
    }
    events.push({ type: 'STATUS_APPLIED', targetId: target.instanceId, status: id, duration });
  }

  private removeStatusesBySet(
    target: BattleUnit,
    set: Set<StatusId>,
    count: number,
    events: CombatEvent[]
  ): void {
    let removed = 0;
    target.statuses = target.statuses.filter((s) => {
      if (removed < count && set.has(s.id)) {
        removed += 1;
        events.push({ type: 'STATUS_REMOVED', targetId: target.instanceId, status: s.id });
        return false;
      }
      return true;
    });
  }

  private modifyAura(unit: BattleUnit, delta: number, events: CombatEvent[]): void {
    const prev = unit.aura;
    unit.aura = Math.max(0, Math.min(MAX_AURA, unit.aura + delta));
    if (unit.aura !== prev) {
      events.push({ type: 'AURA_CHANGE', targetId: unit.instanceId, delta: unit.aura - prev, current: unit.aura });
    }
  }

  private getEffectiveAtk(unit: BattleUnit): number {
    let mult = 1;
    if (this.hasStatus(unit, 'atk_up')) mult += this.getStatusValue(unit, 'atk_up', 0.2);
    if (this.hasStatus(unit, 'atk_down')) mult -= this.getStatusValue(unit, 'atk_down', 0.2);
    return Math.max(1, unit.atk * mult);
  }

  private getEffectiveDef(unit: BattleUnit): number {
    let mult = 1;
    if (this.hasStatus(unit, 'def_up')) mult += this.getStatusValue(unit, 'def_up', 0.25);
    if (this.hasStatus(unit, 'def_down')) mult -= this.getStatusValue(unit, 'def_down', 0.25);
    return Math.max(0, unit.def * mult);
  }

  private hasStatus(unit: BattleUnit, id: StatusId): boolean {
    return unit.statuses.some((s) => s.id === id);
  }

  private getStatusValue(unit: BattleUnit, id: StatusId, fallback: number): number {
    return unit.statuses.find((s) => s.id === id)?.value ?? fallback;
  }

  private checkWinner(state: BattleState, events: CombatEvent[]): void {
    const p1Alive = state.players.p1.units.some((u) => u.alive);
    const p2Alive = state.players.p2.units.some((u) => u.alive);

    if (!p1Alive && !p2Alive) {
      state.winner = state.activeSide;
      events.push({ type: 'MATCH_END', winner: state.winner });
    } else if (!p2Alive) {
      state.winner = 'p1';
      events.push({ type: 'MATCH_END', winner: 'p1' });
    } else if (!p1Alive) {
      state.winner = 'p2';
      events.push({ type: 'MATCH_END', winner: 'p2' });
    }
  }

  private getCharDef(id: string): CharacterDef {
    const def = this.catalog.get(id);
    if (!def) throw new Error(`Character not found: ${id}`);
    return def;
  }
}