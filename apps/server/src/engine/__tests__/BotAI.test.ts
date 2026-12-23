import { describe, expect, it, vi } from 'vitest';
import { CHARACTER_BY_ID, CHARACTERS } from '@manhwa-arena/shared';
import {
  BOT_DIFFICULTY_PARAMS,
  BotAI,
  resolveBotDifficulty,
} from '../BotAI.js';
import { CombatEngine } from '../CombatEngine.js';

describe('BotAI', () => {
  const engine = new CombatEngine([...CHARACTERS]);
  const botAI = new BotAI(CHARACTER_BY_ID);
  const noMistakeRng = () => 0.99;

  function createTestState() {
    const { state } = engine.createMatch(
      'test_bot_match',
      {
        userId: 'p1_user',
        team: [
          { characterId: 'sung_jinwoo', level: 7 },
          { characterId: 'kim_dokja', level: 5 },
          { characterId: 'jin_taekyung', level: 1 },
        ],
      },
      {
        userId: 'bot_user',
        team: [
          { characterId: 'chung_myung', level: 7 },
          { characterId: 'arthur_leywin', level: 5 },
          { characterId: 'bai_xiaochun', level: 3 },
        ],
      },
      42,
    );
    state.activeSide = 'p2';
    state.players.p2.energy = 4;
    return state;
  }

  it('resolves difficulty tiers based on trophies and caps at master', () => {
    expect(resolveBotDifficulty(0)).toBe('novice');
    expect(resolveBotDifficulty(249)).toBe('novice');
    expect(resolveBotDifficulty(250)).toBe('intermediate');
    expect(resolveBotDifficulty(699)).toBe('intermediate');
    expect(resolveBotDifficulty(700)).toBe('skilled');
    expect(resolveBotDifficulty(1399)).toBe('skilled');
    expect(resolveBotDifficulty(1400)).toBe('master');
    expect(resolveBotDifficulty(5000)).toBe('master');
  });

  it('lowers bot difficulty by one step after 2+ consecutive losses only below 1000 trophies', () => {
    expect(resolveBotDifficulty(1600, 1)).toBe('master');
    expect(resolveBotDifficulty(1600, 2)).toBe('master');
    expect(resolveBotDifficulty(1000, 3)).toBe('skilled');
    expect(resolveBotDifficulty(999, 2)).toBe('intermediate');
    expect(resolveBotDifficulty(900, 2)).toBe('intermediate');
    expect(resolveBotDifficulty(400, 3)).toBe('novice');
    expect(resolveBotDifficulty(100, 5)).toBe('novice');
  });

  it('raises bot difficulty by one step on a 3+ win streak and caps at master', () => {
    expect(resolveBotDifficulty(0, 0, 2)).toBe('novice');
    expect(resolveBotDifficulty(0, 0, 3)).toBe('intermediate');
    expect(resolveBotDifficulty(300, 0, 3)).toBe('skilled');
    expect(resolveBotDifficulty(800, 0, 4)).toBe('master');
    expect(resolveBotDifficulty(1500, 0, 5)).toBe('master');
  });

  it('defines exact difficulty tuning parameters', () => {
    expect(BOT_DIFFICULTY_PARAMS.novice).toEqual({
      mistakeRate: 0.55,
      mistakePoolDepth: 4,
      randomTargetRate: 0.60,
      earlyEndChanceAt1Energy: 0.45,
      earlyEndChanceAt2Energy: 0.15,
      delayUltimateChance: 0.35,
    });
    expect(BOT_DIFFICULTY_PARAMS.intermediate).toEqual({
      mistakeRate: 0.24,
      mistakePoolDepth: 2,
      randomTargetRate: 0.20,
      earlyEndChanceAt1Energy: 0.12,
      earlyEndChanceAt2Energy: 0,
      delayUltimateChance: 0.10,
    });
    expect(BOT_DIFFICULTY_PARAMS.skilled).toEqual({
      mistakeRate: 0.08,
      mistakePoolDepth: 2,
      randomTargetRate: 0.05,
      earlyEndChanceAt1Energy: 0,
      earlyEndChanceAt2Energy: 0,
      delayUltimateChance: 0,
    });
    expect(BOT_DIFFICULTY_PARAMS.master).toEqual({
      mistakeRate: 0,
      mistakePoolDepth: 2,
      randomTargetRate: 0,
      earlyEndChanceAt1Energy: 0,
      earlyEndChanceAt2Energy: 0,
      delayUltimateChance: 0,
    });
  });

  it('prioritizes ultimate when a bot unit reaches 100 aura', () => {
    const state = createTestState();
    const botUnit = state.players.p2.units[0]!;
    botUnit.aura = 100;

    const action = botAI.decideNextAction(state, 'p2', 'skilled', noMistakeRng);
    expect(action).not.toBeNull();
    expect(action?.casterId).toBe(botUnit.instanceId);
    expect(action?.skillSlot).toBe('ultimate');
  });

  it('strictly targets the enemy with taunt even on novice difficulty', () => {
    const state = createTestState();
    const lowEnemy = state.players.p1.units[0]!;
    const taunter = state.players.p1.units[2]!;
    lowEnemy.hp = 50;
    taunter.statuses.push({ id: 'taunt', value: 1, duration: 2 });
    for (const u of state.players.p2.units) {
      u.cooldowns.tactical = 2;
    }

    const action = botAI.decideNextAction(state, 'p2', 'novice', () => 0.01);
    expect(action).not.toBeNull();
    expect(action?.targetId).toBe(taunter.instanceId);
  });

  it('targets the lowest-HP enemy when no taunt is active on master difficulty', () => {
    const state = createTestState();
    const targetEnemy = state.players.p1.units[1]!;
    targetEnemy.hp = 80;
    for (const u of state.players.p2.units) {
      u.cooldowns.tactical = 2;
    }

    const action = botAI.decideNextAction(state, 'p2', 'master', noMistakeRng);
    expect(action).not.toBeNull();
    expect(action?.targetId).toBe(targetEnemy.instanceId);
  });

  it('produces distinctly more suboptimal actions on novice than on master', () => {
    const state = createTestState();
    const lowEnemy = state.players.p1.units[1]!;
    lowEnemy.hp = 60;
    const botUnit = state.players.p2.units[0]!;
    botUnit.aura = 100;

    let seed = 123456;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    const trials = 200;
    let noviceOptimal = 0;
    let masterOptimal = 0;

    for (let i = 0; i < trials; i += 1) {
      const nAct = botAI.decideNextAction(state, 'p2', 'novice', seededRng);
      if (nAct?.casterId === botUnit.instanceId && nAct.skillSlot === 'ultimate') {
        noviceOptimal += 1;
      }
      const mAct = botAI.decideNextAction(state, 'p2', 'master', seededRng);
      if (mAct?.casterId === botUnit.instanceId && mAct.skillSlot === 'ultimate') {
        masterOptimal += 1;
      }
    }

    expect(masterOptimal).toBeGreaterThan(noviceOptimal + 40);
  });

  it('allows novice to occasionally end turn early at 1 energy while master never does', () => {
    const state = createTestState();
    state.players.p2.energy = 1;
    for (const u of state.players.p2.units) {
      u.aura = 0;
    }

    const noviceDecision = botAI.decideNextAction(state, 'p2', 'novice', () => 0.1);
    expect(noviceDecision).toBeNull();

    const masterDecision = botAI.decideNextAction(state, 'p2', 'master', () => 0.01);
    expect(masterDecision).not.toBeNull();
  });

  it('allows novice to delay ultimate when non-ultimate actions exist, while master never delays', () => {
    const state = createTestState();
    const botUnit = state.players.p2.units[0]!;
    botUnit.aura = 100;
    state.players.p2.energy = 4;

    // 0.05 < novice.delayUltimateChance (0.35), and master has mistakeRate 0
    const noviceDecision = botAI.decideNextAction(state, 'p2', 'novice', () => 0.05);
    expect(noviceDecision).not.toBeNull();
    expect(noviceDecision?.skillSlot).not.toBe('ultimate');

    const masterDecision = botAI.decideNextAction(state, 'p2', 'master', () => 0.05);
    expect(masterDecision).not.toBeNull();
    expect(masterDecision?.casterId).toBe(botUnit.instanceId);
    expect(masterDecision?.skillSlot).toBe('ultimate');

    // When energy is 0 and only ultimate is available, even novice must cast it
    state.players.p2.energy = 0;
    const forcedUlt = botAI.decideNextAction(state, 'p2', 'novice', () => 0.01);
    expect(forcedUlt).not.toBeNull();
    expect(forcedUlt?.casterId).toBe(botUnit.instanceId);
    expect(forcedUlt?.skillSlot).toBe('ultimate');
  });

  it('allows novice early end at 2 energy only after taking at least 1 action this turn', () => {
    const state = createTestState();
    state.players.p2.energy = 2;
    for (const u of state.players.p2.units) {
      u.aura = 0;
    }

    // With 0 actions taken this turn, early end must NOT trigger (even at low rng)
    const firstAt2 = botAI.decideNextAction(state, 'p2', 'novice', () => 0.01, {
      actionsTakenThisTurn: 0,
    });
    expect(firstAt2).not.toBeNull();

    // With 1+ actions taken this turn, early end at 2 energy triggers on novice (0.01 < 0.15)
    const secondAt2 = botAI.decideNextAction(state, 'p2', 'novice', () => 0.01, {
      actionsTakenThisTurn: 1,
    });
    expect(secondAt2).toBeNull();

    // Master never ends early at 2 energy even after taking an action
    const masterAt2 = botAI.decideNextAction(state, 'p2', 'master', () => 0.01, {
      actionsTakenThisTurn: 1,
    });
    expect(masterAt2).not.toBeNull();
  });

  it('keeps master behavior unchanged: focused lowest-HP target, no earlyEnd, no delayUltimate', () => {
    const state = createTestState();
    const lowEnemy = state.players.p1.units[2]!;
    lowEnemy.hp = 40;
    for (const u of state.players.p2.units) {
      u.cooldowns.tactical = 2;
      u.aura = 0;
    }

    // Zero randomTargetRate and zero mistakeRate: focuses lowest-HP enemy even at rng = 0
    const focusedAction = botAI.decideNextAction(state, 'p2', 'master', () => 0);
    expect(focusedAction).not.toBeNull();
    expect(focusedAction?.targetId).toBe(lowEnemy.instanceId);

    // No earlyEnd at energy 1 or 2 even after actionsTakenThisTurn >= 1
    state.players.p2.energy = 1;
    expect(
      botAI.decideNextAction(state, 'p2', 'master', () => 0, { actionsTakenThisTurn: 1 }),
    ).not.toBeNull();
    state.players.p2.energy = 2;
    expect(
      botAI.decideNextAction(state, 'p2', 'master', () => 0, { actionsTakenThisTurn: 1 }),
    ).not.toBeNull();

    // No delayUltimate when rng would trigger delay on novice
    const ultUnit = state.players.p2.units[0]!;
    ultUnit.aura = 100;
    state.players.p2.energy = 4;
    const ultAction = botAI.decideNextAction(state, 'p2', 'master', () => 0.1);
    expect(ultAction?.casterId).toBe(ultUnit.instanceId);
    expect(ultAction?.skillSlot).toBe('ultimate');
  });

  it('returns null when out of energy and no ultimates are ready', () => {
    const state = createTestState();
    state.players.p2.energy = 0;

    const action = botAI.decideNextAction(state, 'p2');
    expect(action).toBeNull();
  });

  it('executes actions and calls endTurn in runTurn', async () => {
    const state = createTestState();
    state.players.p2.energy = 2;
    const endTurnSpy = vi.fn(() => {
      engine.endTurn(state);
    });

    await botAI.runTurn({
      botSide: 'p2',
      getState: () => state,
      executeAction: (action) => engine.executeAction(state, action).ok,
      endTurn: endTurnSpy,
      minDelayMs: 5,
      maxDelayMs: 10,
    });

    expect(endTurnSpy).toHaveBeenCalledTimes(1);
    expect(state.activeSide).toBe('p1');
  });

  it('avoids wasting a pure-heal ultimate on a healthy team', () => {
    const state = createTestState();
    const healer = state.players.p2.units[2]!; // bai_xiaochun (pure-heal ultimate)
    healer.aura = 100;
    const action = botAI.decideNextAction(state, 'p2', 'skilled', noMistakeRng);
    expect(action).not.toBeNull();
    expect(!(action?.casterId === healer.instanceId && action?.skillSlot === 'ultimate')).toBe(true);
  });

  it('returns null at 0 energy when the only available action is a pure-heal ultimate on a 100%-HP team', () => {
    const state = createTestState();
    state.players.p2.energy = 0;
    for (const u of state.players.p2.units) {
      u.hp = u.maxHp;
      u.aura = 0;
    }
    const healer = state.players.p2.units[2]!; // bai_xiaochun (pure-heal ultimate)
    healer.aura = 100;

    const action = botAI.decideNextAction(state, 'p2', 'master', noMistakeRng);
    expect(action).toBeNull();
  });

  it('does not grant the +90 control bonus when the selected single-enemy target is already stunned', () => {
    const state = createTestState();
    const arthur = state.players.p2.units[1]!; // arthur_leywin (tactical: single_enemy freeze)
    const target = state.players.p1.units[0]!;
    const arthurDef = CHARACTER_BY_ID.get(arthur.characterId)!;
    const scoreAction = (
      botAI as unknown as {
        scoreAction: (
          slot: 'basic' | 'tactical' | 'ultimate',
          skill: typeof arthurDef.skills.tactical,
          caster: typeof arthur,
          teamEnergy: number,
          aliveAllies: typeof state.players.p2.units,
          aliveEnemies: typeof state.players.p1.units,
          targetId?: string,
        ) => number;
      }
    ).scoreAction.bind(botAI);

    const scoreUnstunned = scoreAction(
      'tactical',
      arthurDef.skills.tactical,
      arthur,
      state.players.p2.energy,
      state.players.p2.units,
      state.players.p1.units,
      target.instanceId,
    );

    target.statuses.push({ id: 'stun', value: 1, duration: 1 });

    const scoreStunned = scoreAction(
      'tactical',
      arthurDef.skills.tactical,
      arthur,
      state.players.p2.energy,
      state.players.p2.units,
      state.players.p1.units,
      target.instanceId,
    );

    expect(scoreUnstunned - scoreStunned).toBe(90);
  });
});
