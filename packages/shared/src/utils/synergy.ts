import type { CharacterDef, FactionId } from '../types/combat.js';
import type { FactionDef } from '../types/catalog.js';
import type { TeamSynergyDTO } from '../types/economy.js';

export function computeTeamSynergy(
  characterIds: readonly string[],
  characterById: ReadonlyMap<string, CharacterDef>,
  factionById: ReadonlyMap<FactionId, FactionDef>,
): TeamSynergyDTO | null {
  const counts: Partial<Record<FactionId, number>> = {};

  for (const id of characterIds) {
    const def = characterById.get(id);
    if (!def) continue;
    counts[def.faction] = (counts[def.faction] ?? 0) + 1;
  }

  let bestFaction: FactionId | null = null;
  let bestCount = 0;

  for (const [factionId, count] of Object.entries(counts) as [FactionId, number][]) {
    if (count >= 2 && count > bestCount) {
      bestFaction = factionId;
      bestCount = count;
    }
  }

  if (!bestFaction || bestCount < 2) return null;
  const factionDef = factionById.get(bestFaction);
  if (!factionDef) return null;

  const tier = bestCount >= 3 ? factionDef.synergy.threeUnits : factionDef.synergy.twoUnits;

  return {
    factionId: bestFaction,
    factionNameFa: factionDef.nameFa,
    count: bestCount,
    stat: tier.stat,
    bonusPercent: tier.bonusPercent,
  };
}
