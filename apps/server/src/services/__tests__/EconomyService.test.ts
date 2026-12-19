import { describe, expect, it } from 'vitest';
import { CHARACTER_BY_ID, CHEST_CYCLE_LENGTH, CHEST_DURATIONS_SEC } from '@manhwa-arena/shared';
import {
  CHEST_CYCLE,
  calculateInstantOpenCrystalCost,
  computeChestRemainingSec,
  generateChestLoot,
  getChestTypeForCycleIndex,
  getUpgradeRequirement,
} from '../EconomyService.js';

describe('EconomyService pure mechanics', () => {
  it('defines a 50-chest cycle with guaranteed legendary at win #50 (index 49)', () => {
    expect(CHEST_CYCLE).toHaveLength(CHEST_CYCLE_LENGTH);
    expect(getChestTypeForCycleIndex(49)).toBe('legendary');
    expect(getChestTypeForCycleIndex(99)).toBe('legendary');
    expect(CHEST_CYCLE.includes('silver')).toBe(true);
    expect(CHEST_CYCLE.includes('gold')).toBe(true);
    expect(CHEST_CYCLE.includes('epic')).toBe(true);
  });

  it('uses exact durations for silver/gold/epic chests', () => {
    expect(CHEST_DURATIONS_SEC.silver).toBe(2 * 3600);
    expect(CHEST_DURATIONS_SEC.gold).toBe(6 * 3600);
    expect(CHEST_DURATIONS_SEC.epic).toBe(12 * 3600);
  });

  it('enforces upgrade requirements up to max level 12 and blocks above max', () => {
    expect(getUpgradeRequirement('common', 1)).toEqual({ cards: 2, gold: 100 });
    expect(getUpgradeRequirement('common', 12)).toBeNull();
    expect(getUpgradeRequirement('legendary', 7)).toEqual({ cards: 1, gold: 800 });
    expect(getUpgradeRequirement('legendary', 12)).toBeNull();
  });

  it('computes chest countdown and marks ready when elapsed >= duration', () => {
    const now = 1_000_000;
    const locked = computeChestRemainingSec('locked', null, 7200, now);
    expect(locked).toEqual({ status: 'locked', remainingSec: 7200 });

    const halfway = computeChestRemainingSec('unlocking', new Date(now - 3600_000), 7200, now);
    expect(halfway).toEqual({ status: 'unlocking', remainingSec: 3600 });

    const ready = computeChestRemainingSec('unlocking', new Date(now - 7201_000), 7200, now);
    expect(ready).toEqual({ status: 'ready', remainingSec: 0 });
  });

  it('calculates instant open crystal cost cleanly', () => {
    expect(calculateInstantOpenCrystalCost('silver', 0)).toBe(0);
    expect(calculateInstantOpenCrystalCost('silver', 60)).toBe(1);
    expect(calculateInstantOpenCrystalCost('silver', 7200)).toBe(12);
    expect(calculateInstantOpenCrystalCost('gold', 21600)).toBe(30);
    expect(calculateInstantOpenCrystalCost('epic', 43200)).toBe(55);
  });

  it('generates valid chest loot referencing only characters from characters.json', () => {
    const loot = generateChestLoot('legendary', () => 0.1);
    expect(loot.gold).toBeGreaterThanOrEqual(750);
    expect(loot.drops.some((d) => d.rarity === 'legendary')).toBe(true);
    for (const drop of loot.drops) {
      expect(CHARACTER_BY_ID.has(drop.characterId)).toBe(true);
      expect(drop.cards).toBeGreaterThan(0);
    }
  });
});
