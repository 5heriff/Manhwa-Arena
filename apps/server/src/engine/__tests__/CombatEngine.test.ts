import { describe, expect, it } from 'vitest';
import {
  CHARACTER_BY_ID,
  CHARACTERS,
  CHARACTERS_CATALOG,
  FACTIONS,
  MAX_SHIELD_RATIO,
  type BattleState,
  type CombatEvent,
  type FactionId,
  type SkillSlot,
} from '@manhwa-arena/shared';
import { BotAI } from '../BotAI.js';
import { CombatEngine, type TeamMemberInput } from '../CombatEngine.js';

const engine = new CombatEngine([...CHARACTERS]);

const VALID_FACTIONS: FactionId[] = ['hunters', 'murim', 'tower_magic', 'cultivation'];
const SKILL_SLOTS: SkillSlot[] = ['basic', 'tactical', 'ultimate'];

function getByFaction(faction: FactionId) {
  return CHARACTERS.filter((c) => c.faction === faction);
}

describe('CombatEngine — Real characters.json suite', () => {
  it('1. loads all 16 characters and validates all 48 skills', () => {
    expect(CHARACTERS).toHaveLength(16);
    expect(FACTIONS).toHaveLength(4);
    expect(CHARACTERS_CATALOG.characters).toHaveLength(16);

    const charIds = new Set<string>();
    const skillIds = new Set<string>();
    let totalSkills = 0;

    for (const char of CHARACTERS) {
      expect(char.id).toBeTruthy();
      expect(charIds.has(char.id)).toBe(false);
      charIds.add(char.id);

      expect(char.nameFa.length).toBeGreaterThan(0);
      expect(VALID_FACTIONS).toContain(char.faction);
      expect(char.baseStats.hp).toBeGreaterThan(0);
      expect(char.baseStats.atk).toBeGreaterThan(0);
      expect(char.baseStats.def).toBeGreaterThanOrEqual(0);
      expect(char.baseStats.speed).toBeGreaterThan(0);
      expect(char.baseStats.critRate).toBeGreaterThanOrEqual(0);

      for (const slot of SKILL_SLOTS) {
        const skill = char.skills[slot];
        expect(skill).toBeDefined();
        expect(skill.id).toBeTruthy();
        expect(skillIds.has(skill.id)).toBe(false);
        skillIds.add(skill.id);

        expect(skill.nameFa.length).toBeGreaterThan(0);
        expect(skill.descriptionFa.length).toBeGreaterThan(0);
        expect(skill.effects.length).toBeGreaterThan(0);
        expect(skill.energyCost).toBeGreaterThanOrEqual(0);
        expect(skill.cooldown).toBeGreaterThanOrEqual(0);

        if (slot === 'ultimate') {
          expect(skill.auraCost).toBe(100);
          expect(skill.ultPanelQuote).toBeTruthy();
        }
        totalSkills += 1;
      }
    }

    expect(totalSkills).toBe(48);
  });

  describe('2. applies 2-unit and 3-unit faction synergies for all 4 factions', () => {
    for (const faction of VALID_FACTIONS) {
      it(`applies 2-unit and 3-unit synergy for faction "${faction}"`, () => {
        const factionChars = getByFaction(faction);
        const otherChar = CHARACTERS.find((c) => c.faction !== faction)!;

        expect(factionChars.length).toBeGreaterThanOrEqual(3);

        const c0 = factionChars[0]!;
        const c1 = factionChars[1]!;
        const c2 = factionChars[2]!;

        const twoUnitTeam: TeamMemberInput[] = [
          { characterId: c0.id, level: 1 },
          { characterId: c1.id, level: 1 },
          { characterId: otherChar.id, level: 1 },
        ];
        const threeUnitTeam: TeamMemberInput[] = [
          { characterId: c0.id, level: 1 },
          { characterId: c1.id, level: 1 },
          { characterId: c2.id, level: 1 },
        ];

        const { state: state2 } = engine.createMatch(
          `syn_2_${faction}`,
          { userId: 'u1', team: twoUnitTeam },
          { userId: 'u2', team: threeUnitTeam },
          42,
        );

        const p1 = state2.players.p1;
        const p2 = state2.players.p2;

        expect(p1.synergyFaction).toBe(faction);
        expect(p1.synergyCount).toBe(2);
        expect(p2.synergyFaction).toBe(faction);
        expect(p2.synergyCount).toBe(3);

        const u2 = p1.units[0]!;
        const u3 = p2.units[0]!;
        const base = c0.baseStats;

        if (faction === 'hunters') {
          expect(u2.atk).toBe(Math.round(base.atk * 1.08));
          expect(u3.atk).toBe(Math.round(base.atk * 1.15));
        } else if (faction === 'murim') {
          expect(u2.critRate).toBeCloseTo(base.critRate + 0.08, 6);
          expect(u3.critRate).toBeCloseTo(base.critRate + 0.15, 6);
        } else if (faction === 'tower_magic') {
          expect(u2.maxHp).toBe(Math.round(base.hp * 1.08));
          expect(u3.maxHp).toBe(Math.round(base.hp * 1.15));
        } else if (faction === 'cultivation') {
          expect(u2.def).toBe(Math.round(base.def * 1.1));
          expect(u3.def).toBe(Math.round(base.def * 1.18));
        }
      });
    }
  });

  it('3. prevents targeting another enemy when an enemy has Taunt', () => {
    const { state } = engine.createMatch(
      'taunt_test',
      {
        userId: 'u1',
        team: [
          { characterId: 'jin_taekyung', level: 1 }, // has taunt on tactical (energyCost 2)
          { characterId: 'sung_jinwoo', level: 1 },
          { characterId: 'kim_gongja', level: 1 },
        ],
      },
      {
        userId: 'u2',
        team: [
          { characterId: 'yang_kai', level: 1 },
          { characterId: 'tang_san', level: 1 },
          { characterId: 'bai_xiaochun', level: 1 },
        ],
      },
      100,
    );

    // Ensure p1 goes first (higher speed: 94+118+120=332 vs 104+105+102=311)
    expect(state.activeSide).toBe('p1');

    // p1 Jin Taekyung casts tactical -> gains Taunt
    const tauntRes = engine.executeAction(state, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'tactical',
    });
    expect(tauntRes.ok).toBe(true);
    expect(state.players.p1.units[0]!.statuses.some((s) => s.id === 'taunt')).toBe(true);

    // End p1 turn -> p2 turn
    engine.endTurn(state);
    expect(state.activeSide).toBe('p2');

    // p2 tries to attack p1_1 (Sung Jin-woo) instead of taunter p1_0
    const blockedRes = engine.executeAction(state, {
      side: 'p2',
      casterId: 'p2_0',
      skillSlot: 'basic',
      targetId: 'p1_1',
    });
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.error).toBe('MUST_TARGET_TAUNTER');

    // p2 attacks taunter p1_0 -> allowed
    const allowedRes = engine.executeAction(state, {
      side: 'p2',
      casterId: 'p2_0',
      skillSlot: 'basic',
      targetId: 'p1_0',
    });
    expect(allowedRes.ok).toBe(true);
  });

  it('4. triggers Jin Mu-won Counter attack when struck', () => {
    const { state } = engine.createMatch(
      'counter_test',
      {
        userId: 'u1',
        team: [
          { characterId: 'jin_muwon', level: 1 }, // tactical applies counter (0.75) to self
          { characterId: 'sung_jinwoo', level: 1 },
          { characterId: 'kim_gongja', level: 1 },
        ],
      },
      {
        userId: 'u2',
        team: [
          { characterId: 'yang_kai', level: 1 },
          { characterId: 'tang_san', level: 1 },
          { characterId: 'bai_xiaochun', level: 1 },
        ],
      },
      200,
    );

    expect(state.activeSide).toBe('p1');

    // Jin Mu-won uses tactical -> applies counter status to self
    const stanceRes = engine.executeAction(state, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'tactical',
      targetId: 'p2_0',
    });
    expect(stanceRes.ok).toBe(true);
    expect(state.players.p1.units[0]!.statuses.some((s) => s.id === 'counter')).toBe(true);

    engine.endTurn(state);
    expect(state.activeSide).toBe('p2');

    const attackerBeforeHp = state.players.p2.units[0]!.hp;

    // p2_0 attacks Jin Mu-won (p1_0) -> should receive a counter DAMAGE event
    const strikeRes = engine.executeAction(state, {
      side: 'p2',
      casterId: 'p2_0',
      skillSlot: 'basic',
      targetId: 'p1_0',
    });
    expect(strikeRes.ok).toBe(true);

    const counterEvent = strikeRes.events.find(
      (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> =>
        e.type === 'DAMAGE' && e.isCounter === true,
    );
    expect(counterEvent).toBeDefined();
    expect(counterEvent?.sourceId).toBe('p1_0');
    expect(counterEvent?.targetId).toBe('p2_0');
    expect(counterEvent?.amount).toBeGreaterThan(0);
    expect(state.players.p2.units[0]!.hp).toBeLessThan(attackerBeforeHp);
  });

  it('5. triggers Kim Dokja Cheat Death and keeps unit alive at 1 HP', () => {
    const { state } = engine.createMatch(
      'cheat_death_test',
      {
        userId: 'u1',
        team: [
          { characterId: 'kim_dokja', level: 1 },
          { characterId: 'sung_jinwoo', level: 1 },
          { characterId: 'kim_gongja', level: 1 },
        ],
      },
      {
        userId: 'u2',
        team: [
          { characterId: 'yang_kai', level: 1 },
          { characterId: 'tang_san', level: 1 },
          { characterId: 'bai_xiaochun', level: 1 },
        ],
      },
      300,
    );

    expect(state.activeSide).toBe('p1');

    // Charge Kim Dokja's aura to 100 and cast ultimate -> cheat_death on all allies
    const dokja = state.players.p1.units[0]!;
    dokja.aura = 100;

    const ultRes = engine.executeAction(state, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'ultimate',
    });
    expect(ultRes.ok).toBe(true);
    expect(dokja.statuses.some((s) => s.id === 'cheat_death')).toBe(true);

    // Lower Dokja's HP to 10 so any enemy hit is lethal
    dokja.hp = 10;

    engine.endTurn(state);
    expect(state.activeSide).toBe('p2');

    // p2_0 strikes Kim Dokja with lethal damage
    const lethalRes = engine.executeAction(state, {
      side: 'p2',
      casterId: 'p2_0',
      skillSlot: 'basic',
      targetId: 'p1_0',
    });
    expect(lethalRes.ok).toBe(true);

    expect(lethalRes.events.some((e) => e.type === 'CHEAT_DEATH' && e.targetId === 'p1_0')).toBe(
      true,
    );
    expect(lethalRes.events.some((e) => e.type === 'UNIT_DIED' && e.targetId === 'p1_0')).toBe(
      false,
    );
    expect(dokja.alive).toBe(true);
    expect(dokja.hp).toBe(1);
    expect(dokja.statuses.some((s) => s.id === 'cheat_death')).toBe(false);
  });

  it('6. refunds 35 Aura on Sung Jin-woo ultimate when killing an enemy', () => {
    const { state } = engine.createMatch(
      'jinwoo_refund_test',
      {
        userId: 'u1',
        team: [
          { characterId: 'sung_jinwoo', level: 1 },
          { characterId: 'kim_dokja', level: 1 },
          { characterId: 'kim_gongja', level: 1 },
        ],
      },
      {
        userId: 'u2',
        team: [
          { characterId: 'yang_kai', level: 1 },
          { characterId: 'tang_san', level: 1 },
          { characterId: 'bai_xiaochun', level: 1 },
        ],
      },
      400,
    );

    expect(state.activeSide).toBe('p1');

    const jinwoo = state.players.p1.units[0]!;
    jinwoo.aura = 100;

    // Set exactly one enemy to very low HP so Jin-woo's AoE ultimate kills 1 enemy
    state.players.p2.units[0]!.hp = 1;

    const res = engine.executeAction(state, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'ultimate',
    });
    expect(res.ok).toBe(true);

    expect(state.players.p2.units[0]!.alive).toBe(false);
    expect(state.players.p2.units[1]!.alive).toBe(true);
    expect(state.players.p2.units[2]!.alive).toBe(true);

    // Aura went 100 -> 0 -> +35 refund
    expect(jinwoo.aura).toBe(35);
    expect(
      res.events.some(
        (e) => e.type === 'AURA_CHANGE' && e.targetId === 'p1_0' && e.delta === 35 && e.current === 35,
      ),
    ).toBe(true);
  });

  it('7. activates Battle Escalation at turn 8, Sudden Death at turn 12, and fatigue at turn 14+', () => {
    const createPair = (seed: number) =>
      engine.createMatch(
        'sudden_death_test',
        {
          userId: 'u1',
          team: [
            { characterId: 'sung_jinwoo', level: 1 },
            { characterId: 'kim_dokja', level: 1 },
            { characterId: 'han_yoojin', level: 1 },
          ],
        },
        {
          userId: 'u2',
          team: [
            { characterId: 'yang_kai', level: 1 },
            { characterId: 'tang_san', level: 1 },
            { characterId: 'bai_xiaochun', level: 1 },
          ],
        },
        seed,
      );

    // Normal match on turn 1 (not sudden death)
    const { state: normalState } = createPair(777);
    expect(normalState.turn).toBe(1);
    expect(normalState.suddenDeath).toBe(false);
    normalState.players.p1.units[0]!.critRate = 0;

    const normalRes = engine.executeAction(normalState, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'basic',
      targetId: 'p2_0',
    });
    expect(normalRes.ok).toBe(true);
    const normalDmg = normalRes.events.find(
      (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> => e.type === 'DAMAGE',
    )!.amount;

    // Advance to turn 9 (p1 active, turn 8-9 escalation: +15% dmg, -20% sustain)
    const { state: escState } = createPair(777);
    escState.players.p1.units[0]!.critRate = 0;
    for (let i = 0; i < 8; i++) {
      engine.endTurn(escState);
    }
    expect(escState.turn).toBe(9);
    expect(escState.suddenDeath).toBe(false);
    expect(escState.activeSide).toBe('p1');

    const escRes = engine.executeAction(escState, {
      side: 'p1',
      casterId: 'p1_0',
      skillSlot: 'basic',
      targetId: 'p2_0',
    });
    expect(escRes.ok).toBe(true);
    const escDmg = escRes.events.find(
      (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> => e.type === 'DAMAGE',
    )!.amount;
    expect(Math.abs(escDmg - Math.round(normalDmg * 1.15))).toBeLessThanOrEqual(2);

    // Advance to turn 9 -> verify sustainMult 0.80 reduces heal
    const yoojin = escState.players.p1.units[2]!;
    const injuredAlly = escState.players.p1.units[0]!;
    injuredAlly.hp = 100;
    const expectedHeal = Math.round(Math.round(yoojin.atk * 1.55) * 0.8);
    const healRes = engine.executeAction(escState, {
      side: 'p1',
      casterId: yoojin.instanceId,
      skillSlot: 'tactical',
      targetId: injuredAlly.instanceId,
    });
    expect(healRes.ok).toBe(true);
    const healEv = healRes.events.find(
      (e): e is Extract<CombatEvent, { type: 'HEAL' }> => e.type === 'HEAL',
    );
    expect(healEv?.amount).toBe(expectedHeal);

    // Advance to turn 11 -> suddenDeath still false
    for (let i = 0; i < 2; i++) {
      engine.endTurn(escState);
    }
    expect(escState.turn).toBe(11);
    expect(escState.suddenDeath).toBe(false);

    // Turn 11 -> 12: suddenDeath becomes true
    const turn12Events = engine.endTurn(escState);
    expect(escState.turn).toBe(12);
    expect(escState.suddenDeath).toBe(true);
    expect(
      turn12Events.some((e) => e.type === 'TURN_START' && e.turn === 12 && e.suddenDeath === true),
    ).toBe(true);

    // Advance to turn 14 and end turn 14 -> fatigue damage (6%) applied to ending player's alive units
    engine.endTurn(escState); // turn 13
    engine.endTurn(escState); // turn 14
    expect(escState.turn).toBe(14);
    const turn14EndEvents = engine.endTurn(escState); // ends turn 14 -> applies fatigue
    const fatigueTicks = turn14EndEvents.filter(
      (e): e is Extract<CombatEvent, { type: 'STATUS_TICK' }> =>
        e.type === 'STATUS_TICK' && e.status === 'fatigue',
    );
    expect(fatigueTicks.length).toBeGreaterThan(0);
    expect(fatigueTicks[0]!.amount).toBeGreaterThan(0);
  });

  it('8. simulates a full 3v3 battle until a winner is declared', () => {
    const { state } = engine.createMatch(
      'full_3v3_sim',
      {
        userId: 'player_1',
        team: [
          { characterId: 'sung_jinwoo', level: 5 },
          { characterId: 'chung_myung', level: 5 },
          { characterId: 'jin_taekyung', level: 5 },
        ],
      },
      {
        userId: 'player_2',
        team: [
          { characterId: 'arthur_leywin', level: 5 },
          { characterId: 'lloyd_frontera', level: 5 },
          { characterId: 'zhuo_fan', level: 5 },
        ],
      },
      123456,
    );

    const allEvents: CombatEvent[] = [];
    const MAX_TURNS = 60;

    while (!state.winner && state.turn <= MAX_TURNS) {
      const side = state.activeSide;
      const enemySide = side === 'p1' ? 'p2' : 'p1';
      const player = state.players[side];
      const enemy = state.players[enemySide];

      // Act greedily with alive, non-CC'd units while energy or ultimate is available
      for (const unit of player.units) {
        if (state.winner) break;
        if (!unit.alive) continue;
        const isCC = unit.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');
        if (isCC) continue;

        const aliveEnemies = enemy.units.filter((u) => u.alive);
        if (aliveEnemies.length === 0) break;

        const taunters = aliveEnemies.filter((u) => u.statuses.some((s) => s.id === 'taunt'));
        const preferredEnemy = (taunters[0] ?? aliveEnemies[0])!;
        const preferredAlly = player.units.find((u) => u.alive)!;

        // Try ultimate -> tactical -> basic
        const slotsToTry: SkillSlot[] = ['ultimate', 'tactical', 'basic'];
        for (const slot of slotsToTry) {
          if (state.winner) break;
          const charDef = CHARACTERS.find((c) => c.id === unit.characterId)!;
          const skill = charDef.skills[slot];
          const targetId =
            skill.target === 'single_enemy'
              ? preferredEnemy.instanceId
              : skill.target === 'single_ally'
                ? preferredAlly.instanceId
                : undefined;

          const res = engine.executeAction(state, {
            side,
            casterId: unit.instanceId,
            skillSlot: slot,
            targetId,
          });
          if (res.ok) {
            allEvents.push(...res.events);
            break;
          }
        }
      }

      if (!state.winner) {
        allEvents.push(...engine.endTurn(state));
      }
    }

    expect(state.winner).not.toBeNull();
    expect(['p1', 'p2']).toContain(state.winner);

    const losingSide = state.winner === 'p1' ? 'p2' : 'p1';
    expect(state.players[losingSide].units.every((u) => !u.alive)).toBe(true);
    expect(allEvents.some((e) => e.type === 'MATCH_END' && e.winner === state.winner)).toBe(true);
  });

  it('9. caps cumulative shields at MAX_SHIELD_RATIO (40% of maxHp)', () => {
    const { state } = engine.createMatch(
      'shield_cap_test',
      {
        userId: 'u1',
        team: [
          { characterId: 'kim_dokja', level: 5 },
          { characterId: 'khun_aguero', level: 5 },
          { characterId: 'lloyd_frontera', level: 5 },
        ],
      },
      {
        userId: 'u2',
        team: [
          { characterId: 'yang_kai', level: 5 },
          { characterId: 'tang_san', level: 5 },
          { characterId: 'bai_xiaochun', level: 5 },
        ],
      },
      99,
    );

    const target = state.players.p1.units[2]!;
    const maxCap = Math.round(target.maxHp * MAX_SHIELD_RATIO);
    target.shields.push({ amount: maxCap - 50, duration: 2 });

    const dokja = state.players.p1.units[0]!;
    const res = engine.executeAction(state, {
      side: 'p1',
      casterId: dokja.instanceId,
      skillSlot: 'tactical',
      targetId: target.instanceId,
    });
    expect(res.ok).toBe(true);

    const totalShield = target.shields.reduce((sum, s) => sum + s.amount, 0);
    expect(totalShield).toBe(maxCap);
  });

  it('10. finishes a Bot vs Bot match with healers and tanks in under 18 turns', () => {
    const botAI = new BotAI(CHARACTER_BY_ID);
    const { state } = engine.createMatch(
      'bot_vs_bot_sustain',
      {
        userId: 'bot_1',
        team: [
          { characterId: 'han_yoojin', level: 5 },
          { characterId: 'ryu_hanbin', level: 5 },
          { characterId: 'sung_jinwoo', level: 5 },
        ],
      },
      {
        userId: 'bot_2',
        team: [
          { characterId: 'bai_xiaochun', level: 5 },
          { characterId: 'jin_taekyung', level: 5 },
          { characterId: 'chung_myung', level: 5 },
        ],
      },
      2026,
    );

    let safety = 0;
    while (!state.winner && state.turn < 30 && safety < 200) {
      safety += 1;
      const side = state.activeSide;
      const action = botAI.decideNextAction(state, side);
      if (action) {
        const res = engine.executeAction(state, action);
        if (!res.ok) {
          engine.endTurn(state);
        }
      } else {
        engine.endTurn(state);
      }
    }

    expect(state.winner).not.toBeNull();
    expect(state.turn).toBeLessThan(18);
  });
});
