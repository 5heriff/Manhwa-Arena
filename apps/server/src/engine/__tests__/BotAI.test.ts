import { describe, expect, it, vi } from 'vitest';
import { CHARACTER_BY_ID, CHARACTERS } from '@manhwa-arena/shared';
import { BotAI } from '../BotAI.js';
import { CombatEngine } from '../CombatEngine.js';

describe('BotAI', () => {
  const engine = new CombatEngine([...CHARACTERS]);
  const botAI = new BotAI(CHARACTER_BY_ID);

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

  it('prioritizes ultimate when a bot unit reaches 100 aura', () => {
    const state = createTestState();
    const botUnit = state.players.p2.units[0]!;
    botUnit.aura = 100;

    const action = botAI.decideNextAction(state, 'p2');
    expect(action).not.toBeNull();
    expect(action?.casterId).toBe(botUnit.instanceId);
    expect(action?.skillSlot).toBe('ultimate');
  });

  it('strictly targets the enemy with taunt when using single_enemy skills', () => {
    const state = createTestState();
    // Make p1_0 very low HP, but give p1_2 taunt
    const lowEnemy = state.players.p1.units[0]!;
    const taunter = state.players.p1.units[2]!;
    lowEnemy.hp = 50;
    taunter.statuses.push({ id: 'taunt', value: 1, duration: 2 });
    // Put tactical skills on cooldown so bot uses single_enemy basic
    for (const u of state.players.p2.units) {
      u.cooldowns.tactical = 2;
    }

    const action = botAI.decideNextAction(state, 'p2');
    expect(action).not.toBeNull();
    expect(action?.targetId).toBe(taunter.instanceId);
  });

  it('targets the lowest-HP enemy when no taunt is active', () => {
    const state = createTestState();
    const targetEnemy = state.players.p1.units[1]!;
    targetEnemy.hp = 80;
    for (const u of state.players.p2.units) {
      u.cooldowns.tactical = 2;
    }

    const action = botAI.decideNextAction(state, 'p2');
    expect(action).not.toBeNull();
    expect(action?.targetId).toBe(targetEnemy.instanceId);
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
});
